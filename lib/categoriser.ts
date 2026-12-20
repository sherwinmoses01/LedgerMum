// Merchant rule categoriser first (free & instant), Gemini fallback only for unresolved merchants.

import { callGeminiJson } from "./gemini.ts";
import { CATEGORIES } from "./types.ts";

const MERCHANT_RULES: { pattern: RegExp; category: (typeof CATEGORIES)[number] }[] = [
  { pattern: /\b(blinkit|zepto|instamart|swiggy instamart|dunzo|bigbasket now)\b/i, category: "Quick Commerce" },
  { pattern: /\b(aavin|veg vendor|vegetable|keerai|fruit|milk|dairy|tender coconut)\b/i, category: "Vegetables & Dairy" },
  { pattern: /\b(sri murugan|supermarket|dmart|reliance fresh|nilgiris|more|bigbasket|grocer|provision|stores)\b/i, category: "Groceries" },
  { pattern: /\b(swiggy|zomato|saravana|hotel|cafe|coffee|tea|bakery|restaurant|chai|dosa|biryani|a2b|sangeetha)\b/i, category: "Dining & Snacks" },
  { pattern: /\b(uber|ola|rapido|metro|cmrl|mtc|bus|train|irctc|auto|cab|redbus)\b/i, category: "Transport" },
  { pattern: /\b(petrol|diesel|hpcl|bpcl|iocl|indian oil|bharat petroleum|shell|fuel)\b/i, category: "Fuel" },
  { pattern: /\b(rent|landlord|house owner)\b/i, category: "Rent" },
  { pattern: /\b(emi|bajaj finserv|hdfc loan|loan repayment|credit card bill)\b/i, category: "EMI" },
  { pattern: /\b(school fee|school fees|vidyalaya|public school|college fee|books|stationery)\b/i, category: "Education" },
  { pattern: /\b(tuition|bharatanatyam|music class|karate|swimming|dance|coding class|abacus|coaching)\b/i, category: "Extra Classes" },
  { pattern: /\b(apollo|medplus|pharmacy|medical|hospital|clinic|lab|diagnostic|star health|insurance)\b/i, category: "Medical" },
  { pattern: /\b(tangedco|eb bill|electricity|water tax|gas|indane|bharatgas|hp gas|piped gas|bescom)\b/i, category: "Utilities" },
  { pattern: /\b(airtel|jio|vi|vodafone|bsnl|act fibernet|hathway|broadband|recharge)\b/i, category: "Telecom & Internet" },
  { pattern: /\b(salon|parlour|parlor|nykaa|spa|self care|personal)\b/i, category: "Personal & Self-Care" },
  { pattern: /\b(amazon|flipkart|myntra|ajio|meesho|decathlon|westside|pothys|saravana stores)\b/i, category: "Shopping" },
  { pattern: /\b(groww|zerodha|sip|mutual fund|ppf|nps|rd deposit)\b/i, category: "Investments" },
  { pattern: /\b(atm|cash withdrawal|atm wdl)\b/i, category: "Cash Withdrawal" },
  { pattern: /\b(salary|payroll|neft cr.*sal)\b/i, category: "Salary" },
];

export function categoriseByRules(merchant?: string | null, narration?: string | null): string | null {
  const text = `${merchant ?? ""} ${narration ?? ""}`.trim();
  if (!text) return null;
  for (const rule of MERCHANT_RULES) {
    if (rule.pattern.test(text)) return rule.category;
  }
  return null;
}

export async function categoriseBatchWithFallback(
  items: { key: string; merchant: string; narration?: string }[]
): Promise<Map<string, string>> {
  const results = new Map<string, string>();
  const unresolved: { key: string; text: string }[] = [];

  for (const item of items) {
    const matched = categoriseByRules(item.merchant, item.narration);
    if (matched) {
      results.set(item.key, matched);
    } else {
      unresolved.push({ key: item.key, text: `${item.merchant} ${item.narration ?? ""}`.trim() });
    }
  }

  if (unresolved.length === 0) return results;

  const uniqueTexts = Array.from(new Set(unresolved.map((u) => u.text))).slice(0, 40);
  const prompt = `Categorise each Indian household transaction description into exactly ONE category from this list:
${JSON.stringify(CATEGORIES)}
Return a JSON object mapping each exact input string to its category string.
Inputs:
${JSON.stringify(uniqueTexts)}`;

  const aiMap = await callGeminiJson<Record<string, string>>(prompt);
  if (aiMap) {
    const allowed = new Set<string>(CATEGORIES);
    for (const u of unresolved) {
      const candidate = aiMap[u.text];
      results.set(u.key, candidate && allowed.has(candidate) ? candidate : "Other");
    }
  } else {
    for (const u of unresolved) {
      results.set(u.key, "Other");
    }
  }
  return results;
}
