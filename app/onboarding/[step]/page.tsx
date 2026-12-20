"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Loader2, Upload, Plus, Trash2 } from "lucide-react";
import { useT } from "@/lib/i18n";
import { CATEGORIES, type Language } from "@/lib/types";

const TOTAL_STEPS = 8;

interface ChildDraft {
  name: string;
  age: string;
  grade: string;
  extra_classes: { class_type: string; amount: string; frequency: "monthly" | "quarterly" | "yearly"; due_day: string }[];
}

interface IncomeDraft {
  label: string;
  amount: string;
  credit_day: string;
  is_variable: boolean;
}

interface BillDraft {
  id?: string;
  label: string;
  category: string;
  amount: string;
  frequency: "monthly" | "quarterly" | "yearly" | "custom";
  due_day: string;
  due_months: number[];
  is_estimate: boolean;
  source: "user" | "detected";
}

interface MedicalDraft {
  kind: "medicine" | "insurance" | "checkup" | "other";
  for_whom: string;
  amount: string;
  frequency: "monthly" | "quarterly" | "yearly" | "one_time";
  renewal_date: string;
}

interface GoalDraft {
  label: string;
  target_amount: string;
  saved_amount: string;
  target_date: string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function OnboardingStepPage() {
  const params = useParams<{ step: string }>();
  const router = useRouter();
  const { t, setLanguage: setGlobalLanguage } = useT();
  const step = Math.max(1, Math.min(TOTAL_STEPS, Number(params.step) || 1));

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // ALL FIELDS START EMPTY — no demo data is ever pre-filled for real users!
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [language, setLanguage] = useState<Language>("en");

  const [children, setChildren] = useState<ChildDraft[]>([]);
  const [incomes, setIncomes] = useState<IncomeDraft[]>([
    { label: "", amount: "", credit_day: "1", is_variable: false },
  ]);
  const [bills, setBills] = useState<BillDraft[]>([]);
  const [medicalItems, setMedicalItems] = useState<MedicalDraft[]>([]);
  const [allowance, setAllowance] = useState("");
  const [balance, setBalance] = useState("");
  const [goals, setGoals] = useState<GoalDraft[]>([]);

  // Hydrate existing user data so "Update setup" edits real saved values instead of wiping them
  useEffect(() => {
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.profile) {
          if (data.profile.name) setName(data.profile.name);
          if (data.profile.phone) setPhone(data.profile.phone);
          if (data.profile.city) setCity(data.profile.city);
          if (data.profile.language === "ta" || data.profile.language === "en") {
            setLanguage(data.profile.language);
          }
        }
      })
      .catch(() => {});

    fetch("/api/bills")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (data.bills?.length) {
          setBills(
            data.bills.map((b: Record<string, unknown>) => ({
              id: String(b.id),
              label: String(b.label ?? ""),
              category: String(b.category ?? "Other"),
              amount: String(b.amount ?? ""),
              frequency: (b.frequency as BillDraft["frequency"]) ?? "monthly",
              due_day: String(b.due_day ?? 1),
              due_months: Array.isArray(b.due_months) ? (b.due_months as number[]) : [],
              is_estimate: Boolean(b.is_estimate),
              source: (b.source as "user" | "detected") ?? "user",
            }))
          );
        }
        if (data.income?.length) {
          setIncomes(
            data.income.map((i: Record<string, unknown>) => ({
              label: String(i.label ?? ""),
              amount: String(i.amount ?? ""),
              credit_day: String(i.credit_day ?? 1),
              is_variable: Boolean(i.is_variable),
            }))
          );
        }
        if (data.medical?.length) {
          setMedicalItems(
            data.medical.map((m: Record<string, unknown>) => ({
              kind: (m.kind as MedicalDraft["kind"]) ?? "medicine",
              for_whom: String(m.for_whom ?? ""),
              amount: String(m.amount ?? ""),
              frequency: (m.frequency as MedicalDraft["frequency"]) ?? "monthly",
              renewal_date: String(m.renewal_date ?? ""),
            }))
          );
        }
        if (data.allowance?.monthly_amount !== undefined) {
          setAllowance(String(data.allowance.monthly_amount));
        }
      })
      .catch(() => {});
  }, []);

  async function handleStatementUpload(file: File) {
    setMsg(t("common.loading"));
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/onboarding/statement", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || t("common.errorGeneric"));
      return;
    }

    const detectedBills: BillDraft[] = (data.detectedBills ?? []).map(
      (b: Record<string, unknown>) => ({
        label: String(b.label ?? ""),
        category: String(b.category ?? "Other"),
        amount: String(b.amount ?? ""),
        frequency: (b.frequency as BillDraft["frequency"]) ?? "monthly",
        due_day: String(b.due_day ?? 1),
        due_months: Array.isArray(b.due_months) ? (b.due_months as number[]) : [],
        is_estimate: Boolean(b.is_estimate),
        source: "detected" as const,
      })
    );

    if (detectedBills.length > 0) {
      setBills((prev) => {
        const existingLabels = new Set(prev.map((x) => x.label.trim().toLowerCase()));
        const unique = detectedBills.filter((d) => !existingLabels.has(d.label.trim().toLowerCase()));
        return [...prev, ...unique];
      });
    }

    const detectedIncome: IncomeDraft[] = (data.detectedIncome ?? []).map(
      (i: Record<string, unknown>) => ({
        label: String(i.label ?? ""),
        amount: String(i.amount ?? ""),
        credit_day: String(i.credit_day ?? 1),
        is_variable: Boolean(i.is_variable),
      })
    );
    if (detectedIncome.length > 0) {
      setIncomes((prev) => {
        const nonEmpty = prev.filter((p) => p.label.trim() || p.amount.trim());
        const existingLabels = new Set(nonEmpty.map((x) => x.label.trim().toLowerCase()));
        const unique = detectedIncome.filter((d) => !existingLabels.has(d.label.trim().toLowerCase()));
        return [...nonEmpty, ...unique];
      });
    }

    setMsg(
      t("onboarding.csvFound", {
        bills: detectedBills.length,
        income: detectedIncome.length,
      })
    );
  }

  function toggleBillMonth(idx: number, monthNum: number) {
    setBills((prev) =>
      prev.map((b, i) => {
        if (i !== idx) return b;
        const has = b.due_months.includes(monthNum);
        const nextMonths = has
          ? b.due_months.filter((m) => m !== monthNum)
          : [...b.due_months, monthNum].sort((a, b2) => a - b2);
        return { ...b, due_months: nextMonths };
      })
    );
  }

  async function saveAndNext() {
    setSaving(true);
    setMsg(null);
    try {
      if (step === 1) {
        if (!name.trim()) {
          setMsg("Please enter your name.");
          return;
        }
        await fetch("/api/onboarding/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            phone: phone.trim() || undefined,
            city: city.trim() || undefined,
            language,
          }),
        });
      } else if (step === 2) {
        const validChildren = children
          .filter((c) => c.name.trim())
          .map((c) => ({
            name: c.name.trim(),
            age: c.age ? Number(c.age) : null,
            grade: c.grade.trim() || null,
            extra_classes: c.extra_classes
              .filter((ec) => ec.class_type.trim() && Number(ec.amount) > 0)
              .map((ec) => ({
                class_type: ec.class_type.trim(),
                amount: Number(ec.amount),
                frequency: ec.frequency,
                due_day: ec.due_day ? Number(ec.due_day) : null,
              })),
          }));
        await fetch("/api/onboarding/children", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ children: validChildren, dependants: [] }),
        });
      } else if (step === 3) {
        const validSources = incomes
          .filter((s) => s.label.trim() && Number(s.amount) > 0)
          .map((s) => ({
            label: s.label.trim(),
            amount: Number(s.amount),
            credit_day: Math.min(31, Math.max(1, Number(s.credit_day) || 1)),
            is_variable: s.is_variable,
          }));
        await fetch("/api/onboarding/income", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sources: validSources }),
        });
      } else if (step === 4) {
        const validBills = bills
          .filter((b) => b.label.trim() && Number(b.amount) > 0)
          .map((b) => ({
            id: b.id,
            label: b.label.trim(),
            category: b.category || "Other",
            amount: Number(b.amount),
            frequency: b.frequency,
            due_day: Math.min(31, Math.max(1, Number(b.due_day) || 1)),
            due_months: b.due_months.length > 0 ? b.due_months : null,
            is_estimate: b.is_estimate,
            source: b.source,
          }));
        // Non-destructive merge: keeps any bills added later!
        await fetch("/api/onboarding/bills", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bills: validBills, mode: "merge" }),
        });
      } else if (step === 5) {
        const validMedical = medicalItems
          .filter((m) => m.for_whom.trim() && Number(m.amount) > 0)
          .map((m) => ({
            kind: m.kind,
            for_whom: m.for_whom.trim(),
            amount: Number(m.amount),
            frequency: m.frequency,
            renewal_date: m.renewal_date || null,
          }));
        await fetch("/api/onboarding/medical", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: validMedical }),
        });
      } else if (step === 6) {
        await fetch("/api/onboarding/allowance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ monthly_amount: Math.max(0, Number(allowance) || 0), protected: true }),
        });
      } else if (step === 7) {
        const validGoals = goals
          .filter((g) => g.label.trim() && Number(g.target_amount) > 0)
          .map((g) => ({
            label: g.label.trim(),
            target_amount: Number(g.target_amount),
            saved_amount: Number(g.saved_amount) || 0,
            target_date: g.target_date || null,
          }));
        await fetch("/api/onboarding/balance-goals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            opening_balance: balance !== "" ? Number(balance) : undefined,
            goals: validGoals,
            completeOnboarding: false,
          }),
        });
      } else if (step === 8) {
        setGlobalLanguage(language);
        await fetch("/api/onboarding/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim() || "User",
            phone: phone.trim() || undefined,
            city: city.trim() || undefined,
            language,
          }),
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
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card"
            aria-label={t("common.back")}
          >
            <ArrowLeft className="h-4.5 w-4.5" />
          </button>
          <span className="text-xs font-semibold text-muted">
            {t("onboarding.stepOf", { step, total: TOTAL_STEPS })}
          </span>
        </div>

        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-brand transition-all"
            style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
          />
        </div>

        <h1 className="mt-6 text-2xl font-extrabold text-ink">{t(`onboarding.steps.${step}`)}</h1>

        <div className="mt-5 space-y-3.5">
          {step === 1 && (
            <>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="w-full rounded-2xl border border-line bg-card px-4 py-3 text-sm" />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (optional)" className="w-full rounded-2xl border border-line bg-card px-4 py-3 text-sm" />
              <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City (optional)" className="w-full rounded-2xl border border-line bg-card px-4 py-3 text-sm" />
            </>
          )}

          {step === 2 && (
            <>
              {children.map((child, idx) => (
                <div key={idx} className="space-y-2.5 rounded-2xl border border-line bg-card p-3.5">
                  <div className="flex gap-2">
                    <input
                      value={child.name}
                      onChange={(e) => setChildren((p) => p.map((c, i) => (i === idx ? { ...c, name: e.target.value } : c)))}
                      placeholder="Child's name"
                      className="flex-1 rounded-xl border border-line px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setChildren((p) => p.filter((_, i) => i !== idx))}
                      className="text-danger px-2"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={child.age}
                      onChange={(e) => setChildren((p) => p.map((c, i) => (i === idx ? { ...c, age: e.target.value } : c)))}
                      placeholder="Age"
                      className="rounded-xl border border-line px-3 py-2 text-xs"
                    />
                    <input
                      value={child.grade}
                      onChange={(e) => setChildren((p) => p.map((c, i) => (i === idx ? { ...c, grade: e.target.value } : c)))}
                      placeholder="Grade / Class"
                      className="rounded-xl border border-line px-3 py-2 text-xs"
                    />
                  </div>
                  {child.extra_classes.map((ec, eIdx) => (
                    <div key={eIdx} className="grid grid-cols-3 gap-1.5">
                      <input
                        value={ec.class_type}
                        onChange={(e) =>
                          setChildren((p) =>
                            p.map((c, i) =>
                              i === idx
                                ? { ...c, extra_classes: c.extra_classes.map((x, j) => (j === eIdx ? { ...x, class_type: e.target.value } : x)) }
                                : c
                            )
                          )
                        }
                        placeholder="Class"
                        className="rounded-lg border border-line px-2 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        value={ec.amount}
                        onChange={(e) =>
                          setChildren((p) =>
                            p.map((c, i) =>
                              i === idx
                                ? { ...c, extra_classes: c.extra_classes.map((x, j) => (j === eIdx ? { ...x, amount: e.target.value } : x)) }
                                : c
                            )
                          )
                        }
                        placeholder="₹"
                        className="rounded-lg border border-line px-2 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min={1}
                        max={31}
                        value={ec.due_day}
                        onChange={(e) =>
                          setChildren((p) =>
                            p.map((c, i) =>
                              i === idx
                                ? { ...c, extra_classes: c.extra_classes.map((x, j) => (j === eIdx ? { ...x, due_day: e.target.value } : x)) }
                                : c
                            )
                          )
                        }
                        placeholder="Due day"
                        className="rounded-lg border border-line px-2 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setChildren((p) =>
                        p.map((c, i) =>
                          i === idx
                            ? { ...c, extra_classes: [...c.extra_classes, { class_type: "", amount: "", frequency: "monthly", due_day: "1" }] }
                            : c
                        )
                      )
                    }
                    className="text-xs font-semibold text-brand"
                  >
                    + Add extra class
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setChildren((p) => [...p, { name: "", age: "", grade: "", extra_classes: [] }])}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line-strong bg-card py-3 text-xs font-semibold text-brand"
              >
                <Plus className="h-4 w-4" /> {t("onboarding.addChild")}
              </button>
            </>
          )}

          {step === 3 && (
            <>
              {incomes.map((src, idx) => (
                <div key={idx} className="space-y-2 rounded-2xl border border-line bg-card p-3.5">
                  <div className="flex gap-2">
                    <input
                      value={src.label}
                      onChange={(e) => setIncomes((p) => p.map((s, i) => (i === idx ? { ...s, label: e.target.value } : s)))}
                      placeholder="Income label (e.g. Salary, Freelance)"
                      className="flex-1 rounded-xl border border-line px-3 py-2 text-sm"
                    />
                    {incomes.length > 1 && (
                      <button type="button" onClick={() => setIncomes((p) => p.filter((_, i) => i !== idx))} className="text-danger px-2">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={src.amount}
                      onChange={(e) => setIncomes((p) => p.map((s, i) => (i === idx ? { ...s, amount: e.target.value } : s)))}
                      placeholder="Monthly amount (₹)"
                      className="rounded-xl border border-line px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={src.credit_day}
                      onChange={(e) => setIncomes((p) => p.map((s, i) => (i === idx ? { ...s, credit_day: e.target.value } : s)))}
                      placeholder="Credit day (1–31)"
                      className="rounded-xl border border-line px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setIncomes((p) => [...p, { label: "", amount: "", credit_day: "1", is_variable: false }])}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line-strong bg-card py-3 text-xs font-semibold text-brand"
              >
                <Plus className="h-4 w-4" /> {t("onboarding.addIncome")}
              </button>
            </>
          )}

          {step === 4 && (
            <>
              <p className="text-xs text-muted">{t("onboarding.billKeepExisting")}</p>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong bg-card py-3 text-xs font-semibold text-brand">
                <Upload className="h-4 w-4" />
                {t("onboarding.uploadCsv")}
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

              {bills.map((bill, idx) => (
                <div key={idx} className="space-y-2 rounded-2xl border border-line bg-card p-3.5">
                  <div className="flex gap-2">
                    <input
                      value={bill.label}
                      onChange={(e) => setBills((p) => p.map((b, i) => (i === idx ? { ...b, label: e.target.value } : b)))}
                      placeholder="Bill name"
                      className="flex-1 rounded-xl border border-line px-3 py-2 text-sm"
                    />
                    <button type="button" onClick={() => setBills((p) => p.filter((_, i) => i !== idx))} className="text-danger px-2">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={bill.amount}
                      onChange={(e) => setBills((p) => p.map((b, i) => (i === idx ? { ...b, amount: e.target.value } : b)))}
                      placeholder="Amount (₹)"
                      className="rounded-xl border border-line px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={bill.due_day}
                      onChange={(e) => setBills((p) => p.map((b, i) => (i === idx ? { ...b, due_day: e.target.value } : b)))}
                      placeholder="Due day (1–31)"
                      className="rounded-xl border border-line px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={bill.category}
                      onChange={(e) => setBills((p) => p.map((b, i) => (i === idx ? { ...b, category: e.target.value } : b)))}
                      className="rounded-xl border border-line px-2 py-2 text-xs"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <select
                      value={bill.frequency}
                      onChange={(e) =>
                        setBills((p) =>
                          p.map((b, i) => (i === idx ? { ...b, frequency: e.target.value as BillDraft["frequency"] } : b))
                        )
                      }
                      className="rounded-xl border border-line px-2 py-2 text-xs"
                    >
                      <option value="monthly">monthly</option>
                      <option value="quarterly">quarterly</option>
                      <option value="yearly">yearly</option>
                      <option value="custom">custom months</option>
                    </select>
                  </div>
                  {bill.frequency === "custom" && (
                    <div className="flex flex-wrap gap-1">
                      {MONTHS.map((mLabel, mIdx) => {
                        const mNum = mIdx + 1;
                        const selected = bill.due_months.includes(mNum);
                        return (
                          <button
                            key={mLabel}
                            type="button"
                            onClick={() => toggleBillMonth(idx, mNum)}
                            className={`rounded-lg px-2 py-1 text-[10px] font-semibold ${
                              selected ? "bg-brand text-white" : "bg-surface text-muted"
                            }`}
                          >
                            {mLabel}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <label className="flex items-center gap-1.5 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={bill.is_estimate}
                      onChange={(e) => setBills((p) => p.map((b, i) => (i === idx ? { ...b, is_estimate: e.target.checked } : b)))}
                    />
                    {t("plan.billEstimate")}
                  </label>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setBills((p) => [
                    ...p,
                    { label: "", category: "Rent", amount: "", frequency: "monthly", due_day: "1", due_months: [], is_estimate: false, source: "user" },
                  ])
                }
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line-strong bg-card py-3 text-xs font-semibold text-brand"
              >
                <Plus className="h-4 w-4" /> {t("onboarding.addBill")}
              </button>
            </>
          )}

          {step === 5 && (
            <>
              <p className="text-xs text-muted">{t("plan.privacyDesc")}</p>
              {medicalItems.map((m, idx) => (
                <div key={idx} className="space-y-2 rounded-2xl border border-line bg-card p-3.5">
                  <div className="flex gap-2">
                    <input
                      value={m.for_whom}
                      onChange={(e) => setMedicalItems((p) => p.map((x, i) => (i === idx ? { ...x, for_whom: e.target.value } : x)))}
                      placeholder="For whom (e.g. Family, Parent)"
                      className="flex-1 rounded-xl border border-line px-3 py-2 text-sm"
                    />
                    <button type="button" onClick={() => setMedicalItems((p) => p.filter((_, i) => i !== idx))} className="text-danger px-2">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={m.kind}
                      onChange={(e) =>
                        setMedicalItems((p) =>
                          p.map((x, i) => (i === idx ? { ...x, kind: e.target.value as MedicalDraft["kind"] } : x))
                        )
                      }
                      className="rounded-xl border border-line px-2 py-2 text-xs"
                    >
                      <option value="medicine">medicine</option>
                      <option value="insurance">insurance</option>
                      <option value="checkup">checkup</option>
                      <option value="other">other</option>
                    </select>
                    <input
                      type="number"
                      value={m.amount}
                      onChange={(e) => setMedicalItems((p) => p.map((x, i) => (i === idx ? { ...x, amount: e.target.value } : x)))}
                      placeholder="₹"
                      className="rounded-xl border border-line px-2 py-2 text-xs"
                    />
                    <select
                      value={m.frequency}
                      onChange={(e) =>
                        setMedicalItems((p) =>
                          p.map((x, i) => (i === idx ? { ...x, frequency: e.target.value as MedicalDraft["frequency"] } : x))
                        )
                      }
                      className="rounded-xl border border-line px-2 py-2 text-xs"
                    >
                      <option value="monthly">monthly</option>
                      <option value="quarterly">quarterly</option>
                      <option value="yearly">yearly</option>
                      <option value="one_time">one_time</option>
                    </select>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setMedicalItems((p) => [...p, { kind: "insurance", for_whom: "", amount: "", frequency: "yearly", renewal_date: "" }])
                }
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line-strong bg-card py-3 text-xs font-semibold text-brand"
              >
                <Plus className="h-4 w-4" /> {t("onboarding.addMedical")}
              </button>
            </>
          )}

          {step === 6 && (
            <>
              <p className="text-xs text-muted">{t("plan.allowanceDesc")}</p>
              <input
                type="number"
                value={allowance}
                onChange={(e) => setAllowance(e.target.value)}
                placeholder="Monthly allowance (₹)"
                className="w-full rounded-2xl border border-line bg-card px-4 py-3 text-sm"
              />
            </>
          )}

          {step === 7 && (
            <>
              <input
                type="number"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                placeholder="Current bank balance (₹)"
                className="w-full rounded-2xl border border-line bg-card px-4 py-3 text-sm"
              />
              {goals.map((g, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_100px_auto] gap-2 rounded-2xl border border-line bg-card p-3">
                  <input
                    value={g.label}
                    onChange={(e) => setGoals((p) => p.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))}
                    placeholder="Goal name"
                    className="rounded-xl border border-line px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    value={g.target_amount}
                    onChange={(e) => setGoals((p) => p.map((x, i) => (i === idx ? { ...x, target_amount: e.target.value } : x)))}
                    placeholder="Target ₹"
                    className="rounded-xl border border-line px-2 py-2 text-xs"
                  />
                  <button type="button" onClick={() => setGoals((p) => p.filter((_, i) => i !== idx))} className="text-danger px-1">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setGoals((p) => [...p, { label: "", target_amount: "", saved_amount: "0", target_date: "" }])}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line-strong bg-card py-3 text-xs font-semibold text-brand"
              >
                <Plus className="h-4 w-4" /> {t("onboarding.addGoal")}
              </button>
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
                      ? "border-brand bg-ok-bg text-brand"
                      : "border-line bg-card text-muted"
                  }`}
                >
                  {lang === "en" ? "English" : "தமிழ்"}
                </button>
              ))}
            </div>
          )}

          {msg && <p className="rounded-xl bg-ok-bg px-3 py-2 text-xs text-ok">{msg}</p>}
        </div>
      </div>

      <button
        type="button"
        onClick={saveAndNext}
        disabled={saving}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-3.5 text-sm font-bold text-white"
      >
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        {step === TOTAL_STEPS ? t("onboarding.finish") : t("onboarding.next")}
        {!saving && step < TOTAL_STEPS && <ArrowRight className="h-4 w-4" />}
      </button>
    </div>
  );
}
