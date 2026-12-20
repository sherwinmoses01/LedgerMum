import { NextResponse } from "next/server";
import { requireAuthedUser, loadPlanSummary } from "@/lib/plan-loader";

function escapeIcs(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

function toIcsDate(dateStr: string): string {
  return dateStr.replace(/-/g, "");
}

function addDaysUtc(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function GET() {
  const { user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const summary = await loadPlanSummary(user.id, "day");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LedgerMum//Bill Reminders//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:LedgerMum Bill Reminders",
  ];

  for (const bill of summary.upcomingBills) {
    const reminderDate = addDaysUtc(bill.dueDate, -2);
    const endDate = addDaysUtc(reminderDate, 1);
    const amt = Math.round(bill.amount).toLocaleString("en-IN");
    const est = bill.isEstimate ? " (estimated)" : "";

    lines.push(
      "BEGIN:VEVENT",
      `UID:${bill.id}-${bill.dueDate}@ledgermum.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${toIcsDate(reminderDate)}`,
      `DTEND;VALUE=DATE:${toIcsDate(endDate)}`,
      `SUMMARY:${escapeIcs(`LedgerMum: ${bill.label} due in 2 days (₹${amt}${est})`)}`,
      `DESCRIPTION:${escapeIcs(`Due on ${bill.dueDate}. Amount: ₹${amt}${est}. Added from LedgerMum.`)}`,
      "BEGIN:VALARM",
      "TRIGGER:-PT0M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeIcs(`${bill.label} due in 2 days`)}`,
      "END:VALARM",
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");

  return new NextResponse(lines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="ledgermum-bill-reminders.ics"',
      "Cache-Control": "no-store",
    },
  });
}
