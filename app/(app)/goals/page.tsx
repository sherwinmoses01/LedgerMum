"use client";

import { useState, Suspense } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Target, Plus, SlidersHorizontal, Check } from "lucide-react";
import { BottomSheet } from "@/components/BottomSheet";
import { ThumbDock } from "@/components/ThumbDock";
import { MenuDrawer } from "@/components/MenuDrawer";
import { formatINR, type Goal } from "@/lib/types";
import { UI_CONFIG } from "@/lib/config";
import { useT } from "@/lib/i18n";
import { useHand } from "@/lib/handedness";
import { useToast } from "@/lib/toast";

export default function GoalsPage() {
  const queryClient = useQueryClient();
  const { t, locale } = useT();
  const { haptic } = useHand();
  const { showToast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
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
    haptic(12);
    setLabel("");
    setTarget("");
    setAddOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["goals"] });
    showToast({ text: t("common.saved") });
  }

  async function topUp(id: string, amount: number) {
    haptic(10);
    await fetch("/api/goals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, add_amount: amount }),
    });
    await queryClient.invalidateQueries({ queryKey: ["goals"] });
    showToast({ text: t("goals.topUpLabel", { amount: formatINR(amount, { locale }) }) });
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
    <div className="min-h-dvh safe-pb-dock">
      <header className="px-5 pt-5 pb-3 text-center">
        <h1 className="text-lg font-extrabold text-ink">{t("goals.title")}</h1>
      </header>

      <main className="reach-target space-y-4 px-4">
        <section className="space-y-3">
          {(data?.goals ?? []).map((g) => {
            const pct = Math.min(100, Math.round((Number(g.saved_amount) / Number(g.target_amount)) * 100));
            return (
              <div key={g.id} className="rounded-2xl border border-line bg-card p-4">
                <div className="flex items-center gap-2">
                  <Target className="h-5 w-5 text-brand" />
                  <span className="text-sm font-bold text-ink">{g.label}</span>
                </div>
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-surface">
                  <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} />
                </div>
                <p className="tabular-nums mt-2 flex justify-between text-xs text-muted">
                  <span>{t("goals.saved", { amount: formatINR(g.saved_amount, { locale }) })}</span>
                  <span>
                    {t("goals.target", { amount: formatINR(g.target_amount, { locale }), pct })}
                  </span>
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {[500, UI_CONFIG.goalTopUpAmount, 2000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => topUp(g.id, amt)}
                      className="tabular-nums min-h-[42px] rounded-xl bg-ok-bg text-xs font-bold text-ok active:scale-95"
                    >
                      {t("goals.topUpLabel", { amount: formatINR(amt, { locale }) })}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => {
              haptic(8);
              setAddOpen(true);
            }}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong bg-card text-sm font-bold text-brand active:scale-[0.99]"
          >
            <Plus className="h-4.5 w-4.5" /> {t("onboarding.addGoal")}
          </button>
        </section>

        <section className="rounded-2xl border border-line bg-card p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-ink">
            <SlidersHorizontal className="h-4 w-4 text-brand" />
            {t("goals.whatIfTitle")}
          </p>
          <p className="mt-1 text-xs text-muted">{t("goals.whatIfDesc")}</p>

          <div className="mt-4 space-y-5">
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
                className="mt-2 h-3 w-full accent-brand"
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
                className="mt-2 h-3 w-full accent-brand"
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

      <ThumbDock onOpenMenu={() => setMenuOpen(true)} />
      <Suspense fallback={null}>
        <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
      </Suspense>

      <BottomSheet open={addOpen} onClose={() => setAddOpen(false)} title={t("onboarding.addGoal")}>
        <form onSubmit={addGoal} className="space-y-3">
          <input
            required
            type="text"
            placeholder={t("goals.newGoalPlaceholder")}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="min-h-[48px] w-full rounded-2xl border border-line bg-card px-4 text-sm outline-none"
          />
          <input
            required
            type="number"
            inputMode="numeric"
            placeholder={t("goals.targetPlaceholder")}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="min-h-[48px] w-full rounded-2xl border border-line bg-card px-4 text-sm outline-none"
          />
          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand text-sm font-bold text-white"
          >
            <Check className="h-4.5 w-4.5" /> {t("common.save")}
          </button>
        </form>
      </BottomSheet>
    </div>
  );
}
