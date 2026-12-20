"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Target, Plus, SlidersHorizontal } from "lucide-react";
import { formatINR, type Goal } from "@/lib/types";
import { UI_CONFIG } from "@/lib/config";
import { useT } from "@/lib/i18n";

export default function GoalsPage() {
  const queryClient = useQueryClient();
  const { t, locale } = useT();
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
      body: JSON.stringify({ id, add_amount: UI_CONFIG.goalTopUpAmount }),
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
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-canvas/95 px-4 py-3 backdrop-blur">
        <Link
          href="/"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card"
        >
          <ArrowLeft className="h-4.5 w-4.5" />
        </Link>
        <h1 className="text-base font-bold text-ink">{t("goals.title")}</h1>
      </header>

      <main className="space-y-4 px-4 py-4">
        <section className="space-y-2.5">
          {(data?.goals ?? []).map((g) => {
            const pct = Math.min(100, Math.round((Number(g.saved_amount) / Number(g.target_amount)) * 100));
            return (
              <div key={g.id} className="rounded-2xl border border-line bg-card p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Target className="h-4.5 w-4.5 text-brand" />
                    <span className="text-sm font-bold text-ink">{g.label}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => topUp(g.id)}
                    className="rounded-xl bg-ok-bg px-2.5 py-1 text-xs font-bold text-ok"
                  >
                    {t("goals.topUpLabel", { amount: formatINR(UI_CONFIG.goalTopUpAmount, { locale }) })}
                  </button>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                </div>
                <p className="tabular-nums mt-2 flex justify-between text-xs text-muted">
                  <span>{t("goals.saved", { amount: formatINR(g.saved_amount, { locale }) })}</span>
                  <span>
                    {t("goals.target", { amount: formatINR(g.target_amount, { locale }), pct })}
                  </span>
                </p>
              </div>
            );
          })}

          <form onSubmit={addGoal} className="flex gap-2 rounded-2xl border border-line bg-card p-3">
            <input
              type="text"
              placeholder={t("goals.newGoalPlaceholder")}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2 text-xs outline-none"
            />
            <input
              type="number"
              placeholder={t("goals.targetPlaceholder")}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="w-24 rounded-xl border border-line px-2.5 py-2 text-xs outline-none"
            />
            <button
              type="submit"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-white"
              aria-label={t("common.add")}
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-line bg-card p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-ink">
            <SlidersHorizontal className="h-4 w-4 text-brand" />
            {t("goals.whatIfTitle")}
          </p>
          <p className="mt-1 text-xs text-muted">{t("goals.whatIfDesc")}</p>

          <div className="mt-4 space-y-4">
            <div>
              <div className="flex justify-between text-xs font-medium">
                <span>{t("goals.extraSaving")}</span>
                <span className="tabular-nums font-bold">{formatINR(extraSaving, { locale })}/mo</span>
              </div>
              <input
                type="range"
                min={0}
                max={UI_CONFIG.whatIfMaxExtraSaving}
                step={UI_CONFIG.whatIfStepExtraSaving}
                value={extraSaving}
                onChange={(e) => runWhatIf(Number(e.target.value), cutSpend)}
                className="mt-1.5 w-full accent-brand"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium">
                <span>{t("goals.trimSpend")}</span>
                <span className="tabular-nums font-bold">{formatINR(cutSpend, { locale })}/mo</span>
              </div>
              <input
                type="range"
                min={0}
                max={UI_CONFIG.whatIfMaxCutSpend}
                step={UI_CONFIG.whatIfStepCutSpend}
                value={cutSpend}
                onChange={(e) => runWhatIf(extraSaving, Number(e.target.value))}
                className="mt-1.5 w-full accent-brand"
              />
            </div>
          </div>

          {whatIf && (
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-canvas p-3 text-center">
                <p className="text-[11px] text-muted">{t("goals.newDaily")}</p>
                <p className="tabular-nums mt-0.5 text-lg font-extrabold text-ok">
                  {formatINR(whatIf.projected.daySafe, { locale })}
                </p>
                <p className="text-[10px] text-muted">
                  {t("goals.was", { amount: formatINR(whatIf.baseline.daySafe, { locale }) })}
                </p>
              </div>
              <div className="rounded-xl bg-canvas p-3 text-center">
                <p className="text-[11px] text-muted">{t("goals.newYear")}</p>
                <p className="tabular-nums mt-0.5 text-lg font-extrabold text-ok">
                  {formatINR(whatIf.projected.yearLeft, { compact: true, locale })}
                </p>
                <p className="text-[10px] text-muted">
                  {t("goals.was", { amount: formatINR(whatIf.baseline.yearLeft, { compact: true, locale }) })}
                </p>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
