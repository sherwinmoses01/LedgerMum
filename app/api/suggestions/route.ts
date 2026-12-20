import { NextResponse } from "next/server";
import { requireAuthedUser, loadPlanContext } from "@/lib/plan-loader";
import { computePlanSummary } from "@/lib/planner";
import { detectStructuredSuggestion, generateSuggestionText } from "@/lib/suggestions";

export async function GET() {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ctx = await loadPlanContext(user.id);

  // Return today's tip if already generated (one tip per day protects free quota)
  const { data: existing } = await supabase
    .from("suggestions")
    .select("*")
    .eq("user_id", user.id)
    .eq("created_for", ctx.asOf)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ suggestion: existing });
  }

  const language = ctx.profile?.language === "ta" ? "ta" : "en";
  const summary = computePlanSummary({
    userName: ctx.profile?.name || "",
    city: ctx.profile?.city ?? null,
    language,
    isDemo: Boolean(ctx.profile?.is_demo),
    asOf: ctx.asOf,
    view: "day",
    openingBalance: ctx.openingBalance,
    transactions: ctx.transactions,
    incomeSources: ctx.incomeSources,
    recurringBills: ctx.recurringBills,
    medicalItems: ctx.medicalItems,
    allowance: ctx.allowance,
    goals: ctx.goals,
    extraClasses: ctx.extraClasses,
  });

  const structured = detectStructuredSuggestion(
    ctx.transactions,
    ctx.asOf,
    summary.upcomingBills,
    summary.balance,
    language
  );
  const text = await generateSuggestionText(structured, language);

  const { data: inserted, error } = await supabase
    .from("suggestions")
    .insert({
      user_id: user.id,
      kind: structured.kind,
      text,
      est_saving: structured.est_saving ?? null,
      status: "new",
      created_for: ctx.asOf,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({
      suggestion: {
        id: "ephemeral",
        kind: structured.kind,
        text,
        est_saving: structured.est_saving ?? null,
        status: "new",
        created_for: ctx.asOf,
      },
    });
  }

  return NextResponse.json({ suggestion: inserted });
}
