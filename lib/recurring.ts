// Recurring bill detector (Section 11).
// Groups debits by normalized merchant and day-of-month across months.

export interface RawTxnForRecurring {
  occurred_at: string;
  amount: number;
  direction: "debit" | "credit";
  merchant: string | null;
  category: string | null;
  narration?: string | null;
}

export interface DetectedBill {
  label: string;
  category: string;
  amount: number;
  is_estimate: boolean;
  frequency: "monthly" | "quarterly" | "yearly" | "custom";
  due_day: number;
  due_months: number[] | null;
  source: "detected";
}

export interface DetectedIncome {
  label: string;
  amount: number;
  credit_day: number;
  is_variable: boolean;
}

function normalizeMerchant(raw: string | null | undefined): string {
  if (!raw) return "UNKNOWN";
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function inferBillCategory(label: string): string {
  const l = label.toLowerCase();
  if (l.includes("rent") || l.includes("landlord")) return "Rent";
  if (l.includes("emi") || l.includes("bajaj") || l.includes("loan")) return "EMI";
  if (l.includes("school") || l.includes("college")) return "Education";
  if (l.includes("tuition") || l.includes("class") || l.includes("academy")) return "Extra Classes";
  if (l.includes("sip") || l.includes("groww") || l.includes("mutual") || l.includes("zerodha")) return "Investments";
  if (l.includes("insurance") || l.includes("lic")) return "Medical";
  if (l.includes("eb") || l.includes("tangedco") || l.includes("electric")) return "Utilities";
  if (l.includes("airtel") || l.includes("jio") || l.includes("act") || l.includes("broadband")) return "Telecom & Internet";
  return "Other";
}

export function detectRecurringBills(txns: RawTxnForRecurring[]): DetectedBill[] {
  const groups = new Map<string, { merchant: string; amounts: number[]; days: number[]; months: Set<number>; ym: Set<string> }>();

  for (const t of txns) {
    if (t.direction !== "debit") continue;
    const key = normalizeMerchant(t.merchant || t.narration);
    if (key === "UNKNOWN" || key.includes("ATM") || key.includes("UPI") && key.length < 6) continue;
    const datePart = t.occurred_at.slice(0, 10);
    const [y, m, d] = datePart.split("-").map(Number);
    if (!m || !d) continue;

    const existing = groups.get(key) ?? {
      merchant: (t.merchant || t.narration || key).trim(),
      amounts: [],
      days: [],
      months: new Set<number>(),
      ym: new Set<string>(),
    };
    existing.amounts.push(Number(t.amount));
    existing.days.push(d);
    existing.months.add(m);
    existing.ym.add(`${y}-${String(m).padStart(2, "0")}`);
    groups.set(key, existing);
  }

  const detected: DetectedBill[] = [];
  for (const [, g] of groups) {
    if (g.ym.size < 2) continue;

    // Median day and spread
    const sortedDays = [...g.days].sort((a, b) => a - b);
    const medianDay = sortedDays[Math.floor(sortedDays.length / 2)];
    const daySpread = sortedDays[sortedDays.length - 1] - sortedDays[0];
    if (daySpread > 6) continue;

    const minAmt = Math.min(...g.amounts);
    const maxAmt = Math.max(...g.amounts);
    const avgAmt = g.amounts.reduce((a, b) => a + b, 0) / g.amounts.length;
    const isVariable = maxAmt - minAmt > avgAmt * 0.1;

    // Ignore tiny everyday habits (like daily milk/coffee)
    if (avgAmt < 300) continue;

    const cat = inferBillCategory(g.merchant);
    const monthsList = Array.from(g.months).sort((a, b) => a - b);

    let frequency: DetectedBill["frequency"] = "monthly";
    let dueMonths: number[] | null = null;
    if (g.ym.size >= 6) {
      frequency = "monthly";
    } else if (monthsList.length <= 4) {
      frequency = "custom";
      dueMonths = monthsList;
    }

    // Only keep bill-like categories or tightly clustered recurring debits
    const isBillLike =
      ["Rent", "EMI", "Education", "Extra Classes", "Investments", "Medical", "Utilities", "Telecom & Internet"].includes(cat) ||
      (!isVariable && avgAmt >= 800 && daySpread <= 3);
    if (!isBillLike) continue;

    detected.push({
      label: g.merchant,
      category: cat,
      // Conservative estimate for variable bills (Section 10: highest earlier fee)
      amount: Math.round((isVariable ? maxAmt : avgAmt) * 100) / 100,
      is_estimate: isVariable,
      frequency,
      due_day: medianDay,
      due_months: dueMonths,
      source: "detected",
    });
  }

  return detected.sort((a, b) => a.due_day - b.due_day);
}

export function detectIncomeSources(txns: RawTxnForRecurring[]): DetectedIncome[] {
  const credits = txns.filter((t) => t.direction === "credit" && Number(t.amount) >= 5000);
  const groups = new Map<string, { label: string; amounts: number[]; days: number[] }>();

  for (const t of credits) {
    const key = normalizeMerchant(t.merchant || t.narration || "SALARY");
    const day = Number(t.occurred_at.slice(8, 10)) || 1;
    const g = groups.get(key) ?? { label: (t.merchant || "Salary").trim(), amounts: [], days: [] };
    g.amounts.push(Number(t.amount));
    g.days.push(day);
    groups.set(key, g);
  }

  const results: DetectedIncome[] = [];
  for (const [, g] of groups) {
    const sortedDays = [...g.days].sort((a, b) => a - b);
    const min = Math.min(...g.amounts);
    const max = Math.max(...g.amounts);
    const avg = g.amounts.reduce((a, b) => a + b, 0) / g.amounts.length;
    results.push({
      label: g.label,
      amount: Math.round(avg * 100) / 100,
      credit_day: sortedDays[Math.floor(sortedDays.length / 2)],
      is_variable: max - min > avg * 0.1,
    });
  }
  return results.sort((a, b) => b.amount - a.amount);
}
