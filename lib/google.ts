// Section 13: Google Calendar & Sheets API wrapper (separate consent, server-side only).

export function getGoogleOAuthUrl(state: string): string | null {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI;
  if (!clientId || !redirectUri) return null;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: [
      "https://www.googleapis.com/auth/calendar.events",
      "https://www.googleapis.com/auth/spreadsheets",
    ].join(" "),
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeCodeForTokens(code: string): Promise<{
  refresh_token?: string;
  access_token: string;
  scope?: string;
} | null> {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) return null;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!res.ok) return null;
  return res.json();
}

export async function refreshGoogleAccessToken(refreshToken: string): Promise<string | null> {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  return typeof data?.access_token === "string" ? data.access_token : null;
}

export async function createCalendarReminder(
  accessToken: string,
  bill: { label: string; amount: number; dueDate: string; isEstimate: boolean }
): Promise<string | null> {
  // Reminder 2 days before dueDate (all-day event)
  const d = new Date(`${bill.dueDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 2);
  const startDate = d.toISOString().slice(0, 10);
  const endD = new Date(d);
  endD.setUTCDate(endD.getUTCDate() + 1);
  const endDate = endD.toISOString().slice(0, 10);

  const res = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      summary: `LedgerMum: ${bill.label} due in 2 days (₹${Math.round(bill.amount).toLocaleString("en-IN")}${bill.isEstimate ? " est." : ""})`,
      description: `Due date: ${bill.dueDate}. Added from LedgerMum.`,
      start: { date: startDate },
      end: { date: endDate },
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  return typeof data?.id === "string" ? data.id : null;
}

export async function exportToGoogleSheet(
  accessToken: string,
  title: string,
  rows: (string | number)[][]
): Promise<{ spreadsheetUrl: string } | null> {
  const createRes = await fetch("https://sheets.googleapis.com/v4/spreadsheets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      properties: { title },
      sheets: [{ properties: { title: "LedgerMum" } }],
    }),
  });
  if (!createRes.ok) return null;
  const sheet = await createRes.json();
  const spreadsheetId = sheet.spreadsheetId;
  const spreadsheetUrl = sheet.spreadsheetUrl;

  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/LedgerMum!A1:append?valueInputOption=USER_ENTERED`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values: rows }),
    }
  );

  return { spreadsheetUrl };
}
