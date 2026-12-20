"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Loader2, Upload } from "lucide-react";

const TOTAL_STEPS = 8;

const STEP_TITLES = [
  "Your profile",
  "Kids & extra classes",
  "Monthly income",
  "Fixed bills & statement scan",
  "Medical buffer",
  "Your own allowance",
  "Balance & goals",
  "Preferences",
];

export default function OnboardingStepPage() {
  const params = useParams<{ step: string }>();
  const router = useRouter();
  const step = Math.max(1, Math.min(TOTAL_STEPS, Number(params.step) || 1));

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // Step 1
  const [name, setName] = useState("Anitha");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Chennai");
  const [language, setLanguage] = useState<"en" | "ta">("en");

  // Step 2
  const [childName, setChildName] = useState("Kaviya");
  const [classType, setClassType] = useState("Tuition");
  const [classAmt, setClassAmt] = useState("3600");

  // Step 3
  const [salary, setSalary] = useState("58000");
  const [creditDay, setCreditDay] = useState("1");

  // Step 4
  const [rent, setRent] = useState("14000");
  const [emi, setEmi] = useState("4200");
  const [schoolFee, setSchoolFee] = useState("18115");

  // Step 5
  const [medicalAmt, setMedicalAmt] = useState("10000");
  const [medicalFor, setMedicalFor] = useState("Family buffer");

  // Step 6
  const [allowance, setAllowance] = useState("3000");

  // Step 7
  const [balance, setBalance] = useState("86423.22");
  const [goalLabel, setGoalLabel] = useState("Emergency fund");
  const [goalTarget, setGoalTarget] = useState("100000");

  async function handleStatementUpload(file: File) {
    setMsg("Scanning statement CSV for recurring bills...");
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/onboarding/statement", { method: "POST", body: form });
    const data = await res.json();
    if (res.ok) {
      setMsg(
        `Found ${data.rowCount} rows, ${data.detectedBills?.length ?? 0} recurring bill(s), and ${data.detectedIncome?.length ?? 0} income source(s).`
      );
    } else {
      setMsg(data.error || "Could not scan CSV.");
    }
  }

  async function saveAndNext() {
    setSaving(true);
    setMsg(null);
    try {
      if (step === 1) {
        await fetch("/api/onboarding/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, phone, city, language }),
        });
      } else if (step === 2) {
        await fetch("/api/onboarding/children", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            children: childName.trim()
              ? [
                  {
                    name: childName.trim(),
                    extra_classes:
                      Number(classAmt) > 0
                        ? [{ class_type: classType, amount: Number(classAmt), frequency: "monthly", due_day: 6 }]
                        : [],
                  },
                ]
              : [],
            dependants: [],
          }),
        });
      } else if (step === 3) {
        await fetch("/api/onboarding/income", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sources: [
              { label: "Monthly Salary", amount: Number(salary) || 0, credit_day: Number(creditDay) || 1, is_variable: false },
            ],
          }),
        });
      } else if (step === 4) {
        await fetch("/api/onboarding/bills", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bills: [
              { label: "House Rent", category: "Rent", amount: Number(rent) || 0, frequency: "monthly", due_day: 3, is_estimate: false, source: "user" },
              { label: "EMI", category: "EMI", amount: Number(emi) || 0, frequency: "monthly", due_day: 5, is_estimate: false, source: "user" },
              { label: "School Fees", category: "Education", amount: Number(schoolFee) || 0, frequency: "custom", due_day: 8, due_months: [3, 6, 11], is_estimate: true, source: "user" },
            ],
          }),
        });
      } else if (step === 5) {
        await fetch("/api/onboarding/medical", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: [{ kind: "insurance", for_whom: medicalFor, amount: Number(medicalAmt) || 0, frequency: "yearly" }],
          }),
        });
      } else if (step === 6) {
        await fetch("/api/onboarding/allowance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ monthly_amount: Number(allowance) || 0, protected: true }),
        });
      } else if (step === 7) {
        await fetch("/api/onboarding/balance-goals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            opening_balance: Number(balance) || 0,
            goals: goalLabel.trim()
              ? [{ label: goalLabel.trim(), target_amount: Number(goalTarget) || 50000, saved_amount: 0 }]
              : [],
            completeOnboarding: false,
          }),
        });
      } else if (step === 8) {
        await fetch("/api/onboarding/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, phone, city, language }),
        });
        await fetch("/api/onboarding/balance-goals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ goals: [], completeOnboarding: true }),
        });
        router.push("/");
        router.refresh();
        return;
      }

      router.push(`/onboarding/${step + 1}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col justify-between px-5 py-6">
      <div>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => (step > 1 ? router.push(`/onboarding/${step - 1}`) : router.push("/"))}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#eae4da] bg-white"
          >
            <ArrowLeft className="h-4.5 w-4.5" />
          </button>
          <span className="text-xs font-semibold text-[#5d6963]">
            Step {step} of {TOTAL_STEPS}
          </span>
        </div>

        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#eae4da]">
          <div
            className="h-full rounded-full bg-[#1b5e4a] transition-all"
            style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
          />
        </div>

        <h1 className="mt-6 text-2xl font-extrabold text-[#17211c]">{STEP_TITLES[step - 1]}</h1>

        <div className="mt-5 space-y-3.5">
          {step === 1 && (
            <>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (optional, not verified)" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
              <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
            </>
          )}

          {step === 2 && (
            <>
              <input value={childName} onChange={(e) => setChildName(e.target.value)} placeholder="Child's name" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
              <input value={classType} onChange={(e) => setClassType(e.target.value)} placeholder="Extra class (Tuition, Music, Sports)" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
              <input type="number" value={classAmt} onChange={(e) => setClassAmt(e.target.value)} placeholder="Monthly amount (₹)" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
            </>
          )}

          {step === 3 && (
            <>
              <input type="number" value={salary} onChange={(e) => setSalary(e.target.value)} placeholder="Monthly salary (₹)" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
              <input type="number" min={1} max={31} value={creditDay} onChange={(e) => setCreditDay(e.target.value)} placeholder="Payday (day of month)" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
            </>
          )}

          {step === 4 && (
            <>
              <input type="number" value={rent} onChange={(e) => setRent(e.target.value)} placeholder="House rent (₹)" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
              <input type="number" value={emi} onChange={(e) => setEmi(e.target.value)} placeholder="EMI (₹)" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
              <input type="number" value={schoolFee} onChange={(e) => setSchoolFee(e.target.value)} placeholder="Estimated school fee (₹)" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[#c9c0b1] bg-white py-3 text-xs font-semibold text-[#1b5e4a]">
                <Upload className="h-4 w-4" />
                Upload statement CSV to auto-detect bills
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleStatementUpload(f);
                  }}
                />
              </label>
            </>
          )}

          {step === 5 && (
            <>
              <p className="text-xs text-[#5d6963]">Plain label only — diagnoses are never asked for or stored.</p>
              <input value={medicalFor} onChange={(e) => setMedicalFor(e.target.value)} placeholder="For whom (e.g. Amma, Family)" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
              <input type="number" value={medicalAmt} onChange={(e) => setMedicalAmt(e.target.value)} placeholder="Yearly medical buffer (₹)" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
            </>
          )}

          {step === 6 && (
            <>
              <p className="text-xs text-[#5d6963]">Your protected monthly money — set aside first so your needs never get squeezed out.</p>
              <input type="number" value={allowance} onChange={(e) => setAllowance(e.target.value)} placeholder="Monthly allowance (₹)" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
            </>
          )}

          {step === 7 && (
            <>
              <input type="number" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="Current bank balance (₹)" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
              <input value={goalLabel} onChange={(e) => setGoalLabel(e.target.value)} placeholder="Main goal" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
              <input type="number" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} placeholder="Goal target (₹)" className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm" />
            </>
          )}

          {step === 8 && (
            <div className="flex gap-2">
              {(["en", "ta"] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`flex-1 rounded-2xl border py-4 text-sm font-bold ${
                    language === lang
                      ? "border-[#1b5e4a] bg-[#ecf8f3] text-[#1b5e4a]"
                      : "border-[#eae4da] bg-white text-[#5d6963]"
                  }`}
                >
                  {lang === "en" ? "English" : "தமிழ்"}
                </button>
              ))}
            </div>
          )}

          {msg && <p className="rounded-xl bg-[#ecf8f3] px-3 py-2 text-xs text-[#0d7a56]">{msg}</p>}
        </div>
      </div>

      <button
        type="button"
        onClick={saveAndNext}
        disabled={saving}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1b5e4a] py-3.5 text-sm font-bold text-white"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {step === TOTAL_STEPS ? "Finish & view Home" : "Save & continue"}
        {!saving && step < TOTAL_STEPS && <ArrowRight className="h-4 w-4" />}
      </button>
    </div>
  );
}
