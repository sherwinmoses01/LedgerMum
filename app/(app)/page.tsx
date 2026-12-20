"use client";

import { useState, useRef, Suspense } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Mic, Volume2, Loader2, Sparkles, CalendarDays } from "lucide-react";
import { HeroNumber } from "@/components/HeroNumber";
import { ViewSwitcher } from "@/components/ViewSwitcher";
import { MenuDrawer } from "@/components/MenuDrawer";
import { BreakdownSheet } from "@/components/BreakdownSheet";
import { AddExpenseSheet } from "@/components/AddExpenseSheet";
import { VoiceSheet } from "@/components/VoiceSheet";
import { ThumbDock } from "@/components/ThumbDock";
import { formatShortDate } from "@/lib/clock";
import { formatINR, type PlanSummary, type PlanView } from "@/lib/types";
import { useT } from "@/lib/i18n";
import { useHand } from "@/lib/handedness";

export default function HomePage() {
  const queryClient = useQueryClient();
  const { t, language, locale } = useT();
  const { hand, haptic } = useHand();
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
    await queryClient.invalidateQueries({ queryKey: ["transactions-progress"] });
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
    haptic(10);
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
    if (dx < -55 && idx < 2) {
      haptic(8);
      setView(order[idx + 1]);
    }
    if (dx > 55 && idx > 0) {
      haptic(8);
      setView(order[idx - 1]);
    }
  }

  const isEmptyAccount =
    summary && summary.balance === 0 && summary.upcomingBills.length === 0 && !summary.isDemo;

  return (
    <div
      className="flex min-h-dvh flex-col justify-between touch-pan-y safe-pb-dock"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* PASSIVE TOP DISPLAY ZONE — zero buttons required up top for one-hand ease */}
      <header className="flex flex-col items-center justify-center px-4 pt-5 pb-1">
        <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-brand/80">
          {t("appName")}
        </span>
        {summary && (
          <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-[11px] font-semibold text-muted">
            <CalendarDays className="h-3.5 w-3.5 text-brand" />
            <span>
              {summary.isDemo
                ? t("home.demoBadge", { date: formatShortDate(summary.asOf, locale) })
                : formatShortDate(summary.asOf, locale)}
            </span>
          </div>
        )}
      </header>

      {/* COMFORT ZONE — Hero Number + Swipeable Switcher */}
      <main className="reach-target flex flex-1 flex-col items-center justify-center px-2">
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
              <p className="mt-2.5 text-center text-[11px] font-medium text-muted/80">
                {t("hand.swipeHint")}
              </p>
            </div>

            {isEmptyAccount && (
              <div className="mx-5 mt-6 w-[calc(100%-2.5rem)] rounded-2xl border border-line bg-card p-4 text-center shadow-xs">
                <p className="text-sm font-semibold text-ink">{t("home.welcomeTitle")}</p>
                <p className="mt-1 text-xs text-muted">{t("home.welcomeDesc")}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={handleLoadDemo}
                    disabled={loadingDemo}
                    className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand text-xs font-bold text-white active:scale-95"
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
                    className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-line bg-canvas text-xs font-bold text-ink active:scale-95"
                  >
                    {t("home.startOnboarding")}
                  </Link>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* THUMB ARC ACTION BAR — Mirrored automatically for Right vs Left hand */}
      <section className="px-4 pt-3 pb-1">
        <div
          className={`flex items-center gap-2.5 ${
            hand === "left" ? "flex-row-reverse" : ""
          }`}
        >
          <button
            type="button"
            onClick={handleSpeak}
            disabled={!summary || speaking}
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-line bg-card text-brand shadow-xs transition active:scale-95 disabled:opacity-50 ${
              speaking ? "animate-pulse bg-ok-bg ring-2 ring-ok/30" : ""
            }`}
            aria-label={t("home.listen")}
            title={t("home.listen")}
          >
            <Volume2 className="h-5.5 w-5.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              haptic(8);
              setAddOpen(true);
            }}
            className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-card text-sm font-bold text-ink shadow-xs transition active:scale-[0.98]"
          >
            <Plus className="h-5 w-5 text-brand" />
            {t("home.addExpense")}
          </button>

          <button
            type="button"
            onClick={() => {
              haptic(12);
              setVoiceOpen(true);
            }}
            className="flex h-14 flex-[1.15] items-center justify-center gap-2 rounded-2xl bg-brand text-sm font-bold text-white shadow-md transition hover:bg-brand-hover active:scale-[0.98]"
          >
            <Mic className="h-5 w-5" />
            {t("home.voice")}
          </button>
        </div>

        <p className="mt-2.5 text-center text-[10px] text-muted/80">{t("home.voiceFooter")}</p>
      </section>

      <ThumbDock onOpenMenu={() => setMenuOpen(true)} />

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
