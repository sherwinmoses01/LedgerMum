"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarPlus, Loader2, ShieldCheck, HeartPulse, Baby } from "lucide-react";
import { BillCard } from "@/components/BillCard";
import { PlanChart } from "@/components/PlanChart";
import { formatINR, type PlanSummary } from "@/lib/types";

function PlanContent() {
  const params = useSearchParams();
  const initialTab = params.get("tab") || "bills";
  const [tab, setTab] = useState(initialTab);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const { data: summary } = useQuery<PlanSummary>({
    queryKey: ["plan-summary", "day"],
    queryFn: async () => (await fetch("/api/plan/summary?view=day")).json(),
  });

  const { data: details, isLoading } = useQuery({
    queryKey: ["bills-details"],
    queryFn: async () => (await fetch("/api/bills")).json(),
  });

  async function syncCalendar() {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await fetch("/api/google/calendar/sync", { method: "POST" });
      const data = await res.json();
      if (data.needsConnect) {
        setSyncMsg("Connect Google Calendar in Profile & Settings first.");
      } else if (res.ok) {
        setSyncMsg(`Added ${data.created} bill reminder(s) to Google Calendar.`);
      } else {
        setSyncMsg(data.error || "Calendar sync unavailable.");
      }
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="min-h-dvh pb-10">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-[#eae4da] bg-[#faf8f4]/95 px-4 py-3 backdrop-blur">
        <Link
          href="/"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#eae4da] bg-white"
        >
          <ArrowLeft className="h-4.5 w-4.5" />
        </Link>
        <h1 className="text-base font-bold text-[#17211c]">Your Plan</h1>
      </header>

      <div className="flex gap-1.5 overflow-x-auto px-4 py-3">
        {[
          { id: "bills", label: "Bills" },
          { id: "progress", label: "Progress" },
          { id: "household", label: "Kids" },
          { id: "medical", label: "Medical" },
          { id: "allowance", label: "My Money" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === t.id
                ? "bg-[#1b5e4a] text-white"
                : "border border-[#eae4da] bg-white text-[#5d6963]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <main className="space-y-3 px-4">
        {isLoading && (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-[#1b5e4a]" />
          </div>
        )}

        {tab === "bills" && summary && (
          <>
            <div className="flex items-center justify-between rounded-2xl border border-[#eae4da] bg-white px-4 py-3">
              <div>
                <p className="text-xs text-[#5d6963]">Due before payday</p>
                <p className="tabular-nums text-lg font-extrabold text-[#17211c]">
                  {formatINR(summary.upcomingBills.reduce((s, b) => s + b.amount, 0))}
                </p>
              </div>
              <button
                type="button"
                onClick={syncCalendar}
                disabled={syncing}
                className="flex items-center gap-1.5 rounded-xl bg-[#ecf8f3] px-3 py-2 text-xs font-bold text-[#0d7a56]"
              >
                {syncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CalendarPlus className="h-3.5 w-3.5" />}
                Add reminders
              </button>
            </div>

            {syncMsg && (
              <p className="rounded-xl bg-[#fef6e6] px-3 py-2 text-xs text-[#92400e]">{syncMsg}</p>
            )}

            <div className="space-y-2.5">
              {summary.upcomingBills.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#5d6963]">No bills due before payday.</p>
              ) : (
                summary.upcomingBills.map((b) => <BillCard key={b.id + b.dueDate} bill={b} />)
              )}
            </div>
          </>
        )}

        {tab === "progress" && summary && (
          <div className="space-y-3">
            <div className="rounded-2xl border border-[#eae4da] bg-white p-4">
              <h2 className="text-sm font-bold text-[#17211c]">Balance &amp; Forecast</h2>
              <p className="mt-1 text-xs text-[#5d6963]">
                Current balance {formatINR(summary.balance)} · Typical spend {formatINR(summary.typicalDailySpend)}/day
              </p>
              <div className="mt-3">
                <PlanChart
                  data={[
                    { name: "Balance", value: Math.round(summary.balance), color: "#1b5e4a" },
                    {
                      name: "Bills",
                      value: Math.round(summary.upcomingBills.reduce((s, b) => s + b.amount, 0)),
                      color: "#b45309",
                    },
                    { name: "Forecast End", value: Math.max(0, Math.round(summary.forecastEndBalance)), color: "#0d7a56" },
                  ]}
                />
              </div>
            </div>
            <div className="rounded-2xl border border-[#eae4da] bg-[#f2ede4]/60 p-4 text-xs leading-relaxed text-[#5d6963]">
              <strong className="text-[#17211c]">Forecast vs reality note:</strong> Variable bills like school
              fees use the highest earlier payment as a conservative estimate, so surprises stay smaller.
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
                <div key={c.id} className="rounded-2xl border border-[#eae4da] bg-white p-4">
                  <div className="flex items-center gap-2.5">
                    <Baby className="h-5 w-5 text-[#1b5e4a]" />
                    <div>
                      <p className="text-sm font-bold text-[#17211c]">{c.name}</p>
                      <p className="text-xs text-[#5d6963]">
                        {c.grade || "Student"} {c.age ? `· Age ${c.age}` : ""}
                      </p>
                    </div>
                  </div>
                  {classes.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-[#eae4da] pt-3">
                      {classes.map((ec: { id: string; class_type: string; amount: number; frequency: string }) => (
                        <div key={ec.id} className="flex justify-between text-xs">
                          <span className="text-[#5d6963]">
                            {ec.class_type} ({ec.frequency})
                          </span>
                          <span className="tabular-nums font-semibold text-[#17211c]">
                            {formatINR(ec.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {(details.children ?? []).length === 0 && (
              <p className="py-8 text-center text-sm text-[#5d6963]">
                No children added yet. <Link href="/onboarding/2" className="font-semibold text-[#1b5e4a]">Add them</Link>
              </p>
            )}
          </div>
        )}

        {tab === "medical" && details && (
          <div className="space-y-2.5">
            <div className="rounded-2xl border border-[#eae4da] bg-white p-4 text-xs text-[#5d6963]">
              <p className="flex items-center gap-1.5 font-semibold text-[#17211c]">
                <HeartPulse className="h-4 w-4 text-[#be123c]" />
                Privacy by design
              </p>
              <p className="mt-1">Only amounts, frequency, and plain labels are stored — never diagnoses.</p>
            </div>
            {(details.medical ?? []).map((m: { id: string; kind: string; for_whom: string; amount: number; frequency: string }) => (
              <div key={m.id} className="flex items-center justify-between rounded-2xl border border-[#eae4da] bg-white px-4 py-3.5">
                <div>
                  <p className="text-sm font-semibold capitalize text-[#17211c]">{m.for_whom}</p>
                  <p className="text-xs capitalize text-[#5d6963]">
                    {m.kind} · {m.frequency}
                  </p>
                </div>
                <span className="tabular-nums text-sm font-bold text-[#17211c]">{formatINR(m.amount)}</span>
              </div>
            ))}
          </div>
        )}

        {tab === "allowance" && details && (
          <div className="rounded-3xl border border-[#cfe7dc] bg-[#ecf8f3] p-6 text-center">
            <ShieldCheck className="mx-auto h-8 w-8 text-[#0d7a56]" />
            <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-[#0d7a56]">
              Her protected money
            </p>
            <p className="tabular-nums mt-2 text-4xl font-extrabold text-[#17211c]">
              {formatINR(details.allowance?.monthly_amount ?? 0)}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#5d6963]">
              Set aside every month before calculating safe daily spend, so her own needs are never squeezed out.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export default function PlanPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-[#5d6963]">Loading...</div>}>
      <PlanContent />
    </Suspense>
  );
}
