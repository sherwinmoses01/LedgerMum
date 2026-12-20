import { NextResponse } from "next/server";
import { requireAuthedUser, loadPlanContext } from "@/lib/plan-loader";
import { getBillsBetween } from "@/lib/planner";
import { addDays, daysInMonth } from "@/lib/clock";

export async function GET(request: Request) {
  const { user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const ctx = await loadPlanContext(user.id);
  const monthParam = searchParams.get("month") || ctx.asOf.slice(0, 7);
  const [y, m] = monthParam.split("-").map(Number);

  const fromDate = `${y}-${String(m).padStart(2, "0")}-01`;
  const lastDay = daysInMonth(y, m);
  const toDate = addDays(`${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`, 1);

  const bills = getBillsBetween(ctx.recurringBills, fromDate, toDate);
  const total = bills.reduce((s, b) => s + b.amount, 0);

  return NextResponse.json({ month: monthParam, bills, total, asOf: ctx.asOf });
}
