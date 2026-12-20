import { createClient } from "./supabase/server";
import { getAppToday, endOfDayISTIso } from "./clock";
import { computePlanSummary } from "./planner";
import type {
  Allowance,
  Goal,
  IncomeSource,
  MedicalItem,
  PlanSummary,
  PlanView,
  Profile,
  RecurringBill,
  Transaction,
} from "./types";

export async function requireAuthedUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    return { supabase, user: null };
  }
  return { supabase, user };
}

export async function loadPlanContext(userId: string) {
  const supabase = await createClient();
  const [
    profileRes,
    incomeRes,
    billsRes,
    medicalRes,
    allowanceRes,
    goalsRes,
    extraClassesRes,
    accountsRes,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("income_sources").select("*").eq("user_id", userId),
    supabase.from("recurring_bills").select("*").eq("user_id", userId),
    supabase.from("medical_items").select("*").eq("user_id", userId),
    supabase.from("allowances").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("goals").select("*").eq("user_id", userId),
    supabase.from("extra_classes").select("*").eq("user_id", userId),
    supabase.from("accounts").select("*").eq("user_id", userId),
  ]);

  const profile = profileRes.data as Profile | null;
  const asOf = getAppToday(profile);
  const cutoffIso = endOfDayISTIso(asOf);

  const txnsRes = await supabase
    .from("transactions")
    .select("id, occurred_at, amount, direction, category, merchant, balance_after, mode, narration, source, account_id, external_id, subcategory, user_id")
    .eq("user_id", userId)
    .lte("occurred_at", cutoffIso)
    .order("occurred_at", { ascending: true })
    .limit(2000);

  const openingBalance = (accountsRes.data ?? []).reduce(
    (s, a) => s + Number(a.opening_balance ?? 0),
    0
  );

  return {
    supabase,
    profile,
    asOf,
    openingBalance,
    incomeSources: (incomeRes.data ?? []) as IncomeSource[],
    recurringBills: (billsRes.data ?? []) as RecurringBill[],
    medicalItems: (medicalRes.data ?? []) as MedicalItem[],
    allowance: (allowanceRes.data ?? null) as Allowance | null,
    goals: (goalsRes.data ?? []) as Goal[],
    extraClasses: extraClassesRes.data ?? [],
    transactions: (txnsRes.data ?? []) as Transaction[],
  };
}

export async function loadPlanSummary(userId: string, view: PlanView): Promise<PlanSummary> {
  const ctx = await loadPlanContext(userId);
  return computePlanSummary({
    userName: ctx.profile?.name || "",
    city: ctx.profile?.city ?? null,
    language: ctx.profile?.language === "ta" ? "ta" : "en",
    isDemo: Boolean(ctx.profile?.is_demo),
    asOf: ctx.asOf,
    view,
    openingBalance: ctx.openingBalance,
    transactions: ctx.transactions,
    incomeSources: ctx.incomeSources,
    recurringBills: ctx.recurringBills,
    medicalItems: ctx.medicalItems,
    allowance: ctx.allowance,
    goals: ctx.goals,
    extraClasses: ctx.extraClasses,
  });
}
