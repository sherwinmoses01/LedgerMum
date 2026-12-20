// Deterministic spending planner engine (Sections 10 & 11).
// Every money number in LedgerMum is computed here — never by AI.

import {
  addDays,
  diffDays,
  endOfDayISTIso,
  formatShortDate,
  parseDateUTC,
  safeDateInMonth,
} from "./clock.ts";
import type {
  Allowance,
  BreakdownLine,
  Goal,
  IncomeSource,
  MedicalItem,
  PlanStatus,
  PlanSummary,
  PlanView,
  RecurringBill,
  Transaction,
  UpcomingBillItem,
} from "./types.ts";

export interface PlannerInput {
  userName: string;
  isDemo: boolean;
  asOf: string; // YYYY-MM-DD
  view: PlanView;
  openingBalance?: number;
  transactions: Pick<
    Transaction,
    "occurred_at" | "amount" | "direction" | "category" | "balance_after" | "merchant"
  >[];
  incomeSources: Pick<IncomeSource, "label" | "amount" | "credit_day" | "is_variable">[];
  recurringBills: Pick<
    RecurringBill,
    "id" | "label" | "category" | "amount" | "is_estimate" | "frequency" | "due_day" | "due_months"
  >[];
  medicalItems: Pick<MedicalItem, "kind" | "for_whom" | "amount" | "frequency" | "renewal_date">[];
  allowance: Pick<Allowance, "monthly_amount" | "protected"> | null;
  goals: Pick<Goal, "label" | "target_amount" | "saved_amount" | "target_date">[];
  extraClasses?: { class_type: string; amount: number; frequency: "monthly" | "quarterly" | "yearly"; due_day: number | null }[];
}

const FIXED_BILL_CATEGORIES = new Set([
  "rent",
  "emi",
  "education",
  "school fees",
  "investments",
  "sip",
  "insurance",
  "extra classes",
  "tuition",
]);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function getBalanceAsOf(
  transactions: PlannerInput["transactions"],
  asOf: string,
  openingBalance = 0
): number {
  const cutoff = new Date(endOfDayISTIso(asOf)).getTime();
  const eligible = transactions
    .filter((t) => new Date(t.occurred_at).getTime() <= cutoff)
    .sort((a, b) => new Date(a.occurred_at).getTime() - new Date(b.occurred_at).getTime());

  if (eligible.length === 0) return round2(openingBalance);

  const last = eligible[eligible.length - 1];
  if (last.balance_after !== null && last.balance_after !== undefined) {
    return round2(Number(last.balance_after));
  }

  let bal = openingBalance;
  for (const t of eligible) {
    bal += t.direction === "credit" ? Number(t.amount) : -Number(t.amount);
  }
  return round2(bal);
}

/**
 * Returns the next payday strictly after `asOf` (e.g., on 2025-11-02 with credit_day=1 -> 2025-12-01).
 */
export function getNextPayday(
  incomeSources: PlannerInput["incomeSources"],
  asOf: string
): string {
  const d = parseDateUTC(asOf);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;

  if (incomeSources.length === 0) {
    // Fallback: 1st of next month
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    return safeDateInMonth(nextYear, nextMonth, 1);
  }

  const candidates: string[] = [];
  for (const src of incomeSources) {
    const thisMonth = safeDateInMonth(year, month, src.credit_day);
    if (thisMonth > asOf) {
      candidates.push(thisMonth);
    } else {
      const nextMonth = month === 12 ? 1 : month + 1;
      const nextYear = month === 12 ? year + 1 : year;
      candidates.push(safeDateInMonth(nextYear, nextMonth, src.credit_day));
    }
  }
  candidates.sort();
  return candidates[0];
}

function billOccursInMonth(bill: PlannerInput["recurringBills"][number], month1to12: number): boolean {
  if (bill.due_months && bill.due_months.length > 0) {
    return bill.due_months.includes(month1to12);
  }
  if (bill.frequency === "monthly") return true;
  if (bill.frequency === "quarterly") return [1, 4, 7, 10].includes(month1to12);
  if (bill.frequency === "yearly") return month1to12 === 1;
  return true;
}

/**
 * Lists all recurring bill occurrences in [fromDate, toDate) (exclusive of toDate).
 */
export function getBillsBetween(
  bills: PlannerInput["recurringBills"],
  fromDate: string,
  toDate: string
): UpcomingBillItem[] {
  const items: UpcomingBillItem[] = [];
  const start = parseDateUTC(fromDate);
  const end = parseDateUTC(toDate);

  let y = start.getUTCFullYear();
  let m = start.getUTCMonth() + 1;
  const endY = end.getUTCFullYear();
  const endM = end.getUTCMonth() + 1;

  while (y < endY || (y === endY && m <= endM)) {
    for (const bill of bills) {
      if (!billOccursInMonth(bill, m)) continue;
      const dueDate = safeDateInMonth(y, m, bill.due_day);
      if (dueDate >= fromDate && dueDate < toDate) {
        items.push({
          id: bill.id,
          label: bill.label,
          category: bill.category,
          amount: Number(bill.amount),
          dueDate,
          daysAway: diffDays(fromDate, dueDate),
          isEstimate: bill.is_estimate,
        });
      }
    }
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }

  return items.sort((a, b) => (a.dueDate === b.dueDate ? b.amount - a.amount : a.dueDate.localeCompare(b.dueDate)));
}

export function annualizeMedicalItems(medicalItems: PlannerInput["medicalItems"]): number {
  let total = 0;
  for (const item of medicalItems) {
    const amt = Number(item.amount);
    if (item.frequency === "monthly") total += amt * 12;
    else if (item.frequency === "quarterly") total += amt * 4;
    else total += amt; // yearly or one_time buffer
  }
  return round2(total);
}

export function annualizeExtraClasses(
  extraClasses: NonNullable<PlannerInput["extraClasses"]> = []
): number {
  let total = 0;
  for (const ec of extraClasses) {
    const amt = Number(ec.amount);
    if (ec.frequency === "monthly") total += amt * 12;
    else if (ec.frequency === "quarterly") total += amt * 4;
    else total += amt;
  }
  return round2(total);
}

export function monthlyGoalContribution(
  goals: PlannerInput["goals"],
  asOf: string
): number {
  let total = 0;
  for (const g of goals) {
    const remaining = Math.max(0, Number(g.target_amount) - Number(g.saved_amount));
    if (remaining <= 0) continue;
    if (!g.target_date) continue;
    const daysLeft = Math.max(30, diffDays(asOf, g.target_date));
    const monthsLeft = Math.max(1, Math.ceil(daysLeft / 30));
    total += remaining / monthsLeft;
  }
  return round2(total);
}

export function annualGoalContribution(
  goals: PlannerInput["goals"],
  asOf: string
): number {
  let total = 0;
  for (const g of goals) {
    const remaining = Math.max(0, Number(g.target_amount) - Number(g.saved_amount));
    if (remaining <= 0) continue;
    if (!g.target_date) continue;
    const daysLeft = Math.max(30, diffDays(asOf, g.target_date));
    if (daysLeft <= 365) {
      total += remaining;
    } else {
      total += (remaining / daysLeft) * 365;
    }
  }
  return round2(total);
}

/**
 * Estimates typical daily everyday (non-bill) spend from the median of the last 3 completed months.
 */
export function getTypicalDailySpend(
  transactions: PlannerInput["transactions"],
  asOf: string,
  fallback = 1000
): number {
  const cutoff = new Date(endOfDayISTIso(asOf)).getTime();
  const byMonth = new Map<string, number>();

  for (const t of transactions) {
    if (t.direction !== "debit") continue;
    const time = new Date(t.occurred_at).getTime();
    if (time > cutoff) continue;
    const cat = (t.category ?? "").toLowerCase();
    if (FIXED_BILL_CATEGORIES.has(cat)) continue;
    const ym = t.occurred_at.slice(0, 7);
    byMonth.set(ym, (byMonth.get(ym) ?? 0) + Number(t.amount));
  }

  const currentYM = asOf.slice(0, 7);
  const completed = Array.from(byMonth.entries())
    .filter(([ym]) => ym < currentYM)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 3)
    .map(([, sum]) => sum / 30);

  if (completed.length === 0) return fallback;
  completed.sort((a, b) => a - b);
  const mid = Math.floor(completed.length / 2);
  const median = completed.length % 2 === 0 ? (completed[mid - 1] + completed[mid]) / 2 : completed[mid];
  return round2(median || fallback);
}

export function computeStatus(
  dailyAvailable: number,
  typicalDailySpend: number,
  forecastEndBalance: number,
  safetyFloor = 2000
): PlanStatus {
  if (dailyAvailable < 0 || forecastEndBalance < safetyFloor) return "red";
  if (typicalDailySpend <= 0) return "green";
  const ratio = dailyAvailable / typicalDailySpend;
  if (ratio >= 1.0) return "green";
  if (ratio >= 0.5) return "amber";
  return "red";
}

function getAllowanceLeftThisMonth(
  allowance: PlannerInput["allowance"],
  transactions: PlannerInput["transactions"],
  asOf: string
): number {
  if (!allowance || !allowance.protected) return 0;
  const monthPrefix = asOf.slice(0, 7);
  const cutoff = new Date(endOfDayISTIso(asOf)).getTime();
  const spent = transactions
    .filter((t) => {
      if (t.direction !== "debit") return false;
      if (!t.occurred_at.startsWith(monthPrefix)) return false;
      if (new Date(t.occurred_at).getTime() > cutoff) return false;
      const cat = (t.category ?? "").toLowerCase();
      return cat.includes("personal") || cat.includes("self-care") || cat.includes("allowance");
    })
    .reduce((sum, t) => sum + Number(t.amount), 0);
  return round2(Math.max(0, Number(allowance.monthly_amount) - spent));
}

export function computePlanSummary(input: PlannerInput): PlanSummary {
  const { asOf, view, incomeSources, recurringBills, medicalItems, allowance, goals, transactions, openingBalance = 0 } = input;
  const balance = getBalanceAsOf(transactions, asOf, openingBalance);
  const nextPayday = getNextPayday(incomeSources, asOf);
  const daysToPayday = Math.max(1, diffDays(asOf, nextPayday));
  const typicalDailySpend = getTypicalDailySpend(transactions, asOf, 1040);

  const billsBeforePayday = getBillsBetween(recurringBills, asOf, nextPayday);
  const billsBeforePaydayTotal = round2(billsBeforePayday.reduce((s, b) => s + b.amount, 0));

  const allowanceLeft = getAllowanceLeftThisMonth(allowance, transactions, asOf);
  const goalDueThisMonth = monthlyGoalContribution(goals, asOf);

  const monthLeft = round2(balance - billsBeforePaydayTotal - goalDueThisMonth - allowanceLeft);
  const daySafe = round2(monthLeft / daysToPayday);

  const forecastEndBalance = round2(balance - billsBeforePaydayTotal - daysToPayday * typicalDailySpend);

  const warnings: string[] = [];
  const bigEstimate = billsBeforePayday.find((b) => b.isEstimate && b.amount >= 10000);
  if (bigEstimate) {
    warnings.push(
      `${bigEstimate.label} (est. ₹${Math.round(bigEstimate.amount).toLocaleString("en-IN")}) is due on ${formatShortDate(bigEstimate.dueDate)}.`
    );
  }
  if (forecastEndBalance < 2000) {
    warnings.push("Your forecast balance before payday is getting thin.");
  }

  // Rolling next 12 months
  const oneYearLater = addDays(asOf, 365);
  const annualIncome = round2(incomeSources.reduce((s, i) => s + Number(i.amount) * 12, 0));
  const billsNext12 = getBillsBetween(recurringBills, asOf, oneYearLater);
  const annualBillsTotal = round2(billsNext12.reduce((s, b) => s + b.amount, 0));
  const annualAllowance = allowance?.protected ? round2(Number(allowance.monthly_amount) * 12) : 0;
  const annualMedical = annualizeMedicalItems(medicalItems);
  const annualGoals = annualGoalContribution(goals, asOf);
  const annualExtra = annualizeExtraClasses(input.extraClasses ?? []);

  const yearLeft = round2(
    balance + annualIncome - annualBillsTotal - annualExtra - annualAllowance - annualMedical - annualGoals
  );
  const yearPerDay = round2(yearLeft / 365);

  if (view === "day") {
    const breakdown: BreakdownLine[] = [
      { label: "Current balance", amount: balance, kind: "base" },
      { label: `Upcoming bills (${billsBeforePayday.length})`, amount: -billsBeforePaydayTotal, kind: "subtract" },
      ...(allowanceLeft > 0
        ? [{ label: "Your protected allowance", amount: -allowanceLeft, kind: "subtract" as const }]
        : []),
      ...(goalDueThisMonth > 0
        ? [{ label: "Goal savings until payday", amount: -goalDueThisMonth, kind: "subtract" as const }]
        : []),
      { label: `Divided by ${daysToPayday} days to payday`, amount: daysToPayday, kind: "meta", note: `Next payday ${formatShortDate(nextPayday)}` },
      { label: "Safe to spend today", amount: daySafe, kind: "result" },
    ];

    const topBill = billsBeforePayday[0];
    const supportingLine = topBill
      ? `Next bill: ${topBill.label} on ${formatShortDate(topBill.dueDate)} · ${daysToPayday} days to payday`
      : `${daysToPayday} days until payday (${formatShortDate(nextPayday)})`;

    return {
      view,
      asOf,
      nextPayday,
      daysToPayday,
      heroAmount: Math.round(daySafe),
      label: "Safe to spend today",
      supportingLine,
      status: computeStatus(daySafe, typicalDailySpend, forecastEndBalance),
      typicalDailySpend,
      balance,
      breakdown,
      upcomingBills: billsBeforePayday,
      forecastEndBalance,
      warnings,
      userName: input.userName,
      isDemo: input.isDemo,
    };
  }

  if (view === "month") {
    const breakdown: BreakdownLine[] = [
      { label: "Current balance", amount: balance, kind: "base" },
      { label: `Bills before ${formatShortDate(nextPayday)}`, amount: -billsBeforePaydayTotal, kind: "subtract" },
      ...(allowanceLeft > 0
        ? [{ label: "Your protected allowance", amount: -allowanceLeft, kind: "subtract" as const }]
        : []),
      ...(goalDueThisMonth > 0
        ? [{ label: "Goal savings due", amount: -goalDueThisMonth, kind: "subtract" as const }]
        : []),
      { label: "Left for everyday spending", amount: monthLeft, kind: "result" },
    ];

    return {
      view,
      asOf,
      nextPayday,
      daysToPayday,
      heroAmount: Math.round(monthLeft),
      perDayEquivalent: Math.round(daySafe),
      label: "Left until payday",
      supportingLine: `Covers ${daysToPayday} days until ${formatShortDate(nextPayday)} (≈ ₹${Math.round(daySafe).toLocaleString("en-IN")}/day)`,
      status: computeStatus(daySafe, typicalDailySpend, forecastEndBalance),
      typicalDailySpend,
      balance,
      breakdown,
      upcomingBills: billsBeforePayday,
      forecastEndBalance,
      warnings,
      userName: input.userName,
      isDemo: input.isDemo,
    };
  }

  // Year view
  const breakdown: BreakdownLine[] = [
    { label: "Current balance", amount: balance, kind: "base" },
    { label: "Expected income (12 months)", amount: annualIncome, kind: "add" },
    { label: "Fixed & annual bills (12 months)", amount: -annualBillsTotal, kind: "subtract" },
    ...(annualExtra > 0
      ? [{ label: "Extra classes (12 months)", amount: -annualExtra, kind: "subtract" as const }]
      : []),
    ...(annualAllowance > 0
      ? [{ label: "Your allowance (12 months)", amount: -annualAllowance, kind: "subtract" as const }]
      : []),
    ...(annualMedical > 0
      ? [{ label: "Medical buffer", amount: -annualMedical, kind: "subtract" as const }]
      : []),
    ...(annualGoals > 0
      ? [{ label: "Goal contributions", amount: -annualGoals, kind: "subtract" as const }]
      : []),
    { label: "Left for everyday spending (12 mo)", amount: yearLeft, kind: "result" },
  ];

  return {
    view,
    asOf,
    nextPayday,
    daysToPayday,
    heroAmount: Math.round(yearLeft),
    perDayEquivalent: Math.round(yearPerDay),
    label: "Left for the next 12 months",
    supportingLine: `About ₹${Math.round(yearPerDay).toLocaleString("en-IN")}/day after bills, allowance & medical buffer`,
    status: computeStatus(yearPerDay, typicalDailySpend, yearLeft),
    typicalDailySpend,
    balance,
    breakdown,
    upcomingBills: billsBeforePayday,
    forecastEndBalance,
    warnings,
    userName: input.userName,
    isDemo: input.isDemo,
  };
}
