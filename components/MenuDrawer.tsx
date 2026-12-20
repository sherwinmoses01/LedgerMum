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
} from "lucide-react";
import { useT } from "@/lib/i18n";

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
  const { t } = useT();
  const pathname = usePathname();
  const searchParams = useSearchParams();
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

  return (
    <div className="fixed inset-0 z-50 flex justify-center">
      <div className="fixed inset-0 bg-black/35 animate-fade-in" onClick={onClose} />
      <div className="relative flex w-full max-w-[480px] pointer-events-none">
        <aside className="pointer-events-auto animate-slide-right flex h-full w-[84%] max-w-[340px] flex-col bg-canvas shadow-2xl">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <p className="text-base font-bold text-ink">{t("appName")}</p>
              {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-ink"
              aria-label={t("common.close")}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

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
                  onClick={onClose}
                  className={`mb-1 flex items-center gap-3.5 rounded-2xl px-3 py-3 transition-colors ${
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
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold ${isActive ? "text-brand" : "text-ink"}`}>
                      {item.label}
                    </p>
                    <p className="truncate text-xs text-muted">{item.desc}</p>
                  </div>
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-line px-5 py-3 text-center text-[11px] text-muted">
            {t("menu.footer")}
          </div>
        </aside>
      </div>
    </div>
  );
}
