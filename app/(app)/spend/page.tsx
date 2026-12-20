"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, Lightbulb, Check, X, Loader2, Trash2 } from "lucide-react";
import { BottomSheet } from "@/components/BottomSheet";
import { ThumbDock } from "@/components/ThumbDock";
import { MenuDrawer } from "@/components/MenuDrawer";
import { CATEGORIES, formatINR, type Suggestion, type Transaction } from "@/lib/types";
import { formatShortDate } from "@/lib/clock";
import { useT } from "@/lib/i18n";
import { useHand } from "@/lib/handedness";
import { useToast } from "@/lib/toast";

function SpendContent() {
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const { t, language, locale } = useT();
  const { haptic } = useHand();
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTxn, setActiveTxn] = useState<Transaction | null>(null);
  const showTipFirst = params.get("tab") === "tips";

  const { data: tipData, refetch: refetchTip } = useQuery<{ suggestion: Suggestion }>({
    queryKey: ["suggestion", language],
    queryFn: async () => (await fetch("/api/suggestions")).json(),
  });

  const { data: txnData, isLoading } = useQuery<{ transactions: Transaction[] }>({
    queryKey: ["transactions", category, search],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (category !== "all") qs.set("category", category);
      if (search.trim()) qs.set("search", search.trim());
      return (await fetch(`/api/transactions?${qs.toString()}`)).json();
    },
  });

  async function updateCategory(id: string, nextCat: string) {
    haptic(8);
    await fetch(`/api/transactions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: nextCat }),
    });
    setActiveTxn(null);
    await queryClient.invalidateQueries({ queryKey: ["transactions"] });
    await queryClient.invalidateQueries({ queryKey: ["plan-summary"] });
    showToast({ text: t("common.saved") });
  }

  async function deleteTxn(id: string) {
    haptic(12);
    await fetch(`/api/transactions/${id}`, { method: "DELETE" });
    setActiveTxn(null);
    await queryClient.invalidateQueries({ queryKey: ["transactions"] });
    await queryClient.invalidateQueries({ queryKey: ["plan-summary"] });
    showToast({ text: t("common.deleted"), tone: "warn" });
  }

  async function actOnTip(id: string, action: "apply" | "dismiss") {
    haptic(8);
    await fetch(`/api/suggestions/${id}/${action}`, { method: "POST" });
    refetchTip();
  }

  const tip = tipData?.suggestion;

  return (
    <div className="min-h-dvh pb-[calc(env(safe-area-inset-bottom)+148px)]">
      <header className="px-5 pt-5 pb-3 text-center">
        <h1 className="text-lg font-extrabold text-ink">
          {showTipFirst ? t("spend.tipsTitle") : t("spend.title")}
        </h1>
      </header>

      <main className="reach-target space-y-3 px-4">
        {tip && tip.status !== "dismissed" && (
          <div className="rounded-2xl border border-warn-line bg-warn-bg p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card text-warn">
                <Lightbulb className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-warn">
                  {t("spend.tipLabel")} · {tip.kind}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink">{tip.text}</p>
                {tip.est_saving ? (
                  <p className="mt-1 text-xs font-semibold text-ok">
                    {t("spend.estSaving", { amount: formatINR(tip.est_saving, { locale }) })}
                  </p>
                ) : null}
                {tip.status === "new" && tip.id !== "ephemeral" && (
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => actOnTip(tip.id, "apply")}
                      className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand text-xs font-bold text-white active:scale-95"
                    >
                      <Check className="h-4 w-4" /> {t("spend.gotIt")}
                    </button>
                    <button
                      type="button"
                      onClick={() => actOnTip(tip.id, "dismiss")}
                      className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-card text-xs font-semibold text-muted active:scale-95"
                    >
                      <X className="h-4 w-4" /> {t("spend.dismiss")}
                    </button>
                  </div>
                )}
                {tip.status === "applied" && (
                  <p className="mt-2 text-xs font-semibold text-ok">{t("spend.noted")}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        ) : (
          <div className="space-y-2">
            {(txnData?.transactions ?? []).map((tx) => (
              <button
                key={tx.id}
                type="button"
                onClick={() => {
                  haptic(6);
                  setActiveTxn(tx);
                }}
                className="flex min-h-[64px] w-full items-center justify-between gap-2 rounded-2xl border border-line bg-card px-4 py-3 text-left transition active:scale-[0.99]"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">
                    {tx.merchant || tx.narration || tx.category || "Expense"}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-muted">
                    <span>{formatShortDate(tx.occurred_at.slice(0, 10), locale)}</span>
                    <span className="rounded-lg bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink">
                      {tx.category || "Other"}
                    </span>
                  </div>
                </div>
                <span
                  className={`tabular-nums shrink-0 text-sm font-bold ${
                    tx.direction === "credit" ? "text-ok" : "text-ink"
                  }`}
                >
                  {tx.direction === "credit" ? "+" : "−"}
                  {formatINR(tx.amount, { locale })}
                </span>
              </button>
            ))}
          </div>
        )}
      </main>

      {/* Bottom-anchored Search & Category Filter bar inside thumb reach */}
      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+66px)] z-30 flex justify-center pointer-events-none">
        <div className="pointer-events-auto flex w-full max-w-[480px] gap-2 border-t border-line bg-canvas/95 px-3 py-2 backdrop-blur-md">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted" />
            <input
              type="text"
              placeholder={t("spend.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-[42px] w-full rounded-2xl border border-line bg-card pl-9 pr-3 text-sm outline-none focus:border-brand"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="min-h-[42px] max-w-[120px] rounded-2xl border border-line bg-card px-2.5 text-xs font-semibold outline-none"
          >
            <option value="all">{t("spend.allCategories")}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <ThumbDock onOpenMenu={() => setMenuOpen(true)} />
      <Suspense fallback={null}>
        <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
      </Suspense>

      {/* One-thumb Category Edit & Delete Sheet */}
      <BottomSheet
        open={Boolean(activeTxn)}
        onClose={() => setActiveTxn(null)}
        title={activeTxn?.merchant || activeTxn?.category || ""}
        subtitle={
          activeTxn
            ? `${formatShortDate(activeTxn.occurred_at.slice(0, 10), locale)} · ${formatINR(activeTxn.amount, { locale })}`
            : undefined
        }
      >
        {activeTxn && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => updateCategory(activeTxn.id, c)}
                  className={`min-h-[40px] rounded-full px-3.5 text-xs font-semibold active:scale-95 ${
                    activeTxn.category === c
                      ? "bg-brand text-white"
                      : "border border-line bg-card text-ink"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => deleteTxn(activeTxn.id)}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-danger-line bg-danger-bg text-sm font-bold text-danger active:scale-95"
            >
              <Trash2 className="h-4.5 w-4.5" /> {t("common.remove")}
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

export default function SpendPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-muted">Loading...</div>}>
      <SpendContent />
    </Suspense>
  );
}
