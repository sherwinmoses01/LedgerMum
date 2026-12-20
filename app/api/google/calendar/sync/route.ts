import { NextResponse } from "next/server";
import { requireAuthedUser, loadPlanSummary } from "@/lib/plan-loader";
import { createAdminClient } from "@/lib/supabase/admin";
import { createCalendarReminder, refreshGoogleAccessToken } from "@/lib/google";

export async function POST() {
  const { supabase, user } = await requireAuthedUser();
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
    return NextResponse.json({ error: "Please connect Google Calendar first.", needsConnect: true }, { status: 400 });
  }

  const accessToken = await refreshGoogleAccessToken(conn.refresh_token);
  if (!accessToken) {
    return NextResponse.json({ error: "Google connection expired. Please reconnect.", needsConnect: true }, { status: 401 });
  }

  const summary = await loadPlanSummary(user.id, "day");
  let created = 0;

  for (const bill of summary.upcomingBills) {
    const { data: existing } = await supabase
      .from("calendar_links")
      .select("event_id")
      .eq("bill_id", bill.id)
      .maybeSingle();
    if (existing) continue;

    const eventId = await createCalendarReminder(accessToken, bill);
    if (eventId) {
      await supabase.from("calendar_links").insert({
        bill_id: bill.id,
        user_id: user.id,
        event_id: eventId,
      });
      created += 1;
    }
  }

  return NextResponse.json({ ok: true, created });
}
