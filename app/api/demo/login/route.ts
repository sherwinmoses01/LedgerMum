import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEMO_CONFIG } from "@/lib/config";

export async function POST() {
  const email = DEMO_CONFIG.defaultEmail;
  const password = process.env.DEMO_PASSWORD;
  if (!password) {
    return NextResponse.json(
      { error: "DEMO_PASSWORD is not configured on the server." },
      { status: 500 }
    );
  }
  const admin = createAdminClient();
  const supabase = await createClient();

  let userId: string | null = null;

  // Ensure the isolated A2 demo auth user exists if service-role key is available
  if (admin) {
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Anitha" },
    });

    if (created?.user) {
      userId = created.user.id;
    } else if (createErr) {
      const { data: list } = await admin.auth.admin.listUsers();
      const existing = list?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());
      if (existing) {
        userId = existing.id;
        await admin.auth.admin.updateUserById(existing.id, { password, email_confirm: true });
      }
    }
  }

  let { data: signIn, error: signInErr } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  // Fallback without SUPABASE_SERVICE_ROLE_KEY: self-create demo account via standard signUp
  if ((signInErr || !signIn.user) && !admin) {
    const { data: signUp, error: signUpErr } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: "Anitha" } },
    });
    if (!signUpErr && signUp.user && signUp.session) {
      signIn = { user: signUp.user, session: signUp.session };
      signInErr = null;
    } else if (signUpErr) {
      return NextResponse.json(
        { error: signUpErr.message || "Could not create demo account." },
        { status: 500 }
      );
    }
  }

  if (signInErr || !signIn.user) {
    return NextResponse.json(
      {
        error:
          signInErr?.message ||
          "Demo account created, please disable email confirmation in Supabase Auth or set SUPABASE_SERVICE_ROLE_KEY.",
      },
      { status: 500 }
    );
  }

  userId = signIn.user.id;

  // If demo profile isn't seeded yet, seed the A2 dataset automatically via the new session
  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarded, is_demo")
    .eq("id", userId)
    .maybeSingle();

  const { count: txnCount } = await supabase
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);

  if (!profile?.is_demo || !profile?.onboarded || (txnCount ?? 0) === 0) {
    await supabase.from("profiles").upsert({
      id: userId,
      name: "Anitha",
      city: "Chennai",
      language: "en",
      is_demo: true,
      demo_as_of: DEMO_CONFIG.minDate,
      onboarded: true,
    });

    // Trigger seeding logic using admin/session inserts cleanly
    await Promise.all([
      supabase.from("extra_classes").delete().eq("user_id", userId),
      supabase.from("dependants").delete().eq("user_id", userId),
      supabase.from("income_sources").delete().eq("user_id", userId),
      supabase.from("recurring_bills").delete().eq("user_id", userId),
      supabase.from("medical_items").delete().eq("user_id", userId),
      supabase.from("transactions").delete().eq("user_id", userId),
      supabase.from("goals").delete().eq("user_id", userId),
      supabase.from("suggestions").delete().eq("user_id", userId),
      supabase.from("accounts").delete().eq("user_id", userId),
      supabase.from("children").delete().eq("user_id", userId),
    ]);

    const { data: children } = await supabase
      .from("children")
      .insert([
        { user_id: userId, name: "Kaviya", age: 11, grade: "Class 6" },
        { user_id: userId, name: "Aarav", age: 7, grade: "Class 2" },
      ])
      .select();

    if (children?.[0]) {
      await supabase.from("extra_classes").insert([
        {
          user_id: userId,
          child_id: children[0].id,
          class_type: "Maths Tuition",
          amount: 2000,
          frequency: "monthly",
          due_day: 6,
        },
        {
          user_id: userId,
          child_id: children[1]?.id ?? children[0].id,
          class_type: "Bharatanatyam / Sports",
          amount: 1600,
          frequency: "monthly",
          due_day: 6,
        },
      ]);
    }

    await supabase.from("dependants").insert([{ user_id: userId, label: "Amma (mother)" }]);
    await supabase.from("income_sources").insert([
      { user_id: userId, label: "Monthly Salary", amount: 58000, credit_day: 1, is_variable: false },
    ]);
    await supabase.from("recurring_bills").insert([
      { user_id: userId, label: "House Rent", category: "Rent", amount: 14000, is_estimate: false, frequency: "monthly", due_day: 3, due_months: null, source: "detected" },
      { user_id: userId, label: "Bajaj Finserv EMI", category: "EMI", amount: 4200, is_estimate: false, frequency: "monthly", due_day: 5, due_months: null, source: "detected" },
      { user_id: userId, label: "Tuition Centre", category: "Education", amount: 3600, is_estimate: false, frequency: "monthly", due_day: 6, due_months: null, source: "detected" },
      { user_id: userId, label: "Groww SIP", category: "Investments", amount: 1000, is_estimate: false, frequency: "monthly", due_day: 7, due_months: null, source: "detected" },
      { user_id: userId, label: "School Fees", category: "Education", amount: 18115.11, is_estimate: true, frequency: "custom", due_day: 8, due_months: [3, 6, 11], source: "detected" },
    ]);
    await supabase.from("medical_items").insert([
      { user_id: userId, kind: "insurance", for_whom: "Family buffer", amount: 10000, frequency: "yearly", renewal_date: "2026-04-01" },
    ]);
    await supabase.from("allowances").upsert({
      user_id: userId,
      monthly_amount: 3000,
      protected: true,
    });
    const { data: account } = await supabase
      .from("accounts")
      .insert({ user_id: userId, label: "Primary Salary Account", opening_balance: 86423.22 })
      .select()
      .single();

    const txns = [
      { ext: "A2-AUG-GROC", at: "2025-08-18T11:30:00+05:30", amt: 15800, dir: "debit", mode: "UPI", merchant: "Sri Murugan Stores", cat: "Groceries", bal: 31200 },
      { ext: "A2-AUG-MISC", at: "2025-08-25T17:10:00+05:30", amt: 15400, dir: "debit", mode: "UPI", merchant: "Local Shops & Auto", cat: "Transport", bal: 15800 },
      { ext: "A2-SEP-GROC", at: "2025-09-14T10:15:00+05:30", amt: 16200, dir: "debit", mode: "UPI", merchant: "Sri Murugan Stores", cat: "Groceries", bal: 29400 },
      { ext: "A2-SEP-MISC", at: "2025-09-24T19:00:00+05:30", amt: 15000, dir: "debit", mode: "UPI", merchant: "Veg Vendor & Metro", cat: "Vegetables & Dairy", bal: 14400 },
      { ext: "A2-OCT-GROC", at: "2025-10-15T12:00:00+05:30", amt: 18400, dir: "debit", mode: "UPI", merchant: "Sri Murugan Stores", cat: "Groceries", bal: 34200 },
      { ext: "A2-OCT-BLK", at: "2025-10-20T20:15:00+05:30", amt: 2450, dir: "debit", mode: "UPI", merchant: "Blinkit", cat: "Quick Commerce", bal: 31750 },
      { ext: "A2-OCT-UBER", at: "2025-10-24T09:10:00+05:30", amt: 1450, dir: "debit", mode: "UPI", merchant: "Uber", cat: "Transport", bal: 30300 },
      { ext: "A2-OCT-MED", at: "2025-10-27T18:30:00+05:30", amt: 890, dir: "debit", mode: "Card", merchant: "Apollo Pharmacy", cat: "Medical", bal: 29410 },
      { ext: "A2-OCT-ATM", at: "2025-10-29T16:40:00+05:30", amt: 1000, dir: "debit", mode: "Cash", merchant: "ATM Withdrawal", cat: "Cash Withdrawal", bal: 28943.22 },
      { ext: "A2-NOV01-SAL", at: "2025-11-01T09:00:00+05:30", amt: 58000, dir: "credit", mode: "NetBanking", merchant: "Salary Credit", cat: "Salary", bal: 86943.22 },
      { ext: "A2-NOV02-AAV", at: "2025-11-02T07:30:00+05:30", amt: 180, dir: "debit", mode: "UPI", merchant: "Aavin Milk", cat: "Vegetables & Dairy", bal: 86763.22 },
      { ext: "A2-NOV02-VEG", at: "2025-11-02T18:00:00+05:30", amt: 340, dir: "debit", mode: "UPI", merchant: "Veg Vendor", cat: "Vegetables & Dairy", bal: 86423.22 },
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
        user_id: userId,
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
        user_id: userId,
        label: "Emergency Cushion",
        target_amount: 100000,
        saved_amount: 32000,
        target_date: null,
      },
    ]);
  }

  return NextResponse.json({ ok: true, userId });
}
