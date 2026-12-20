"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Target, Plus, SlidersHorizontal } from "lucide-react";
import { formatINR, type Goal } from "@/lib/types";

export default function GoalsPage() {
  const queryClient = useQueryClient();
  const [label, setLabel] = useState("");
  const [target, setTarget] = useState("");
  const [extraSaving, setExtraSaving] = useState(0);
  const [cutSpend, setCutSpend] = useState(0);
  const [whatIf, setWhatIf] = useState<{
    baseline: { daySafe: number; yearLeft: number };
    projected: { daySafe: number; yearLeft: number; status: string };
  } | null>(null);

  const { data } = useQuery<{ goals: Goal[] }>({
    queryKey: ["goals"],
    queryFn: async () => (await fetch("/api/goals")).json(),
  });

  async function addGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim() || !Number(target)) return;
    await fetch("/api/goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label: label.trim(), target_amount: Number(target), saved_amount: 0 }),
    });
    setLabel("");
    setTarget("");
    queryClient.invalidateQueries({ queryKey: ["goals"] });
  }

  async function topUp(id: string) {
    await fetch("/api/goals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, add_amount: 1000 }),
    });
    queryClient.invalidateQueries({ queryKey: ["goals"] });
  }

  async function runWhatIf(nextExtra: number, nextCut: number) {
    setExtraSaving(nextExtra);
    setCutSpend(nextCut);
    const res = await fetch("/api/plan/what-if", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ extraMonthlySaving: nextExtra, cutMonthlySpend: nextCut }),
    });
    if (res.ok) setWhatIf(await res.json());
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
        <h1 className="text-base font-bold text-[#17211c]">Goals &amp; What-if</h1>
      </header>

      <main className="space-y-4 px-4 py-4">
        {/* Goals */}
        <section className="space-y-2.5">
          {(data?.goals ?? []).map((g) => {
            const pct = Math.min(100, Math.round((Number(g.saved_amount) / Number(g.target_amount)) * 100));
            return (
              <div key={g.id} className="rounded-2xl border border-[#eae4da] bg-white p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Target className="h-4.5 w-4.5 text-[#1b5e4a]" />
                    <span className="text-sm font-bold text-[#17211c]">{g.label}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => topUp(g.id)}
                    className="rounded-xl bg-[#ecf8f3] px-2.5 py-1 text-xs font-bold text-[#0d7a56]"
                  >
                    +₹1,000
                  </button>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#f2ede4]">
                  <div className="h-full rounded-full bg-[#1b5e4a]" style={{ width: `${pct}%` }} />
                </div>
                <p className="tabular-nums mt-2 flex justify-between text-xs text-[#5d6963]">
                  <span>{formatINR(g.saved_amount)} saved</span>
                  <span>Target {formatINR(g.target_amount)} ({pct}%)</span>
                </p>
              </div>
            );
          })}

          <form onSubmit={addGoal} className="flex gap-2 rounded-2xl border border-[#eae4da] bg-white p-3">
            <input
              type="text"
              placeholder="New goal (e.g. School trip)"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-[#eae4da] px-3 py-2 text-xs outline-none"
            />
            <input
              type="number"
              placeholder="₹ Target"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="w-24 rounded-xl border border-[#eae4da] px-2.5 py-2 text-xs outline-none"
            />
            <button
              type="submit"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1b5e4a] text-white"
              aria-label="Add goal"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>
        </section>

        {/* What-if Simulator */}
        <section className="rounded-2xl border border-[#eae4da] bg-white p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-[#17211c]">
            <SlidersHorizontal className="h-4 w-4 text-[#1b5e4a]" />
            What-if simulator
          </p>
          <p className="mt-1 text-xs text-[#5d6963]">See how small changes move your daily &amp; yearly plan.</p>

          <div className="mt-4 space-y-4">
            <div>
              <div className="flex justify-between text-xs font-medium">
                <span>Extra monthly saving</span>
                <span className="tabular-nums font-bold">{formatINR(extraSaving)}/mo</span>
              </div>
              <input
                type="range"
                min={0}
                max={10000}
                step={500}
                value={extraSaving}
                onChange={(e) => runWhatIf(Number(e.target.value), cutSpend)}
                className="mt-1.5 w-full accent-[#1b5e4a]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium">
                <span>Trim quick-commerce / cabs</span>
                <span className="tabular-nums font-bold">{formatINR(cutSpend)}/mo</span>
              </div>
              <input
                type="range"
                min={0}
                max={6000}
                step={300}
                value={cutSpend}
                onChange={(e) => runWhatIf(extraSaving, Number(e.target.value))}
                className="mt-1.5 w-full accent-[#1b5e4a]"
              />
            </div>
          </div>

          {whatIf && (
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#faf8f4] p-3 text-center">
                <p className="text-[11px] text-[#5d6963]">New daily spend</p>
                <p className="tabular-nums mt-0.5 text-lg font-extrabold text-[#0d7a56]">
                  {formatINR(whatIf.projected.daySafe)}
                </p>
                <p className="text-[10px] text-[#5d6963]">was {formatINR(whatIf.baseline.daySafe)}</p>
              </div>
              <div className="rounded-xl bg-[#faf8f4] p-3 text-center">
                <p className="text-[11px] text-[#5d6963]">New 12-mo room</p>
                <p className="tabular-nums mt-0.5 text-lg font-extrabold text-[#0d7a56]">
                  {formatINR(whatIf.projected.yearLeft, { compact: true })}
                </p>
                <p className="text-[10px] text-[#5d6963]">
                  was {formatINR(whatIf.baseline.yearLeft, { compact: true })}
                </p>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
