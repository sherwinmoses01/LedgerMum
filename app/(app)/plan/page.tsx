"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarPlus, Loader2, ShieldCheck, HeartPulse, Baby, Plus, Trash2, Check, X } from "lucide-react";
import { BillCard } from "@/components/BillCard";
import { PlanChart } from "@/components/PlanChart";
import { formatINR, type PlanSummary, type RecurringBill, type Transaction } from "@/lib/types";
import { useT } from "@/lib/i18n";

function PlanContent() {
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t, locale } = useT();

  const paramTab = params.get("tab") || "bills";
  const [tab, setTab] = useState(paramTab);

  // Sync tab whenever URL ?tab= changes (fixes navigation bug from MenuDrawer!)
  useEffect(() => {
    setTab(paramTab);
  }, [paramTab]);

  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  // Bill editor state
  const [editingBill, setEditingBill] = useState<Partial<RecurringBill> | null>(null);
  const [savingBill, setSavingBill] = useState(false);

  // Allowance editor state
  const [allowanceInput, setAllowanceInput] = useState<string | null>(null);
  const [savingAllowance, setSavingAllowance] = useState(false);

  const { data: summary } = useQuery<PlanSummary>({
    queryKey: ["plan-summary", "day"],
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
    setTab(next);
    router.replace(`/plan?tab=${next}`, { scroll: false });
  }

  async function syncCalendar() {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await fetch("/api/google/calendar/sync", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSyncMsg(`Added ${data.created} reminder(s) to Google Calendar.`);
        return;
      }
      // Instant fallback: download RFC-5545 .ics file that opens in Google / Apple / Outlook Calendar
      const icsRes = await fetch("/api/calendar/ics");
      if (icsRes.ok) {
        const blob = await icsRes.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "ledgermum-bill-reminders.ics";
        a.click();
        URL.revokeObjectURL(url);
        setSyncMsg("Downloaded ledgermum-bill-reminders.ics — open it to add all bill reminders to your calendar (or tap the calendar icon on any bill for 1-tap Google Calendar).");
      } else {
        setSyncMsg(data.error || t("common.errorGeneric"));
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
        setEditingBill(null);
        await queryClient.invalidateQueries({ queryKey: ["bills-details"] });
        await queryClient.invalidateQueries({ queryKey: ["plan-summary"] });
      }
    } finally {
      setSavingBill(false);
    }
  }

  async function deleteBill(id: string) {
    await fetch(`/api/bills?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setEditingBill(null);
    await queryClient.invalidateQueries({ queryKey: ["bills-details"] });
    await queryClient.invalidateQueries({ queryKey: ["plan-summary"] });
  }

  async function saveAllowance() {
    const val = Number(allowanceInput ?? details?.allowance?.monthly_amount ?? 0);
    setSavingAllowance(true);
    try {
      await fetch("/api/onboarding/allowance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthly_amount: Math.max(0, val), protected: true }),
      });
      setAllowanceInput(null);
      await queryClient.invalidateQueries({ queryKey: ["bills-details"] });
      await queryClient.invalidateQueries({ queryKey: ["plan-summary"] });
    } finally {
      setSavingAllowance(false);
    }
  }

  // Real actual-vs-planned calculation for the current month
  const currentMonthPrefix = summary?.asOf?.slice(0, 7) ?? "";
  const spentThisMonth = (txnData?.transactions ?? [])
    .filter((tx) => tx.direction === "debit" && tx.occurred_at.startsWith(currentMonthPrefix))
    .reduce((s, tx) => s + Number(tx.amount), 0);
  const billsRemainingTotal = summary?.upcomingBills.reduce((s, b) => s + b.amount, 0) ?? 0;

  return (
    <div className="min-h-dvh pb-10">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-canvas/95 px-4 py-3 backdrop-blur">
        <Link
          href="/"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card"
        >
          <ArrowLeft className="h-4.5 w-4.5" />
        </Link>
        <h1 className="text-base font-bold text-ink">{t("plan.title")}</h1>
      </header>

      <div className="flex gap-1.5 overflow-x-auto px-4 py-3">
        {(["bills", "progress", "household", "medical", "allowance"] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => selectTab(id)}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === id
                ? "bg-brand text-white"
                : "border border-line bg-card text-muted"
            }`}
          >
            {t(`plan.tabs.${id}`)}
          </button>
        ))}
      </div>

      <main className="space-y-3 px-4">
        {isLoading && (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        )}

        {tab === "bills" && summary && (
          <>
            <div className="flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3">
              <div>
                <p className="text-xs text-muted">{t("plan.dueBeforePayday")}</p>
                <p className="tabular-nums text-lg font-extrabold text-ink">
                  {formatINR(billsRemainingTotal, { locale })}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setEditingBill({ label: "", amount: 0, due_day: 1, frequency: "monthly", is_estimate: false })
                  }
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-canvas text-brand"
                  aria-label={t("plan.addBill")}
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={syncCalendar}
                  disabled={syncing}
                  className="flex items-center gap-1.5 rounded-xl bg-ok-bg px-3 py-2 text-xs font-bold text-ok"
                >
                  {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CalendarPlus className="h-3.5 w-3.5" />}
                  {t("plan.addReminders")}
                </button>
              </div>
            </div>

            {syncMsg && (
              <p className="rounded-xl bg-warn-bg px-3 py-2 text-xs text-warn-ink">{syncMsg}</p>
            )}

            {editingBill && (
              <form onSubmit={saveBill} className="space-y-2.5 rounded-2xl border border-ok-line bg-card p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-ink">
                    {editingBill.id ? t("plan.editBill") : t("plan.addBill")}
                  </p>
                  <button type="button" onClick={() => setEditingBill(null)} className="text-muted">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <input
                  required
                  value={editingBill.label ?? ""}
                  onChange={(e) => setEditingBill({ ...editingBill, label: e.target.value })}
                  placeholder={t("plan.billLabel")}
                  className="w-full rounded-xl border border-line px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={editingBill.amount ?? ""}
                    onChange={(e) => setEditingBill({ ...editingBill, amount: Number(e.target.value) })}
                    placeholder={t("plan.billAmount")}
                    className="w-full rounded-xl border border-line px-3 py-2 text-sm"
                  />
                  <input
                    required
                    type="number"
                    min="1"
                    max="31"
                    value={editingBill.due_day ?? 1}
                    onChange={(e) => setEditingBill({ ...editingBill, due_day: Number(e.target.value) })}
                    placeholder={t("plan.billDueDay")}
                    className="w-full rounded-xl border border-line px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={editingBill.frequency || "monthly"}
                    onChange={(e) =>
                      setEditingBill({
                        ...editingBill,
                        frequency: e.target.value as RecurringBill["frequency"],
                      })
                    }
                    className="rounded-xl border border-line px-2.5 py-2 text-xs"
                  >
                    <option value="monthly">monthly</option>
                    <option value="quarterly">quarterly</option>
                    <option value="yearly">yearly</option>
                    <option value="custom">custom</option>
                  </select>
                  <label className="flex items-center gap-1.5 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={Boolean(editingBill.is_estimate)}
                      onChange={(e) => setEditingBill({ ...editingBill, is_estimate: e.target.checked })}
                    />
                    {t("plan.billEstimate")}
                  </label>
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={savingBill}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand py-2 text-xs font-bold text-white"
                  >
                    <Check className="h-3.5 w-3.5" /> {t("common.save")}
                  </button>
                  {editingBill.id && (
                    <button
                      type="button"
                      onClick={() => deleteBill(editingBill.id!)}
                      className="flex items-center justify-center rounded-xl border border-danger-line bg-danger-bg px-3 py-2 text-danger"
                      aria-label={t("common.remove")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </form>
            )}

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
          <div className="space-y-3">
            <div className="rounded-2xl border border-line bg-card p-4">
              <h2 className="text-sm font-bold text-ink">{t("plan.progressTitle")}</h2>
              <p className="mt-1 text-xs text-muted">
                {t("plan.progressDesc", {
                  balance: formatINR(summary.balance, { locale }),
                  typical: formatINR(summary.typicalDailySpend, { locale }),
                })}
              </p>
              <div className="mt-3">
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
                  <div className="flex items-center gap-2.5">
                    <Baby className="h-5 w-5 text-brand" />
                    <div>
                      <p className="text-sm font-bold text-ink">{c.name}</p>
                      <p className="text-xs text-muted">
                        {c.grade || ""} {c.age ? `· ${c.age}` : ""}
                      </p>
                    </div>
                  </div>
                  {classes.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-line pt-3">
                      {classes.map((ec: { id: string; class_type: string; amount: number; frequency: string }) => (
                        <div key={ec.id} className="flex justify-between text-xs">
                          <span className="text-muted">
                            {ec.class_type} ({ec.frequency})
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
            {(details.children ?? []).length === 0 && (
              <p className="py-8 text-center text-sm text-muted">
                {t("plan.noChildren")}{" "}
                <Link href="/onboarding/2" className="font-semibold text-brand">
                  {t("common.add")}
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
              <div key={m.id} className="flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3.5">
                <div>
                  <p className="text-sm font-semibold capitalize text-ink">{m.for_whom}</p>
                  <p className="text-xs capitalize text-muted">
                    {m.kind} · {m.frequency}
                  </p>
                </div>
                <span className="tabular-nums text-sm font-bold text-ink">
                  {formatINR(m.amount, { locale })}
                </span>
              </div>
            ))}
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

            <div className="mt-4 flex gap-2">
              <input
                type="number"
                min="0"
                placeholder={String(details.allowance?.monthly_amount ?? 0)}
                value={allowanceInput ?? ""}
                onChange={(e) => setAllowanceInput(e.target.value)}
                className="flex-1 rounded-xl border border-ok-line bg-card px-3 py-2 text-sm text-center"
              />
              <button
                type="button"
                onClick={saveAllowance}
                disabled={savingAllowance}
                className="rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white"
              >
                {t("plan.saveAllowance")}
              </button>
            </div>
          </div>
        )}
      </main>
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
