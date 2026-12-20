import { NextResponse } from "next/server";
import { requireAuthedUser, loadPlanContext } from "@/lib/plan-loader";

function csvCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET() {
  const { user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ctx = await loadPlanContext(user.id);
  const rows: (string | number | null | undefined)[][] = [
    ["Date", "Merchant", "Category", "Direction", "Amount (INR)", "Mode", "Note", "Balance After"],
    ...ctx.transactions.map((t) => [
      t.occurred_at.slice(0, 10),
      t.merchant ?? "",
      t.category ?? "",
      t.direction,
      Number(t.amount),
      t.mode ?? "",
      t.narration ?? "",
      t.balance_after ?? "",
    ]),
  ];

  const csv = rows.map((r) => r.map(csvCell).join(",")).join("\r\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ledgermum-transactions-${ctx.asOf}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
