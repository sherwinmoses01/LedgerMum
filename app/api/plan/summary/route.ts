import { NextResponse } from "next/server";
import { requireAuthedUser, loadPlanSummary } from "@/lib/plan-loader";
import type { PlanView } from "@/lib/types";

export async function GET(request: Request) {
  const { user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const rawView = searchParams.get("view") ?? "day";
  const view: PlanView = rawView === "month" || rawView === "year" ? rawView : "day";

  const summary = await loadPlanSummary(user.id, view);
  return NextResponse.json(summary, {
    headers: {
      "Cache-Control": "private, max-age=15",
    },
  });
}
