import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAppToday, endOfDayISTIso } from "@/lib/clock";
import { computePlanSummary } from "@/lib/planner";
import { detectStructuredSuggestion, generateSuggestionText } from "@/lib/suggestions";

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  const secret = process.env.CRON_SECRET;

  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Service role key not configured" }, { status: 500 });
  }

  // Job 1: Keep-alive read against Supabase so the free project never pauses
  const { data: profiles, error } = await admin.from("profiles").select("*").limit(50);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let tipsCreated = 0;

  // Job 2: Create at most one daily tip per user
  for (const profile of profiles ?? []) {
    const today = getAppToday(profile);
    const { data: existing } = await admin
      .from("suggestions")
      .select("id")
      .eq("user_id", profile.id)
      .eq("created_for", today)
      .maybeSingle();

    if (existing) continue;

    const [txnsRes, billsRes, incomeRes, medicalRes, allowanceRes, goalsRes] = await Promise.all([
      admin
        .from("transactions")
        .select("occurred_at, amount, direction, category, merchant, balance_after")
        .eq("user_id", profile.id)
        .lte("occurred_at", endOfDayISTIso(today))
        .order("occurred_at", { ascending: true })
        .limit(500),
      admin.from("recurring_bills").select("*").eq("user_id", profile.id),
      admin.from("income_sources").select("*").eq("user_id", profile.id),
      admin.from("medical_items").select("*").eq("user_id", profile.id),
      admin.from("allowances").select("*").eq("user_id", profile.id).maybeSingle(),
      admin.from("goals").select("*").eq("user_id", profile.id),
    ]);

    const language = profile.language === "ta" ? "ta" : "en";
    const summary = computePlanSummary({
      userName: profile.name || "",
      city: profile.city ?? null,
      language,
      isDemo: Boolean(profile.is_demo),
      asOf: today,
      view: "day",
      transactions: txnsRes.data ?? [],
      incomeSources: incomeRes.data ?? [],
      recurringBills: billsRes.data ?? [],
      medicalItems: medicalRes.data ?? [],
      allowance: allowanceRes.data ?? null,
      goals: goalsRes.data ?? [],
    });

    const structured = detectStructuredSuggestion(
      txnsRes.data ?? [],
      today,
      summary.upcomingBills,
      summary.balance,
      language
    );
    const text = await generateSuggestionText(structured, language);

    await admin.from("suggestions").insert({
      user_id: profile.id,
      kind: structured.kind,
      text,
      est_saving: structured.est_saving ?? null,
      status: "new",
      created_for: today,
    });
    tipsCreated += 1;
  }

  return NextResponse.json({
    ok: true,
    checkedProfiles: profiles?.length ?? 0,
    tipsCreated,
  });
}
