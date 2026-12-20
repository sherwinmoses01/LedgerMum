import assert from "node:assert/strict";
import { computePlanSummary } from "../lib/planner.ts";

// Section 10 acceptance test for Persona A2 on 2025-11-02
const baseInput = {
  userName: "Anitha",
  isDemo: true,
  asOf: "2025-11-02",
  openingBalance: 86423.22,
  transactions: [
    {
      occurred_at: "2025-11-02T18:00:00+05:30",
      amount: 340,
      direction: "debit" as const,
      category: "Groceries",
      merchant: "Aavin",
      balance_after: 86423.22,
    },
    {
      occurred_at: "2025-10-15T12:00:00+05:30",
      amount: 32240, // 31 days in Oct × ₹1,040/day
      direction: "debit" as const,
      category: "Groceries",
      merchant: "Sri Murugan Stores",
      balance_after: 30000,
    },
  ],
  incomeSources: [{ label: "Salary", amount: 58000, credit_day: 1, is_variable: false }],
  recurringBills: [
    { id: "rent", label: "House Rent", category: "Rent", amount: 14000, is_estimate: false, frequency: "monthly" as const, due_day: 3, due_months: null },
    { id: "emi", label: "Bajaj Finserv EMI", category: "EMI", amount: 4200, is_estimate: false, frequency: "monthly" as const, due_day: 5, due_months: null },
    { id: "tuition", label: "Tuition Centre", category: "Education", amount: 3600, is_estimate: false, frequency: "monthly" as const, due_day: 6, due_months: null },
    { id: "sip", label: "Groww SIP", category: "Investments", amount: 1000, is_estimate: false, frequency: "monthly" as const, due_day: 7, due_months: null },
    { id: "school", label: "School Fees", category: "Education", amount: 18115.11, is_estimate: true, frequency: "custom" as const, due_day: 8, due_months: [3, 6, 11] },
  ],
  medicalItems: [{ kind: "insurance" as const, for_whom: "Family", amount: 10000, frequency: "yearly" as const, renewal_date: "2026-04-01" }],
  allowance: { monthly_amount: 3000, protected: true },
  goals: [],
};

const dayPlan = computePlanSummary({ ...baseInput, view: "day" });
const monthPlan = computePlanSummary({ ...baseInput, view: "month" });
const yearPlan = computePlanSummary({ ...baseInput, view: "year" });

assert.equal(dayPlan.daysToPayday, 29, "Days from 2 Nov to 1 Dec should be 29");
assert.equal(dayPlan.balance, 86423.22, "Balance on 2 Nov should be ₹86,423.22");
assert.equal(dayPlan.heroAmount, 1466, `Expected Day safe-to-spend ₹1,466, got ₹${dayPlan.heroAmount}`);
assert.equal(dayPlan.status, "green", "Day status should be green");

assert.equal(monthPlan.heroAmount, 42508, `Expected Month left ₹42,508, got ₹${monthPlan.heroAmount}`);

assert.ok(
  Math.abs(yearPlan.heroAmount - 408478) <= 500,
  `Expected Year left ≈ ₹4.08 lakh, got ₹${yearPlan.heroAmount}`
);
assert.equal(yearPlan.perDayEquivalent, 1119, `Expected Year/day ≈ ₹1,119, got ₹${yearPlan.perDayEquivalent}`);

// Check forecast end-of-month balance (86423.22 - 40915.11 - 29 * 1040 = 15348.11)
assert.ok(
  Math.abs(dayPlan.forecastEndBalance - 15348.11) <= 1,
  `Expected forecast balance ₹15,348.11, got ₹${dayPlan.forecastEndBalance}`
);

console.log("✅ All Section 10 LedgerMum planner acceptance tests passed:", {
  day: dayPlan.heroAmount,
  month: monthPlan.heroAmount,
  year: yearPlan.heroAmount,
  yearPerDay: yearPlan.perDayEquivalent,
  forecastEndBalance: dayPlan.forecastEndBalance,
});
