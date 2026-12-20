"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, Loader2, ShieldCheck, HeartPulse, Baby, Plus, Trash2, Check } from "lucide-react";
import { BillCard } from "@/components/BillCard";
import { PlanChart } from "@/components/PlanChart";
import { BottomSheet } from "@/components/BottomSheet";
import { ThumbDock } from "@/components/ThumbDock";
import { MenuDrawer } from "@/components/MenuDrawer";
import { formatINR, type PlanSummary, type RecurringBill, type Transaction } from "@/lib/types";
import { useT } from "@/lib/i18n";
import { useHand } from "@/lib/handedness";
import { useToast } from "@/lib/toast";

const BILL_FREQS = ["monthly", "quarterly", "yearly", "custom"] as const;
const MED_KINDS = ["medicine", "insurance", "checkup", "other"] as const;
const MED_FREQS = ["monthly", "quarterly", "yearly", "one_time"] as const;

function PlanContent() {
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t, language, locale } = useT();
  const { haptic } = useHand();
  const { showToast } = useToast();

  const paramTab = params.get("tab") || "bills";
  const [tab, setTab] = useState(paramTab);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setTab(paramTab);
  }, [paramTab]);

  const [syncing, setSyncing] = useState(false);
  const [editingBill, setEditingBill] = useState<Partial<RecurringBill> | null>(null);
  const [savingBill, setSavingBill] = useState(false);
  const [allowanceInput, setAllowanceInput] = useState<string | null>(null);
  const [savingAllowance, setSavingAllowance] = useState(false);

  // Add child sheet state
  const [addingChild, setAddingChild] = useState(false);
  const [childName, setChildName] = useState("");
  const [childAge, setChildAge] = useState("");
  const [childGrade, setChildGrade] = useState("");
  const [className, setClassName] = useState("");
  const [classAmt, setClassAmt] = useState("");

  // Add medical sheet state
  const [addingMed, setAddingMed] = useState(false);
  const [medFor, setMedFor] = useState("");
  const [medKind, setMedKind] = useState<(typeof MED_KINDS)[number]>("medicine");
  const [medAmt, setMedAmt] = useState("");
  const [medFreq, setMedFreq] = useState<(typeof MED_FREQS)[number]>("monthly");

  const { data: summary } = useQuery<PlanSummary>({
    queryKey: ["plan-summary", "day", language],
    queryFn: async () => (await fetch("/api/plan/summary?view=day")).json(),
  });

  const { data: details, isLoading } = useQuery({
    queryKey: ["bills-details"],
    queryFn: async () => (await fetch("/api/bills")).json(),
  });

  const { data: txnData } = useQuery<{ transactions: Transaction[] }>({
    queryKey: ["transactions-progress"],
    queryFn: async () => (await fetch("/api/transactions?limit=200")).json(),
    enabled: tab === "progress",
  });

  function selectTab(next: string) {
    haptic(6);
    setTab(next);
    router.replace(`/plan?tab=${next}`, { scroll: false });
  }

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["bills-details"] });
    await queryClient.invalidateQueries({ queryKey: ["plan-summary"] });
  }

  async function syncCalendar() {
    haptic(10);
    setSyncing(true);
    try {
      const res = await fetch("/api/google/calendar/sync", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast({ text: t("profile.calendarSynced", { count: data.created ?? 0 }) });
        return;
      }
      const icsRes = await fetch("/api/calendar/ics");
      if (icsRes.ok) {
        const blob = await icsRes.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "ledgermum-bill-reminders.ics";
        a.click();
        URL.revokeObjectURL(url);
        showToast({ text: t("profile.calendarIcsDone") });
      } else {
        showToast({ text: data.error || t("common.errorGeneric"), tone: "danger" });
      }
    } finally {
      setSyncing(false);
    }
  }

  async function saveBill(e: React.FormEvent) {
    e.preventDefault();
    if (!editingBill?.label?.trim()) return;
    setSavingBill(true);
    try {
      const isEdit = Boolean(editingBill.id);
      const res = await fetch("/api/bills", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingBill.id,
          label: editingBill.label.trim(),
          category: editingBill.category || "Other",
          amount: Number(editingBill.amount) || 0,
          due_day: Math.min(31, Math.max(1, Number(editingBill.due_day) || 1)),
          frequency: editingBill.frequency || "monthly",
          is_estimate: Boolean(editingBill.is_estimate),
        }),
      });
      if (res.ok) {
        haptic(12);
        setEditingBill(null);
        await refresh();
        showToast({ text: t("common.saved") });
      }
    } finally {
      setSavingBill(false);
    }
  }

  async function deleteBill(id: string) {
    await fetch(`/api/bills?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    haptic(12);
    setEditingBill(null);
    await refresh();
    showToast({ text: t("common.deleted"), tone: "warn" });
  }

  async function saveChild(e: React.FormEvent) {
    e.preventDefault();
    if (!childName.trim()) return;
    const res = await fetch("/api/household", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: childName.trim(),
        age: childAge ? Number(childAge) : null,
        grade: childGrade.trim() || null,
        extra_classes:
          className.trim() && Number(classAmt) > 0
            ? [{ class_type: className.trim(), amount: Number(classAmt), frequency: "monthly", due_day: 5 }]
            : [],
      }),
    });
    if (res.ok) {
      haptic(12);
      setChildName("");
      setChildAge("");
      setChildGrade("");
      setClassName("");
      setClassAmt("");
      setAddingChild(false);
      await refresh();
      showToast({ text: t("common.saved") });
    }
  }

  async function deleteChild(id: string) {
    await fetch(`/api/household?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await refresh();
    showToast({ text: t("common.deleted"), tone: "warn" });
  }

  async function saveMed(e: React.FormEvent) {
    e.preventDefault();
    if (!medFor.trim() || !Number(medAmt)) return;
    const res = await fetch("/api/medical", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        for_whom: medFor.trim(),
        kind: medKind,
        amount: Number(medAmt),
        frequency: medFreq,
      }),
    });
    if (res.ok) {
      haptic(12);
      setMedFor("");
      setMedAmt("");
      setAddingMed(false);
      await refresh();
      showToast({ text: t("common.saved") });
    }
  }

  async function deleteMed(id: string) {
    await fetch(`/api/medical?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await refresh();
    showToast({ text: t("common.deleted"), tone: "warn" });
  }

  async function saveAllowance(override?: number) {
    const val = override ?? Number(allowanceInput ?? details?.allowance?.monthly_amount ?? 0);
    setSavingAllowance(true);
    try {
      await fetch("/api/onboarding/allowance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthly_amount: Math.max(0, val), protected: true }),
      });
      haptic(10);
      setAllowanceInput(null);
      await refresh();
      showToast({ text: t("common.saved") });
    } finally {
      setSavingAllowance(false);
    }
  }

  const currentMonthPrefix = summary?.asOf?.slice(0, 7) ?? "";
  const spentThisMonth = (txnData?.transactions ?? [])
    .filter((tx) => tx.direction === "debit" && tx.occurred_at.startsWith(currentMonthPrefix))
    .reduce((s, tx) => s + Number(tx.amount), 0);
  const billsRemainingTotal = summary?.upcomingBills.reduce((s, b) => s + b.amount, 0) ?? 0;

  return (
    <div className="min-h-dvh pb-[calc(env(safe-area-inset-bottom)+148px)]">
      {/* Passive header — zero top-corner nav required */}
      <header className="px-5 pt-5 pb-3 text-center">
        <h1 className="text-lg font-extrabold text-ink">{t("plan.title")}</h1>
      </header>

      <main className="reach-target space-y-3 px-4">
        {isLoading && (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        )}

        {tab === "bills" && summary && (
          <>
            <div className="flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3.5">
              <div>
                <p className="text-xs text-muted">{t("plan.dueBeforePayday")}</p>
                <p className="tabular-nums text-xl font-extrabold text-ink">
                  {formatINR(billsRemainingTotal, { locale })}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setEditingBill({ label: "", amount: 0, due_day: 1, frequency: "monthly", is_estimate: false })
                  }
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-canvas text-brand active:scale-95"
                  aria-label={t("plan.addBill")}
                >
                  <Plus className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={syncCalendar}
                  disabled={syncing}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-ok-bg px-3.5 text-xs font-bold text-ok active:scale-95"
                >
                  {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarPlus className="h-4 w-4" />}
                  {t("plan.addReminders")}
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {summary.upcomingBills.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">{t("plan.noBills")}</p>
              ) : (
                summary.upcomingBills.map((b) => {
                  const full = (details?.bills ?? []).find((r: RecurringBill) => r.id === b.id);
                  return (
                    <BillCard
                      key={b.id + b.dueDate}
                      bill={b}
                      onEdit={full ? () => setEditingBill(full) : undefined}
                    />
                  );
                })
              )}
            </div>
          </>
        )}

        {tab === "progress" && summary && (
          <div className="rounded-2xl border border-line bg-card p-4">
            <h2 className="text-sm font-bold text-ink">{t("plan.progressTitle")}</h2>
            <p className="mt-1 text-xs text-muted">
              {t("plan.progressDesc", {
                balance: formatINR(summary.balance, { locale }),
                typical: formatINR(summary.typicalDailySpend, { locale }),
              })}
            </p>
            <div className="mt-4">
              <PlanChart
                data={[
                  { name: t("plan.actualLabel"), value: Math.round(spentThisMonth), color: "#b45309" },
                  { name: t("plan.plannedLabel"), value: Math.round(billsRemainingTotal), color: "#1b5e4a" },
                  {
                    name: t("plan.roomLabel"),
                    value: Math.max(0, Math.round(summary.forecastEndBalance)),
                    color: "#0d7a56",
                  },
                ]}
              />
            </div>
          </div>
        )}

        {tab === "household" && details && (
          <div className="space-y-3">
            {(details.children ?? []).map((c: { id: string; name: string; age: number; grade: string }) => {
              const classes = (details.extraClasses ?? []).filter(
                (ec: { child_id: string }) => ec.child_id === c.id
              );
              return (
                <div key={c.id} className="rounded-2xl border border-line bg-card p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Baby className="h-5 w-5 text-brand" />
                      <div>
                        <p className="text-sm font-bold text-ink">{c.name}</p>
                        <p className="text-xs text-muted">
                          {c.grade || ""} {c.age ? `· ${c.age}` : ""}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteChild(c.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-danger active:scale-95"
                      aria-label={t("common.remove")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {classes.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-line pt-3">
                      {classes.map((ec: { id: string; class_type: string; amount: number; frequency: string }) => (
                        <div key={ec.id} className="flex justify-between text-xs">
                          <span className="text-muted">
                            {ec.class_type} ({t(`freq.${ec.frequency}`)})
                          </span>
                          <span className="tabular-nums font-semibold text-ink">
                            {formatINR(ec.amount, { locale })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => setAddingChild(true)}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong bg-card text-sm font-bold text-brand active:scale-[0.99]"
            >
              <Plus className="h-4.5 w-4.5" /> {t("plan.addChild")}
            </button>
            {(details.children ?? []).length === 0 && (
              <p className="py-2 text-center text-xs text-muted">
                {t("plan.noChildren")}{" "}
                <Link href="/onboarding/2" className="font-semibold text-brand underline">
                  {t("menu.updateSetup")}
                </Link>
              </p>
            )}
          </div>
        )}

        {tab === "medical" && details && (
          <div className="space-y-2.5">
            <div className="rounded-2xl border border-line bg-card p-4 text-xs text-muted">
              <p className="flex items-center gap-1.5 font-semibold text-ink">
                <HeartPulse className="h-4 w-4 text-danger" />
                {t("plan.privacyTitle")}
              </p>
              <p className="mt-1">{t("plan.privacyDesc")}</p>
            </div>
            {(details.medical ?? []).map((m: { id: string; kind: string; for_whom: string; amount: number; frequency: string }) => (
              <div key={m.id} className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-card px-4 py-3.5">
                <div>
                  <p className="text-sm font-semibold text-ink">{m.for_whom}</p>
                  <p className="text-xs text-muted">
                    {t(`medicalKinds.${m.kind}`)} · {t(`freq.${m.frequency}`)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="tabular-nums text-sm font-bold text-ink">
                    {formatINR(m.amount, { locale })}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteMed(m.id)}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-danger active:scale-95"
                    aria-label={t("common.remove")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setAddingMed(true)}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong bg-card text-sm font-bold text-brand active:scale-[0.99]"
            >
              <Plus className="h-4.5 w-4.5" /> {t("plan.addMedical")}
            </button>
          </div>
        )}

        {tab === "allowance" && details && (
          <div className="rounded-3xl border border-ok-line bg-ok-bg p-6 text-center">
            <ShieldCheck className="mx-auto h-8 w-8 text-ok" />
            <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-ok">
              {t("plan.allowanceTitle")}
            </p>
            <p className="tabular-nums mt-2 text-4xl font-extrabold text-ink">
              {formatINR(details.allowance?.monthly_amount ?? 0, { locale })}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted">{t("plan.allowanceDesc")}</p>

            {/* One-thumb quick adjust chips */}
            <div className="mt-4 flex justify-center gap-2">
              {[-500, 500, 1000].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => saveAllowance(Number(details.allowance?.monthly_amount ?? 0) + delta)}
                  disabled={savingAllowance}
                  className="tabular-nums min-h-[42px] rounded-xl border border-ok-line bg-card px-3.5 text-xs font-bold text-brand active:scale-95"
                >
                  {delta > 0 ? `+₹${delta}` : `−₹${Math.abs(delta)}`}
                </button>
              ))}
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="number"
                inputMode="numeric"
                min="0"
                placeholder={String(details.allowance?.monthly_amount ?? 0)}
                value={allowanceInput ?? ""}
                onChange={(e) => setAllowanceInput(e.target.value)}
                className="min-h-[46px] flex-1 rounded-xl border border-ok-line bg-card px-3 text-center text-sm"
              />
              <button
                type="button"
                onClick={() => saveAllowance()}
                disabled={savingAllowance}
                className="min-h-[46px] rounded-xl bg-brand px-4 text-xs font-bold text-white active:scale-95"
              >
                {t("plan.saveAllowance")}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* BOTTOM-ANCHORED SUB-TABS (right inside the thumb arc!) */}
      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+66px)] z-30 flex justify-center pointer-events-none">
        <div className="pointer-events-auto flex w-full max-w-[480px] gap-1.5 overflow-x-auto no-scrollbar border-t border-line bg-canvas/95 px-3 py-2 backdrop-blur-md">
          {(["bills", "progress", "household", "medical", "allowance"] as const).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => selectTab(id)}
              className={`min-h-[40px] shrink-0 rounded-full px-4 text-xs font-bold transition active:scale-95 ${
                tab === id
                  ? "bg-brand text-white shadow-xs"
                  : "border border-line bg-card text-muted"
              }`}
            >
              {t(`plan.tabs.${id}`)}
            </button>
          ))}
        </div>
      </div>

      <ThumbDock onOpenMenu={() => setMenuOpen(true)} />
      <Suspense fallback={null}>
        <MenuDrawer
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          userName={summary?.userName}
          city={summary?.city}
        />
      </Suspense>

      {/* Edit/Add Bill Bottom Sheet */}
      <BottomSheet
        open={Boolean(editingBill)}
        onClose={() => setEditingBill(null)}
        title={editingBill?.id ? t("plan.editBill") : t("plan.addBill")}
      >
        {editingBill && (
          <form onSubmit={saveBill} className="space-y-3">
            <input
              required
              value={editingBill.label ?? ""}
              onChange={(e) => setEditingBill({ ...editingBill, label: e.target.value })}
              placeholder={t("plan.billLabel")}
              className="min-h-[48px] w-full rounded-2xl border border-line bg-card px-4 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={editingBill.amount ?? ""}
                onChange={(e) => setEditingBill({ ...editingBill, amount: Number(e.target.value) })}
                placeholder={t("plan.billAmount")}
                className="min-h-[48px] w-full rounded-2xl border border-line bg-card px-4 text-sm"
              />
              <input
                required
                type="number"
                inputMode="numeric"
                min="1"
                max="31"
                value={editingBill.due_day ?? 1}
                onChange={(e) => setEditingBill({ ...editingBill, due_day: Number(e.target.value) })}
                placeholder={t("plan.billDueDay")}
                className="min-h-[48px] w-full rounded-2xl border border-line bg-card px-4 text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BILL_FREQS.map((freq) => (
                <button
                  key={freq}
                  type="button"
                  onClick={() => setEditingBill({ ...editingBill, frequency: freq })}
                  className={`min-h-[38px] rounded-full px-3.5 text-xs font-semibold ${
                    editingBill.frequency === freq ? "bg-brand text-white" : "bg-surface text-muted"
                  }`}
                >
                  {t(`freq.${freq}`)}
                </button>
              ))}
            </div>
            <label className="flex min-h-[44px] items-center gap-2.5 rounded-2xl border border-line bg-card px-4 text-xs font-medium text-ink">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand"
                checked={Boolean(editingBill.is_estimate)}
                onChange={(e) => setEditingBill({ ...editingBill, is_estimate: e.target.checked })}
              />
              {t("plan.billEstimate")}
            </label>
            <div className="flex gap-2">
              {editingBill.id && (
                <button
                  type="button"
                  onClick={() => deleteBill(editingBill.id!)}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-danger-line bg-danger-bg text-danger active:scale-95"
                  aria-label={t("common.remove")}
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              )}
              <button
                type="submit"
                disabled={savingBill}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-brand text-sm font-bold text-white active:scale-[0.99]"
              >
                <Check className="h-4.5 w-4.5" /> {t("common.save")}
              </button>
            </div>
          </form>
        )}
      </BottomSheet>

      {/* Add Child Bottom Sheet */}
      <BottomSheet
        open={addingChild}
        onClose={() => setAddingChild(false)}
        title={t("plan.addChild")}
      >
        <form onSubmit={saveChild} className="space-y-3">
          <input required value={childName} onChange={(e) => setChildName(e.target.value)} placeholder={t("plan.childName")} className="min-h-[48px] w-full rounded-2xl border border-line bg-card px-4 text-sm" />
          <div className="grid grid-cols-2 gap-2.5">
            <input type="number" inputMode="numeric" value={childAge} onChange={(e) => setChildAge(e.target.value)} placeholder={t("plan.childAge")} className="min-h-[48px] w-full rounded-2xl border border-line bg-card px-4 text-sm" />
            <input value={childGrade} onChange={(e) => setChildGrade(e.target.value)} placeholder={t("plan.childGrade")} className="min-h-[48px] w-full rounded-2xl border border-line bg-card px-4 text-sm" />
          </div>
          <div className="grid grid-cols-[1fr_110px] gap-2.5">
            <input value={className} onChange={(e) => setClassName(e.target.value)} placeholder={t("plan.className")} className="min-h-[48px] w-full rounded-2xl border border-line bg-card px-4 text-sm" />
            <input type="number" inputMode="decimal" value={classAmt} onChange={(e) => setClassAmt(e.target.value)} placeholder="₹ / mo" className="min-h-[48px] w-full rounded-2xl border border-line bg-card px-3 text-sm" />
          </div>
          <button type="submit" className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand text-sm font-bold text-white">
            <Check className="h-4.5 w-4.5" /> {t("common.save")}
          </button>
        </form>
      </BottomSheet>

      {/* Add Medical Bottom Sheet */}
      <BottomSheet
        open={addingMed}
        onClose={() => setAddingMed(false)}
        title={t("plan.addMedical")}
      >
        <form onSubmit={saveMed} className="space-y-3">
          <input required value={medFor} onChange={(e) => setMedFor(e.target.value)} placeholder={t("plan.medicalFor")} className="min-h-[48px] w-full rounded-2xl border border-line bg-card px-4 text-sm" />
          <div className="flex flex-wrap gap-1.5">
            {MED_KINDS.map((k) => (
              <button key={k} type="button" onClick={() => setMedKind(k)} className={`min-h-[38px] rounded-full px-3.5 text-xs font-semibold ${medKind === k ? "bg-brand text-white" : "bg-surface text-muted"}`}>
                {t(`medicalKinds.${k}`)}
              </button>
            ))}
          </div>
          <input required type="number" inputMode="decimal" value={medAmt} onChange={(e) => setMedAmt(e.target.value)} placeholder="₹" className="min-h-[48px] w-full rounded-2xl border border-line bg-card px-4 text-sm" />
          <div className="flex flex-wrap gap-1.5">
            {MED_FREQS.map((f) => (
              <button key={f} type="button" onClick={() => setMedFreq(f)} className={`min-h-[38px] rounded-full px-3.5 text-xs font-semibold ${medFreq === f ? "bg-ink text-white" : "bg-surface text-muted"}`}>
                {t(`freq.${f}`)}
              </button>
            ))}
          </div>
          <button type="submit" className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand text-sm font-bold text-white">
            <Check className="h-4.5 w-4.5" /> {t("common.save")}
          </button>
        </form>
      </BottomSheet>
    </div>
  );
}

export default function PlanPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-muted">Loading...</div>}>
      <PlanContent />
    </Suspense>
  );
}
