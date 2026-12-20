// Section 14: Detect leaks in code FIRST, then ask Gemini only to phrase the structured finding.

import { callGeminiText } from "./gemini.ts";
import { endOfDayISTIso } from "./clock.ts";
import { SUGGESTION_CONFIG } from "./config.ts";
import { getServerDict, formatTemplate } from "./i18n-server.ts";
import { formatINR, type Language, type Transaction, type UpcomingBillItem } from "./types.ts";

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
  balance: number,
  language: Language = "en"
): StructuredSuggestion {
  const dict = getServerDict(language);
  const locale = language === "ta" ? "ta-IN" : "en-IN";
  const cutoff = new Date(endOfDayISTIso(asOf)).getTime();
  const windowStart = cutoff - 30 * 86_400_000;

  const recentDebits = transactions.filter((t) => {
    if (t.direction !== "debit") return false;
    const ms = new Date(t.occurred_at).getTime();
    return ms >= windowStart && ms <= cutoff;
  });

  // 1. Check for a big upcoming bill relative to balance
  const bigSoon = upcomingBills.find(
    (b) =>
      b.daysAway <= SUGGESTION_CONFIG.bigBillDaysWindow &&
      b.amount >= balance * SUGGESTION_CONFIG.bigBillBalanceRatio
  );
  if (bigSoon) {
    return {
      kind: "warning",
      bill_label: bigSoon.label,
      bill_amount: Math.round(bigSoon.amount),
      fallbackText: formatTemplate(dict.suggestions.bigBillWarning, {
        label: bigSoon.label,
        amount: formatINR(bigSoon.amount, { locale }),
        days: bigSoon.daysAway,
      }),
    };
  }

  // 2. Quick-commerce swap vs local shops
  const quickSpend = recentDebits
    .filter((t) => {
      const m = `${t.merchant ?? ""} ${t.category ?? ""}`.toLowerCase();
      return SUGGESTION_CONFIG.quickCommerceTerms.some((term) => m.includes(term));
    })
    .reduce((s, t) => s + Number(t.amount), 0);

  if (quickSpend >= SUGGESTION_CONFIG.minQuickCommerceSpend) {
    const estSaving = Math.round((quickSpend * SUGGESTION_CONFIG.quickCommerceSavingRatio) / 50) * 50;
    return {
      kind: "swap",
      merchant: "instant delivery apps",
      alt_name: "local grocery stores",
      monthly_spend: Math.round(quickSpend),
      est_saving: estSaving,
      fallbackText: formatTemplate(dict.suggestions.quickSwap, {
        spend: formatINR(quickSpend, { locale }),
        saving: formatINR(estSaving, { locale }),
      }),
    };
  }

  // 3. Ride-hailing vs public transit
  const cabSpend = recentDebits
    .filter((t) => {
      const m = `${t.merchant ?? ""}`.toLowerCase();
      return SUGGESTION_CONFIG.cabTerms.some((term) => m.includes(term));
    })
    .reduce((s, t) => s + Number(t.amount), 0);

  if (cabSpend >= SUGGESTION_CONFIG.minCabSpend) {
    const estSaving = Math.round((cabSpend * SUGGESTION_CONFIG.cabSavingRatio) / 50) * 50;
    return {
      kind: "swap",
      merchant: "ride-hailing apps",
      alt_name: "public transit",
      monthly_spend: Math.round(cabSpend),
      est_saving: estSaving,
      fallbackText: formatTemplate(dict.suggestions.cabSwap, {
        spend: formatINR(cabSpend, { locale }),
        saving: formatINR(estSaving, { locale }),
      }),
    };
  }

  // 4. ATM cash without category
  const cashSpend = recentDebits
    .filter(
      (t) =>
        (t.category ?? "").toLowerCase().includes("cash") ||
        (t.merchant ?? "").toLowerCase().includes("atm")
    )
    .reduce((s, t) => s + Number(t.amount), 0);
  if (cashSpend >= SUGGESTION_CONFIG.minCashSpend) {
    return {
      kind: "leak",
      merchant: "ATM cash",
      monthly_spend: Math.round(cashSpend),
      est_saving: Math.round((cashSpend * SUGGESTION_CONFIG.cashSavingRatio) / 50) * 50,
      fallbackText: formatTemplate(dict.suggestions.cashLeak, {
        spend: formatINR(cashSpend, { locale }),
      }),
    };
  }

  return {
    kind: "tip",
    fallbackText: dict.suggestions.defaultTip,
  };
}

export async function generateSuggestionText(
  structured: StructuredSuggestion,
  language: Language = "en"
): Promise<string> {
  const langLabel = language === "ta" ? "Tamil" : "English";
  const prompt = `Write ONE short, warm, supportive sentence in ${langLabel} (max 30 words) for a busy parent managing household spending based ONLY on this JSON finding. Never invent or change any numbers. Do not name specific cities or stores that are not in the JSON.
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
