export type Language = "en" | "ta";
export type PlanView = "day" | "month" | "year";
export type PlanStatus = "green" | "amber" | "red";

export interface Profile {
  id: string;
  name: string | null;
  phone: string | null;
  language: Language;
  city: string | null;
  is_demo: boolean;
  demo_as_of: string | null; // YYYY-MM-DD
  onboarded: boolean;
  created_at?: string;
}

export interface Child {
  id: string;
  user_id: string;
  name: string;
  age: number | null;
  grade: string | null;
}

export interface ExtraClass {
  id: string;
  user_id: string;
  child_id: string;
  class_type: string;
  amount: number;
  frequency: "monthly" | "quarterly" | "yearly";
  due_day: number | null;
}

export interface Dependant {
  id: string;
  user_id: string;
  label: string;
}

export interface IncomeSource {
  id: string;
  user_id: string;
  label: string;
  amount: number;
  credit_day: number;
  is_variable: boolean;
}

export interface RecurringBill {
  id: string;
  user_id: string;
  label: string;
  category: string | null;
  amount: number;
  is_estimate: boolean;
  frequency: "monthly" | "quarterly" | "yearly" | "custom";
  due_day: number;
  due_months: number[] | null;
  child_id: string | null;
  source: "user" | "detected";
}

export interface MedicalItem {
  id: string;
  user_id: string;
  kind: "medicine" | "insurance" | "checkup" | "other";
  for_whom: string;
  amount: number;
  frequency: "monthly" | "quarterly" | "yearly" | "one_time";
  renewal_date: string | null;
}

export interface Allowance {
  user_id: string;
  monthly_amount: number;
  protected: boolean;
}

export interface Account {
  id: string;
  user_id: string;
  label: string;
  opening_balance: number;
}

export interface Transaction {
  id: string;
  user_id: string;
  account_id: string | null;
  external_id: string | null;
  occurred_at: string;
  amount: number;
  direction: "debit" | "credit";
  mode: string | null;
  merchant: string | null;
  category: string | null;
  subcategory: string | null;
  narration: string | null;
  balance_after: number | null;
  source: "import" | "manual" | "voice" | "photo";
}

export interface Goal {
  id: string;
  user_id: string;
  label: string;
  target_amount: number;
  saved_amount: number;
  target_date: string | null;
}

export interface Suggestion {
  id: string;
  user_id: string;
  kind: "leak" | "swap" | "warning" | "tip";
  text: string;
  est_saving: number | null;
  status: "new" | "applied" | "dismissed";
  created_for: string | null;
  created_at: string;
}

export interface BreakdownLine {
  label: string;
  amount: number;
  kind: "base" | "add" | "subtract" | "result" | "meta";
  note?: string;
}

export interface UpcomingBillItem {
  id: string;
  label: string;
  category: string | null;
  amount: number;
  dueDate: string;
  daysAway: number;
  isEstimate: boolean;
}

export interface PlanSummary {
  view: PlanView;
  asOf: string;
  nextPayday: string;
  daysToPayday: number;
  heroAmount: number;
  perDayEquivalent?: number;
  label: string;
  supportingLine: string;
  status: PlanStatus;
  typicalDailySpend: number;
  balance: number;
  breakdown: BreakdownLine[];
  upcomingBills: UpcomingBillItem[];
  forecastEndBalance: number;
  warnings: string[];
  userName: string;
  city: string | null;
  language: Language;
  isDemo: boolean;
}

export const CATEGORIES = [
  "Groceries",
  "Vegetables & Dairy",
  "Quick Commerce",
  "Dining & Snacks",
  "Transport",
  "Fuel",
  "Rent",
  "EMI",
  "Education",
  "Extra Classes",
  "Medical",
  "Utilities",
  "Telecom & Internet",
  "Personal & Self-Care",
  "Shopping",
  "Investments",
  "Cash Withdrawal",
  "Salary",
  "Other",
] as const;

export function formatINR(amount: number, opts?: { compact?: boolean; locale?: string }): string {
  const locale = opts?.locale ?? "en-IN";
  const abs = Math.abs(amount);
  if (opts?.compact && abs >= 100000) {
    const lakhs = abs / 100000;
    const sign = amount < 0 ? "-" : "";
    const unit = locale.startsWith("ta") ? "லட்சம்" : "lakh";
    return `${sign}₹${lakhs.toFixed(2)} ${unit}`;
  }
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatINRExact(amount: number, locale = "en-IN"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
