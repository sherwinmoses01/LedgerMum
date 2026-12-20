import { NextResponse } from "next/server";
import { requireAuthedUser, loadPlanContext } from "@/lib/plan-loader";
import { getNextPayday } from "@/lib/planner";
import { DEMO_MAX_DATE, DEMO_MIN_DATE } from "@/lib/clock";

export async function GET() {
  const { user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ctx = await loadPlanContext(user.id);
  return NextResponse.json({
    isDemo: Boolean(ctx.profile?.is_demo),
    demoAsOf: ctx.asOf,
    nextPayday: getNextPayday(ctx.incomeSources, ctx.asOf),
    minDate: DEMO_MIN_DATE,
    maxDate: DEMO_MAX_DATE,
  });
}
