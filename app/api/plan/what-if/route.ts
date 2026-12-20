import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthedUser, loadPlanContext } from "@/lib/plan-loader";
import { computePlanSummary } from "@/lib/planner";

const WhatIfSchema = z.object({
  extraMonthlySaving: z.number().min(0).max(500000).optional(),
  cutMonthlySpend: z.number().min(0).max(500000).optional(),
  newMonthlyBill: z.number().min(0).max(500000).optional(),
  incomeChange: z.number().min(-500000).max(500000).optional(),
  allowanceOverride: z.number().min(0).max(200000).optional(),
});

export async function POST(request: Request) {
  const { user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const parsed = WhatIfSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid scenario input" }, { status: 400 });
  }

  const ctx = await loadPlanContext(user.id);
  const scenario = parsed.data;

  const baseDay = computePlanSummary({
    userName: ctx.profile?.name || "",
    language: ctx.profile?.language === "ta" ? "ta" : "en",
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

  const baseYear = computePlanSummary({
    userName: ctx.profile?.name || "",
    language: ctx.profile?.language === "ta" ? "ta" : "en",
    isDemo: Boolean(ctx.profile?.is_demo),
    asOf: ctx.asOf,
    view: "year",
    openingBalance: ctx.openingBalance,
    transactions: ctx.transactions,
    incomeSources: ctx.incomeSources,
    recurringBills: ctx.recurringBills,
    medicalItems: ctx.medicalItems,
    allowance: ctx.allowance,
    goals: ctx.goals,
    extraClasses: ctx.extraClasses,
  });

  const modIncome = ctx.incomeSources.map((src, i) =>
    i === 0 ? { ...src, amount: Math.max(0, Number(src.amount) + (scenario.incomeChange ?? 0)) } : src
  );
  const modBills = [...ctx.recurringBills];
  if (scenario.newMonthlyBill && scenario.newMonthlyBill > 0) {
    modBills.push({
      id: "what-if-bill",
      user_id: user.id,
      label: "New commitment",
      category: "Other",
      amount: scenario.newMonthlyBill,
      is_estimate: false,
      frequency: "monthly",
      due_day: 10,
      due_months: null,
      child_id: null,
      source: "user",
    });
  }
  if (scenario.extraMonthlySaving && scenario.extraMonthlySaving > 0) {
    modBills.push({
      id: "what-if-saving",
      user_id: user.id,
      label: "Extra monthly saving",
      category: "Investments",
      amount: scenario.extraMonthlySaving,
      is_estimate: false,
      frequency: "monthly",
      due_day: 5,
      due_months: null,
      child_id: null,
      source: "user",
    });
  }

  const modAllowance =
    scenario.allowanceOverride !== undefined
      ? { user_id: user.id, monthly_amount: scenario.allowanceOverride, protected: true }
      : ctx.allowance;

  const newDay = computePlanSummary({
    userName: ctx.profile?.name || "",
    language: ctx.profile?.language === "ta" ? "ta" : "en",
    isDemo: Boolean(ctx.profile?.is_demo),
    asOf: ctx.asOf,
    view: "day",
    openingBalance: ctx.openingBalance,
    transactions: ctx.transactions,
    incomeSources: modIncome,
    recurringBills: modBills,
    medicalItems: ctx.medicalItems,
    allowance: modAllowance,
    goals: ctx.goals,
    extraClasses: ctx.extraClasses,
  });

  const newYear = computePlanSummary({
    userName: ctx.profile?.name || "",
    language: ctx.profile?.language === "ta" ? "ta" : "en",
    isDemo: Boolean(ctx.profile?.is_demo),
    asOf: ctx.asOf,
    view: "year",
    openingBalance: ctx.openingBalance,
    transactions: ctx.transactions,
    incomeSources: modIncome,
    recurringBills: modBills,
    medicalItems: ctx.medicalItems,
    allowance: modAllowance,
    goals: ctx.goals,
    extraClasses: ctx.extraClasses,
  });

  const cutBonus = scenario.cutMonthlySpend ?? 0;

  return NextResponse.json({
    baseline: {
      daySafe: baseDay.heroAmount,
      yearLeft: baseYear.heroAmount,
      forecastEndBalance: baseDay.forecastEndBalance,
    },
    projected: {
      daySafe: Math.round(newDay.heroAmount + cutBonus / 30),
      yearLeft: Math.round(newYear.heroAmount + cutBonus * 12),
      forecastEndBalance: Math.round(newDay.forecastEndBalance + cutBonus),
      status: newDay.status,
    },
  });
}
