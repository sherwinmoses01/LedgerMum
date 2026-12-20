"use client";

import { useState, useRef } from "react";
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
import Link from "next/link";

export default function HomePage() {
  const queryClient = useQueryClient();
  const [view, setView] = useState<PlanView>("day");
  const [menuOpen, setMenuOpen] = useState(false);
  const [explainOpen, setExplainOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const { data: summary, isLoading, error } = useQuery<PlanSummary>({
    queryKey: ["plan-summary", view],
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
    const text =
      view === "day"
        ? `You can spend ${formatINR(summary.heroAmount)} today.${nextBill ? ` Next bill is ${nextBill.label} on ${formatShortDate(nextBill.dueDate)}.` : ""}`
        : `You have ${formatINR(summary.heroAmount, { compact: view === "year" })} ${view === "month" ? "left until payday" : "left for the next 12 months"}.`;

    try {
      const res = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language: "en" }),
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

      // Automatic browser speech synthesis fallback (Section 15)
      if ("speechSynthesis" in window) {
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = "en-IN";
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
      {/* Top Bar */}
      <header className="flex items-center justify-between px-4 pt-4 pb-2">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#eae4da] bg-white text-[#17211c] shadow-xs active:scale-95"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex flex-col items-center">
          <span className="text-sm font-bold tracking-tight text-[#17211c]">LedgerMum</span>
          {summary && (
            <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-[#f2ede4] px-2.5 py-0.5 text-[10px] font-semibold text-[#5d6963]">
              <CalendarDays className="h-3 w-3" />
              {summary.isDemo ? `Demo · ${formatShortDate(summary.asOf)}` : formatShortDate(summary.asOf)}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleSpeak}
          disabled={!summary || speaking}
          className={`flex h-11 w-11 items-center justify-center rounded-full border border-[#eae4da] bg-white text-[#1b5e4a] shadow-xs active:scale-95 ${
            speaking ? "animate-pulse bg-[#ecf8f3]" : ""
          }`}
          aria-label="Listen to daily summary"
          title="Listen to daily summary"
        >
          <Volume2 className="h-5 w-5" />
        </button>
      </header>

      {/* Center Hero Zone (Section 1: serene, uncluttered home) */}
      <main className="flex flex-1 flex-col items-center justify-center px-2">
        {isLoading && (
          <div className="flex flex-col items-center py-20 text-[#5d6963]">
            <Loader2 className="h-7 w-7 animate-spin text-[#1b5e4a]" />
            <p className="mt-3 text-sm">Calculating your safe spend...</p>
          </div>
        )}

        {error && (
          <div className="mx-5 rounded-2xl border border-[#fecdd3] bg-[#fff1f2] p-5 text-center text-sm text-[#be123c]">
            Could not load your plan. Please refresh or sign in again.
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
              <div className="mx-5 mt-8 rounded-2xl border border-[#eae4da] bg-white p-4 text-center shadow-xs">
                <p className="text-sm font-semibold text-[#17211c]">Welcome to LedgerMum</p>
                <p className="mt-1 text-xs text-[#5d6963]">
                  Start the 8-step setup or load the Chennai persona A2 demo data.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={handleLoadDemo}
                    disabled={loadingDemo}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1b5e4a] py-2.5 text-xs font-bold text-white"
                  >
                    {loadingDemo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    Load A2 Demo
                  </button>
                  <Link
                    href="/onboarding/1"
                    className="flex flex-1 items-center justify-center rounded-xl border border-[#eae4da] bg-[#faf8f4] py-2.5 text-xs font-bold text-[#17211c]"
                  >
                    Start onboarding
                  </Link>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Bottom Thumb Action Zone */}
      <footer className="px-5 pt-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-[#eae4da] bg-white py-3.5 text-sm font-bold text-[#17211c] shadow-xs transition active:scale-[0.98]"
          >
            <Plus className="h-4.5 w-4.5 text-[#1b5e4a]" />
            Add expense
          </button>

          <button
            type="button"
            onClick={() => setVoiceOpen(true)}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#1b5e4a] py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#154b3b] active:scale-[0.98]"
          >
            <Mic className="h-4.5 w-4.5" />
            Voice
          </button>
        </div>

        <p className="mt-3 text-center text-[11px] text-[#5d6963]">Voice by ElevenLabs</p>
      </footer>

      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} userName={summary?.userName} />
      {summary && (
        <BreakdownSheet open={explainOpen} onClose={() => setExplainOpen(false)} summary={summary} />
      )}
      <AddExpenseSheet open={addOpen} onClose={() => setAddOpen(false)} onSaved={refreshAll} />
      <VoiceSheet open={voiceOpen} onClose={() => setVoiceOpen(false)} onSaved={refreshAll} />
    </div>
  );
}
