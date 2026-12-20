import { NextResponse } from "next/server";
import { requireAuthedUser } from "@/lib/plan-loader";

/**
 * Loads Persona A2 (Anitha, Chennai) synthetic demo data directly into the
 * authenticated user's Supabase tables via RLS — matches Section 10 numbers!
 */
export async function POST() {
  const { supabase, user } = await requireAuthedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Reset user's previous demo/onboarding rows
  await Promise.all([
    supabase.from("extra_classes").delete().eq("user_id", user.id),
    supabase.from("dependants").delete().eq("user_id", user.id),
    supabase.from("income_sources").delete().eq("user_id", user.id),
    supabase.from("recurring_bills").delete().eq("user_id", user.id),
    supabase.from("medical_items").delete().eq("user_id", user.id),
    supabase.from("transactions").delete().eq("user_id", user.id),
    supabase.from("goals").delete().eq("user_id", user.id),
    supabase.from("suggestions").delete().eq("user_id", user.id),
    supabase.from("accounts").delete().eq("user_id", user.id),
    supabase.from("children").delete().eq("user_id", user.id),
  ]);

  await supabase.from("profiles").upsert({
    id: user.id,
    name: "Anitha",
    city: "Chennai",
    language: "en",
    is_demo: true,
    demo_as_of: "2025-11-02",
    onboarded: true,
  });

  const { data: children } = await supabase
    .from("children")
    .insert([
      { user_id: user.id, name: "Kaviya", age: 11, grade: "Class 6" },
      { user_id: user.id, name: "Aarav", age: 7, grade: "Class 2" },
    ])
    .select();

  if (children && children[0]) {
    await supabase.from("extra_classes").insert([
      {
        user_id: user.id,
        child_id: children[0].id,
        class_type: "Maths Tuition",
        amount: 2000,
        frequency: "monthly",
        due_day: 6,
      },
      {
        user_id: user.id,
        child_id: children[1]?.id ?? children[0].id,
        class_type: "Bharatanatyam / Sports",
        amount: 1600,
        frequency: "monthly",
        due_day: 6,
      },
    ]);
  }

  await supabase.from("dependants").insert([{ user_id: user.id, label: "Amma (mother)" }]);

  await supabase.from("income_sources").insert([
    { user_id: user.id, label: "Monthly Salary", amount: 58000, credit_day: 1, is_variable: false },
  ]);

  await supabase.from("recurring_bills").insert([
    { user_id: user.id, label: "House Rent", category: "Rent", amount: 14000, is_estimate: false, frequency: "monthly", due_day: 3, due_months: null, source: "detected" },
    { user_id: user.id, label: "Bajaj Finserv EMI", category: "EMI", amount: 4200, is_estimate: false, frequency: "monthly", due_day: 5, due_months: null, source: "detected" },
    { user_id: user.id, label: "Tuition Centre", category: "Education", amount: 3600, is_estimate: false, frequency: "monthly", due_day: 6, due_months: null, source: "detected" },
    { user_id: user.id, label: "Groww SIP", category: "Investments", amount: 1000, is_estimate: false, frequency: "monthly", due_day: 7, due_months: null, source: "detected" },
    { user_id: user.id, label: "School Fees", category: "Education", amount: 18115.11, is_estimate: true, frequency: "custom", due_day: 8, due_months: [3, 6, 11], source: "detected" },
  ]);

  await supabase.from("medical_items").insert([
    { user_id: user.id, kind: "insurance", for_whom: "Family buffer", amount: 10000, frequency: "yearly", renewal_date: "2026-04-01" },
  ]);

  await supabase.from("allowances").upsert({
    user_id: user.id,
    monthly_amount: 3000,
    protected: true,
  });

  const { data: account } = await supabase
    .from("accounts")
    .insert({ user_id: user.id, label: "HDFC Salary Account", opening_balance: 86423.22 })
    .select()
    .single();

  // Synthetic historical + Nov 2025 timeline so Day/Month/Year, Suggestions, and Demo Advance all come alive!
  const txns = [
    // Aug / Sep / Oct summary rows for typical daily spend (~₹1,040/day)
    { ext: "A2-AUG-GROC", at: "2025-08-18T11:30:00+05:30", amt: 15800, dir: "debit", mode: "UPI", merchant: "Sri Murugan Stores", cat: "Groceries", bal: 31200 },
    { ext: "A2-AUG-MISC", at: "2025-08-25T17:10:00+05:30", amt: 15400, dir: "debit", mode: "UPI", merchant: "Local Shops & Auto", cat: "Transport", bal: 15800 },
    { ext: "A2-SEP-GROC", at: "2025-09-14T10:15:00+05:30", amt: 16200, dir: "debit", mode: "UPI", merchant: "Sri Murugan Stores", cat: "Groceries", bal: 29400 },
    { ext: "A2-SEP-MISC", at: "2025-09-24T19:00:00+05:30", amt: 15000, dir: "debit", mode: "UPI", merchant: "Veg Vendor & Metro", cat: "Vegetables & Dairy", bal: 14400 },
    { ext: "A2-OCT-GROC", at: "2025-10-15T12:00:00+05:30", amt: 18400, dir: "debit", mode: "UPI", merchant: "Sri Murugan Stores", cat: "Groceries", bal: 34200 },
    { ext: "A2-OCT-BLK", at: "2025-10-20T20:15:00+05:30", amt: 2450, dir: "debit", mode: "UPI", merchant: "Blinkit", cat: "Quick Commerce", bal: 31750 },
    { ext: "A2-OCT-UBER", at: "2025-10-24T09:10:00+05:30", amt: 1450, dir: "debit", mode: "UPI", merchant: "Uber", cat: "Transport", bal: 30300 },
    { ext: "A2-OCT-MED", at: "2025-10-27T18:30:00+05:30", amt: 890, dir: "debit", mode: "Card", merchant: "Apollo Pharmacy", cat: "Medical", bal: 29410 },
    { ext: "A2-OCT-ATM", at: "2025-10-29T16:40:00+05:30", amt: 1000, dir: "debit", mode: "Cash", merchant: "ATM Withdrawal", cat: "Cash Withdrawal", bal: 28943.22 },
    // Nov 1–2 (visible at demo_as_of = 2025-11-02 -> exact balance ₹86,423.22)
    { ext: "A2-NOV01-SAL", at: "2025-11-01T09:00:00+05:30", amt: 58000, dir: "credit", mode: "NetBanking", merchant: "Salary Credit", cat: "Salary", bal: 86943.22 },
    { ext: "A2-NOV02-AAV", at: "2025-11-02T07:30:00+05:30", amt: 180, dir: "debit", mode: "UPI", merchant: "Aavin Milk", cat: "Vegetables & Dairy", bal: 86763.22 },
    { ext: "A2-NOV02-VEG", at: "2025-11-02T18:00:00+05:30", amt: 340, dir: "debit", mode: "UPI", merchant: "Veg Vendor", cat: "Vegetables & Dairy", bal: 86423.22 },
    // Future rows (hidden until demo_as_of advances past 2025-11-02!)
    { ext: "A2-NOV03-RENT", at: "2025-11-03T10:00:00+05:30", amt: 14000, dir: "debit", mode: "NetBanking", merchant: "House Rent", cat: "Rent", bal: 72423.22 },
    { ext: "A2-NOV04-BLK", at: "2025-11-04T19:20:00+05:30", amt: 640, dir: "debit", mode: "UPI", merchant: "Blinkit", cat: "Quick Commerce", bal: 71783.22 },
    { ext: "A2-NOV05-EMI", at: "2025-11-05T08:30:00+05:30", amt: 4200, dir: "debit", mode: "AutoDebit", merchant: "Bajaj Finserv EMI", cat: "EMI", bal: 67583.22 },
    { ext: "A2-NOV06-TUI", at: "2025-11-06T17:00:00+05:30", amt: 3600, dir: "debit", mode: "UPI", merchant: "Tuition Centre", cat: "Education", bal: 63983.22 },
    { ext: "A2-NOV07-SIP", at: "2025-11-07T07:00:00+05:30", amt: 1000, dir: "debit", mode: "AutoDebit", merchant: "Groww SIP", cat: "Investments", bal: 62983.22 },
    { ext: "A2-NOV08-SCH", at: "2025-11-08T11:00:00+05:30", amt: 22796.15, dir: "debit", mode: "NetBanking", merchant: "School Fees", cat: "Education", bal: 40187.07 },
    { ext: "A2-NOV12-GROC", at: "2025-11-12T18:10:00+05:30", amt: 3420, dir: "debit", mode: "UPI", merchant: "Sri Murugan Stores", cat: "Groceries", bal: 36767.07 },
    { ext: "A2-NOV16-MTR", at: "2025-11-16T08:40:00+05:30", amt: 850, dir: "debit", mode: "UPI", merchant: "Chennai Metro", cat: "Transport", bal: 35917.07 },
    { ext: "A2-NOV20-APO", at: "2025-11-20T19:00:00+05:30", amt: 1210, dir: "debit", mode: "Card", merchant: "Apollo Pharmacy", cat: "Medical", bal: 34707.07 },
    { ext: "A2-NOV24-SELF", at: "2025-11-24T16:00:00+05:30", amt: 1400, dir: "debit", mode: "UPI", merchant: "Self-Care Treat", cat: "Personal & Self-Care", bal: 33307.07 },
    { ext: "A2-NOV29-END", at: "2025-11-29T20:00:00+05:30", amt: 22000, dir: "debit", mode: "UPI", merchant: "Everyday Household Spend", cat: "Groceries", bal: 11307.07 },
  ];

  await supabase.from("transactions").insert(
    txns.map((t) => ({
      user_id: user.id,
      account_id: account?.id ?? null,
      external_id: t.ext,
      occurred_at: t.at,
      amount: t.amt,
      direction: t.dir,
      mode: t.mode,
      merchant: t.merchant,
      category: t.cat,
      narration: t.merchant,
      balance_after: t.bal,
      source: "import",
    }))
  );

  await supabase.from("goals").insert([
    {
      user_id: user.id,
      label: "Emergency Cushion",
      target_amount: 100000,
      saved_amount: 32000,
      target_date: null,
    },
  ]);

  await supabase.from("suggestions").insert({
    user_id: user.id,
    kind: "swap",
    text: "You spent ₹2,450 on Blinkit recently. Moving weekly staples to Aavin and Sri Murugan Stores could save about ₹600 a month.",
    est_saving: 600,
    status: "new",
    created_for: "2025-11-02",
  });

  return NextResponse.json({ ok: true, demoAsOf: "2025-11-02" });
}
