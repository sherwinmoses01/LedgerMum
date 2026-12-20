import { NextResponse } from "next/server";
import { requireAuthedUser } from "@/lib/plan-loader";
import { detectIncomeSources, detectRecurringBills, type RawTxnForRecurring } from "@/lib/recurring";
import { categoriseByRules } from "@/lib/categoriser";

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export async function POST(request: Request) {
  const { user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Please upload a CSV statement" }, { status: 400 });
  }

  const text = await file.text();
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return NextResponse.json({ error: "CSV file appears empty" }, { status: 400 });
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idxDate = headers.findIndex((h) => h.includes("date"));
  const idxAmt = headers.findIndex((h) => h.includes("amount"));
  const idxDir = headers.findIndex((h) => h.includes("direction") || h.includes("type"));
  const idxMerchant = headers.findIndex((h) => h.includes("merchant") || h.includes("payee"));
  const idxNarr = headers.findIndex((h) => h.includes("narration") || h.includes("desc"));
  const idxCat = headers.findIndex((h) => h.includes("category"));

  const rows: RawTxnForRecurring[] = [];
  for (let i = 1; i < Math.min(lines.length, 6000); i++) {
    const cols = parseCsvLine(lines[i]);
    const rawDate = idxDate >= 0 ? cols[idxDate] : "";
    const rawAmt = Number((idxAmt >= 0 ? cols[idxAmt] : "0").replace(/[₹,\s]/g, ""));
    if (!rawDate || !Number.isFinite(rawAmt) || rawAmt <= 0) continue;

    const rawDir = (idxDir >= 0 ? cols[idxDir] : "debit").toLowerCase();
    const direction: "debit" | "credit" = rawDir.includes("credit") || rawDir === "cr" ? "credit" : "debit";
    const merchant = idxMerchant >= 0 ? cols[idxMerchant] : "";
    const narration = idxNarr >= 0 ? cols[idxNarr] : "";
    const category = (idxCat >= 0 && cols[idxCat]) || categoriseByRules(merchant, narration) || "Other";

    rows.push({
      occurred_at: rawDate.slice(0, 10),
      amount: rawAmt,
      direction,
      merchant,
      narration,
      category,
    });
  }

  const detectedBills = detectRecurringBills(rows);
  const detectedIncome = detectIncomeSources(rows);

  return NextResponse.json({
    rowCount: rows.length,
    detectedBills,
    detectedIncome,
  });
}
