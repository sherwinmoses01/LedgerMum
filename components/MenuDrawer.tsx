"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  X,
  CalendarClock,
  TrendingUp,
  Baby,
  HeartPulse,
  Sparkles,
  Lightbulb,
  Target,
  ReceiptText,
  Settings,
  Compass,
  Hand,
  ArrowDownToLine,
} from "lucide-react";
import { useT } from "@/lib/i18n";
import { useHand } from "@/lib/handedness";
import { useQueryClient } from "@tanstack/react-query";
import type { Language } from "@/lib/types";

export function MenuDrawer({
  open,
  onClose,
  userName,
  city,
}: {
  open: boolean;
  onClose: () => void;
  userName?: string;
  city?: string | null;
}) {
  const { t, language, setLanguage } = useT();
  const { hand, setHand, reachMode, toggleReachMode, haptic } = useHand();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const currentTab = searchParams.get("tab");

  if (!open) return null;

  const items = [
    { href: "/plan?tab=bills", matchPath: "/plan", matchTab: "bills", label: t("menu.upcomingBills"), desc: t("menu.upcomingBillsDesc"), icon: CalendarClock },
    { href: "/plan?tab=progress", matchPath: "/plan", matchTab: "progress", label: t("menu.monthProgress"), desc: t("menu.monthProgressDesc"), icon: TrendingUp },
    { href: "/plan?tab=household", matchPath: "/plan", matchTab: "household", label: t("menu.kidsHousehold"), desc: t("menu.kidsHouseholdDesc"), icon: Baby },
    { href: "/plan?tab=medical", matchPath: "/plan", matchTab: "medical", label: t("menu.medical"), desc: t("menu.medicalDesc"), icon: HeartPulse },
    { href: "/plan?tab=allowance", matchPath: "/plan", matchTab: "allowance", label: t("menu.myAllowance"), desc: t("menu.myAllowanceDesc"), icon: Sparkles },
    { href: "/spend?tab=tips", matchPath: "/spend", matchTab: "tips", label: t("menu.suggestions"), desc: t("menu.suggestionsDesc"), icon: Lightbulb },
    { href: "/goals", matchPath: "/goals", matchTab: null, label: t("menu.goals"), desc: t("menu.goalsDesc"), icon: Target },
    { href: "/spend", matchPath: "/spend", matchTab: null, label: t("menu.transactions"), desc: t("menu.transactionsDesc"), icon: ReceiptText },
    { href: "/onboarding/1", matchPath: "/onboarding", matchTab: null, label: t("menu.updateSetup"), desc: t("menu.updateSetupDesc"), icon: Compass },
    { href: "/profile", matchPath: "/profile", matchTab: null, label: t("menu.profile"), desc: t("menu.profileDesc"), icon: Settings },
  ];

  const subtitle = [userName?.trim(), city?.trim()].filter(Boolean).join(" · ");

  async function quickSwitchLang(next: Language) {
    haptic(8);
    setLanguage(next);
    await queryClient.invalidateQueries({ queryKey: ["plan-summary"] });
    await queryClient.invalidateQueries({ queryKey: ["suggestion"] });
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const name = data?.profile?.name;
        if (!name) return;
        return fetch("/api/onboarding/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            phone: data.profile.phone ?? undefined,
            city: data.profile.city ?? undefined,
            language: next,
          }),
        });
      })
      .catch(() => {});
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-center">
      <div
        className="fixed inset-0 bg-black/35 animate-fade-in"
        onClick={() => {
          haptic(6);
          onClose();
        }}
      />
      <div
        className={`relative flex w-full max-w-[480px] pointer-events-none ${
          hand === "right" ? "justify-end" : "justify-start"
        }`}
      >
        <aside
          className={`pointer-events-auto flex h-full w-[86%] max-w-[350px] flex-col bg-canvas shadow-2xl ${
            hand === "right" ? "animate-slide-left rounded-l-[28px]" : "animate-slide-right rounded-r-[28px]"
          }`}
        >
          {/* Passive top identity — no tiny corner buttons required */}
          <div className="px-5 pt-6 pb-3 border-b border-line">
            <p className="text-base font-extrabold text-ink">{t("appName")}</p>
            {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
          </div>

          {/* Scrollable navigation list — anchored nicely for thumb scrolling */}
          <nav className="flex-1 overflow-y-auto px-3 py-3">
            {items.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.matchTab !== null
                  ? pathname === item.matchPath && currentTab === item.matchTab
                  : pathname.startsWith(item.matchPath) && !currentTab;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    haptic(8);
                    onClose();
                  }}
                  className={`mb-1 flex min-h-[54px] items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors active:scale-[0.98] ${
                    hand === "left" ? "flex-row-reverse text-right" : ""
                  } ${
                    isActive
                      ? "bg-ok-bg ring-1 ring-ok-line"
                      : "hover:bg-card active:bg-surface"
                  }`}
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                      isActive
                        ? "border-ok-line bg-brand text-white"
                        : "border-line bg-card text-brand"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-semibold ${isActive ? "text-brand" : "text-ink"}`}>
                      {item.label}
                    </p>
                    <p className="truncate text-xs text-muted">{item.desc}</p>
                  </div>
                </Link>
              );
            })}
          </nav>

          {/* Bottom Thumb Control Zone: Hand switch, Language switch, Reach, Close */}
          <div className="space-y-2.5 border-t border-line bg-card/80 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+14px)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-1 rounded-xl border border-line bg-surface p-0.5">
                {(["left", "right"] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setHand(side)}
                    className={`flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg text-xs font-bold transition ${
                      hand === side ? "bg-card text-brand shadow-xs" : "text-muted"
                    }`}
                  >
                    <Hand className="h-3.5 w-3.5" />
                    {side === "left" ? "L" : "R"}
                  </button>
                ))}
              </div>

              <div className="flex flex-1 rounded-xl border border-line bg-surface p-0.5">
                {(["en", "ta"] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => quickSwitchLang(lang)}
                    className={`min-h-[38px] flex-1 rounded-lg text-xs font-bold transition ${
                      language === lang ? "bg-card text-brand shadow-xs" : "text-muted"
                    }`}
                  >
                    {lang === "en" ? "EN" : "தமிழ்"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={toggleReachMode}
                className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border text-xs font-bold transition active:scale-95 ${
                  reachMode
                    ? "border-brand bg-ok-bg text-brand"
                    : "border-line bg-card text-ink"
                }`}
              >
                <ArrowDownToLine className="h-4 w-4" />
                {t("dock.reach")}
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic(6);
                  onClose();
                }}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-ink text-xs font-bold text-white active:scale-95"
              >
                <X className="h-4 w-4" />
                {t("common.close")}
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
