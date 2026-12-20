import { NextResponse } from "next/server";
import { requireAuthedUser, loadPlanContext } from "@/lib/plan-loader";
import { createAdminClient } from "@/lib/supabase/admin";
import { exportToGoogleSheet, refreshGoogleAccessToken } from "@/lib/google";

export async function POST() {
  const { user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Server Google integration is not configured yet." }, { status: 501 });
  }

  const { data: conn } = await admin
    .from("google_connections")
    .select("refresh_token")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!conn?.refresh_token) {
    return NextResponse.json({ error: "Please connect Google Sheets first.", needsConnect: true }, { status: 400 });
  }

  const accessToken = await refreshGoogleAccessToken(conn.refresh_token);
  if (!accessToken) {
    return NextResponse.json({ error: "Google connection expired. Please reconnect.", needsConnect: true }, { status: 401 });
  }

  const ctx = await loadPlanContext(user.id);
  const rows: (string | number)[][] = [
    ["Date", "Merchant", "Category", "Direction", "Amount (INR)", "Mode", "Balance After"],
    ...ctx.transactions.map((t) => [
      t.occurred_at.slice(0, 10),
      t.merchant ?? "",
      t.category ?? "",
      t.direction,
      Number(t.amount),
      t.mode ?? "",
      t.balance_after ?? "",
    ]),
  ];

  const result = await exportToGoogleSheet(
    accessToken,
    `LedgerMum Export (${ctx.asOf})`,
    rows
  );
  if (!result) {
    return NextResponse.json({ error: "Could not create Google Sheet." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, spreadsheetUrl: result.spreadsheetUrl });
}
