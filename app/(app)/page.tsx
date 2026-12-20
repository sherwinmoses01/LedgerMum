"use client";

import { useState, useRef, Suspense } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Menu, Plus, Mic, Volume2, Loader2, Sparkles, CalendarDays } from "lucide-react";
import { HeroNumber } from "@/components/HeroNumber";
import { ViewSwitcher } from "@/components/ViewSwitcher";
import { MenuDrawer } from "@/components/MenuDrawer";
import { BreakdownSheet } from "@/components/BreakdownSheet";
import { AddExpenseSheet } from "@/components/AddExpenseSheet";
import { VoiceSheet } from "@/components/VoiceSheet";
import { formatShortDate } from "@/lib/clock";
import { formatINR, type PlanSummary, type PlanView } from "@/lib/types";
import { useT } from "@/lib/i18n";

export default function HomePage() {
  const queryClient = useQueryClient();
  const { t, language, locale } = useT();
  const [view, setView] = useState<PlanView>("day");
  const [menuOpen, setMenuOpen] = useState(false);
  const [explainOpen, setExplainOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const { data: summary, isLoading, error } = useQuery<PlanSummary>({
    queryKey: ["plan-summary", view, language],
    queryFn: async () => {
      const res = await fetch(`/api/plan/summary?view=${view}`);
      if (!res.ok) throw new Error("Failed to load plan");
      return res.json();
    },
  });

  async function refreshAll() {
    await queryClient.invalidateQueries({ queryKey: ["plan-summary"] });
    await queryClient.invalidateQueries({ queryKey: ["transactions"] });
  }

  async function handleLoadDemo() {
    setLoadingDemo(true);
    try {
      const res = await fetch("/api/demo/load-a2", { method: "POST" });
      if (res.ok) {
        await refreshAll();
      }
    } finally {
      setLoadingDemo(false);
    }
  }

  async function handleSpeak() {
    if (!summary || speaking) return;
    setSpeaking(true);
    const nextBill = summary.upcomingBills[0];
    const spokenAmount = formatINR(summary.heroAmount, { compact: view === "year", locale });
    const text =
      view === "day"
        ? [
            t("home.spokenDay", { amount: spokenAmount }),
            nextBill
              ? t("home.spokenNextBill", {
                  label: nextBill.label,
                  date: formatShortDate(nextBill.dueDate, locale),
                })
              : "",
          ]
            .filter(Boolean)
            .join(" ")
        : t("home.spokenPeriod", {
            amount: spokenAmount,
            period: view === "month" ? t("home.leftMonth") : t("home.leftYear"),
          });

    try {
      const res = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language }),
      });

      const ct = res.headers.get("content-type") || "";
      if (ct.includes("audio/")) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.onended = () => {
          URL.revokeObjectURL(url);
          setSpeaking(false);
        };
        await audio.play();
        return;
      }

      if ("speechSynthesis" in window) {
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = locale;
        utter.onend = () => setSpeaking(false);
        utter.onerror = () => setSpeaking(false);
        window.speechSynthesis.speak(utter);
        return;
      }
    } catch {
      // ignore
    }
    setSpeaking(false);
  }

  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX;
  }

  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    const order: PlanView[] = ["day", "month", "year"];
    const idx = order.indexOf(view);
    if (dx < -60 && idx < 2) setView(order[idx + 1]);
    if (dx > 60 && idx > 0) setView(order[idx - 1]);
  }

  const isEmptyAccount =
    summary && summary.balance === 0 && summary.upcomingBills.length === 0 && !summary.isDemo;

  return (
    <div
      className="flex min-h-dvh flex-col justify-between pb-[calc(env(safe-area-inset-bottom)+16px)]"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <header className="flex items-center justify-between px-4 pt-4 pb-2">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card text-ink shadow-xs active:scale-95"
          aria-label={t("home.menu")}
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex flex-col items-center">
          <span className="text-sm font-bold tracking-tight text-ink">{t("appName")}</span>
          {summary && (
            <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-[10px] font-semibold text-muted">
              <CalendarDays className="h-3 w-3" />
              {summary.isDemo
                ? t("home.demoBadge", { date: formatShortDate(summary.asOf, locale) })
                : formatShortDate(summary.asOf, locale)}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleSpeak}
          disabled={!summary || speaking}
          className={`flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card text-brand shadow-xs active:scale-95 ${
            speaking ? "animate-pulse bg-ok-bg" : ""
          }`}
          aria-label={t("home.listen")}
          title={t("home.listen")}
        >
          <Volume2 className="h-5 w-5" />
        </button>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-2">
        {isLoading && (
          <div className="flex flex-col items-center py-20 text-muted">
            <Loader2 className="h-7 w-7 animate-spin text-brand" />
            <p className="mt-3 text-sm">{t("home.calculating")}</p>
          </div>
        )}

        {error && (
          <div className="mx-5 rounded-2xl border border-danger-line bg-danger-bg p-5 text-center text-sm text-danger">
            {t("home.loadError")}
          </div>
        )}

        {summary && (
          <>
            <HeroNumber
              userName={summary.userName}
              amount={summary.heroAmount}
              view={view}
              label={summary.label}
              supportingLine={summary.supportingLine}
              status={summary.status}
              onExplain={() => setExplainOpen(true)}
            />

            <div className="mt-4 w-full px-5">
              <ViewSwitcher value={view} onChange={setView} />
            </div>

            {isEmptyAccount && (
              <div className="mx-5 mt-8 rounded-2xl border border-line bg-card p-4 text-center shadow-xs">
                <p className="text-sm font-semibold text-ink">{t("home.welcomeTitle")}</p>
                <p className="mt-1 text-xs text-muted">{t("home.welcomeDesc")}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={handleLoadDemo}
                    disabled={loadingDemo}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-xs font-bold text-white"
                  >
                    {loadingDemo ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {t("home.loadDemo")}
                  </button>
                  <Link
                    href="/onboarding/1"
                    className="flex flex-1 items-center justify-center rounded-xl border border-line bg-canvas py-2.5 text-xs font-bold text-ink"
                  >
                    {t("home.startOnboarding")}
                  </Link>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <footer className="px-5 pt-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-card py-3.5 text-sm font-bold text-ink shadow-xs transition active:scale-[0.98]"
          >
            <Plus className="h-4.5 w-4.5 text-brand" />
            {t("home.addExpense")}
          </button>

          <button
            type="button"
            onClick={() => setVoiceOpen(true)}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-brand py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-brand-hover active:scale-[0.98]"
          >
            <Mic className="h-4.5 w-4.5" />
            {t("home.voice")}
          </button>
        </div>

        <p className="mt-3 text-center text-[11px] text-muted">{t("home.voiceFooter")}</p>
      </footer>

      <Suspense fallback={null}>
        <MenuDrawer
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          userName={summary?.userName}
          city={summary?.city}
        />
      </Suspense>
      {summary && (
        <BreakdownSheet open={explainOpen} onClose={() => setExplainOpen(false)} summary={summary} />
      )}
      <AddExpenseSheet open={addOpen} onClose={() => setAddOpen(false)} onSaved={refreshAll} />
      <VoiceSheet open={voiceOpen} onClose={() => setVoiceOpen(false)} onSaved={refreshAll} />
    </div>
  );
}
