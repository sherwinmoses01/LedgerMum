// Section 14: Detect leaks in code FIRST, then ask Gemini only to phrase the structured finding.

import { callGeminiText } from "./gemini.ts";
import { endOfDayISTIso } from "./clock.ts";
import type { Transaction, UpcomingBillItem } from "./types.ts";

export interface StructuredSuggestion {
  kind: "leak" | "swap" | "warning" | "tip";
  merchant?: string;
  monthly_spend?: number;
  est_saving?: number;
  alt_name?: string;
  bill_label?: string;
  bill_amount?: number;
  fallbackText: string;
}

export function detectStructuredSuggestion(
  transactions: Pick<Transaction, "occurred_at" | "amount" | "direction" | "merchant" | "category">[],
  asOf: string,
  upcomingBills: UpcomingBillItem[],
  balance: number
): StructuredSuggestion {
  const cutoff = new Date(endOfDayISTIso(asOf)).getTime();
  const windowStart = cutoff - 30 * 86_400_000;

  const recentDebits = transactions.filter((t) => {
    if (t.direction !== "debit") return false;
    const ms = new Date(t.occurred_at).getTime();
    return ms >= windowStart && ms <= cutoff;
  });

  // 1. Check for a big upcoming bill relative to balance
  const bigSoon = upcomingBills.find((b) => b.daysAway <= 7 && b.amount >= balance * 0.18);
  if (bigSoon) {
    return {
      kind: "warning",
      bill_label: bigSoon.label,
      bill_amount: Math.round(bigSoon.amount),
      est_saving: null as unknown as number | undefined,
      fallbackText: `${bigSoon.label} (₹${Math.round(bigSoon.amount).toLocaleString("en-IN")}${bigSoon.isEstimate ? " estimated" : ""}) is due in ${bigSoon.daysAway} days. Keep extra room in your balance until it clears.`,
    };
  }

  // 2. Quick-commerce swap (Blinkit / Zepto / Instamart vs local shops)
  const quickSpend = recentDebits
    .filter((t) => {
      const m = `${t.merchant ?? ""} ${t.category ?? ""}`.toLowerCase();
      return m.includes("blinkit") || m.includes("zepto") || m.includes("instamart") || m.includes("quick commerce");
    })
    .reduce((s, t) => s + Number(t.amount), 0);

  if (quickSpend >= 800) {
    const estSaving = Math.round(quickSpend * 0.25 / 50) * 50;
    return {
      kind: "swap",
      merchant: "Quick Commerce (Blinkit/Zepto)",
      alt_name: "local shops like Aavin & Sri Murugan Stores",
      monthly_spend: Math.round(quickSpend),
      est_saving: estSaving,
      fallbackText: `You spent ₹${Math.round(quickSpend).toLocaleString("en-IN")} on instant delivery apps in the last 30 days. Moving weekly staples to local shops could save about ₹${estSaving.toLocaleString("en-IN")}/month.`,
    };
  }

  // 3. Cab vs Metro
  const cabSpend = recentDebits
    .filter((t) => {
      const m = `${t.merchant ?? ""}`.toLowerCase();
      return m.includes("uber") || m.includes("ola");
    })
    .reduce((s, t) => s + Number(t.amount), 0);

  if (cabSpend >= 1000) {
    const estSaving = Math.round(cabSpend * 0.3 / 50) * 50;
    return {
      kind: "swap",
      merchant: "Cab rides",
      alt_name: "Metro",
      monthly_spend: Math.round(cabSpend),
      est_saving: estSaving,
      fallbackText: `Cab rides added up to ₹${Math.round(cabSpend).toLocaleString("en-IN")} recently. Taking the Metro for two trips a week could save about ₹${estSaving.toLocaleString("en-IN")}/month.`,
    };
  }

  // 4. ATM cash without category
  const cashSpend = recentDebits
    .filter((t) => (t.category ?? "").toLowerCase().includes("cash") || (t.merchant ?? "").toLowerCase().includes("atm"))
    .reduce((s, t) => s + Number(t.amount), 0);
  if (cashSpend >= 1500) {
    return {
      kind: "leak",
      merchant: "ATM cash",
      monthly_spend: Math.round(cashSpend),
      est_saving: Math.round(cashSpend * 0.1 / 50) * 50,
      fallbackText: `You withdrew ₹${Math.round(cashSpend).toLocaleString("en-IN")} in cash recently. Logging quick notes for cash spends helps spot small leaks early.`,
    };
  }

  return {
    kind: "tip",
    fallbackText: "Keep your personal allowance protected this month — small predictable treats make sticking to the plan easier.",
  };
}

export async function generateSuggestionText(structured: StructuredSuggestion): Promise<string> {
  const prompt = `Write ONE short, warm, supportive sentence (max 30 words) for a busy single working mother in Chennai based ONLY on this JSON finding. Never invent or change any numbers. Do not use exclamation mark spam.
Finding: ${JSON.stringify({
    kind: structured.kind,
    merchant: structured.merchant,
    alt_name: structured.alt_name,
    monthly_spend: structured.monthly_spend,
    est_saving: structured.est_saving,
    bill_label: structured.bill_label,
    bill_amount: structured.bill_amount,
  })}`;

  const text = await callGeminiText(prompt);
  if (!text) return structured.fallbackText;
  return text.replace(/^["']|["']$/g, "").trim() || structured.fallbackText;
}
