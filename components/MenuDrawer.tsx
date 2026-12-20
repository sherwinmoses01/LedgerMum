"use client";

import Link from "next/link";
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

const ITEMS = [
  { href: "/plan?tab=bills", label: "Upcoming bills", desc: "Rent, EMI, school fee estimate", icon: CalendarClock },
  { href: "/plan?tab=progress", label: "Month progress", desc: "Forecast vs reality", icon: TrendingUp },
  { href: "/plan?tab=household", label: "Kids & household", desc: "Children & extra classes", icon: Baby },
  { href: "/plan?tab=medical", label: "Medical buffer", desc: "Protected yearly buffer", icon: HeartPulse },
  { href: "/plan?tab=allowance", label: "My money", desc: "Her protected monthly allowance", icon: Sparkles },
  { href: "/spend?tab=tips", label: "Today's suggestion", desc: "One swap tip, code-computed", icon: Lightbulb },
  { href: "/goals", label: "Goals & what-if", desc: "Savings targets & simulator", icon: Target },
  { href: "/spend", label: "Transactions", desc: "Search, filter & fix categories", icon: ReceiptText },
  { href: "/onboarding/1", label: "Update setup", desc: "Re-run the 8-step onboarding", icon: Compass },
  { href: "/profile", label: "Profile & settings", desc: "Language, Calendar, Sheets, Demo", icon: Settings },
];

export function MenuDrawer({
  open,
  onClose,
  userName,
}: {
  open: boolean;
  onClose: () => void;
  userName?: string;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-center">
      <div className="fixed inset-0 bg-black/35 animate-fade-in" onClick={onClose} />
      <div className="relative flex w-full max-w-[480px] pointer-events-none">
        <aside className="pointer-events-auto animate-slide-right flex h-full w-[84%] max-w-[340px] flex-col bg-[#faf8f4] shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#eae4da] px-5 py-4">
            <div>
              <p className="text-base font-bold text-[#17211c]">LedgerMum</p>
              <p className="text-xs text-[#5d6963]">{userName || "Amma"} · Chennai</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#17211c] border border-[#eae4da]"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-3">
            {ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className="mb-1 flex items-center gap-3.5 rounded-2xl px-3 py-3 transition-colors hover:bg-white active:bg-[#f2ede4]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#1b5e4a] border border-[#eae4da]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#17211c]">{item.label}</p>
                    <p className="truncate text-xs text-[#5d6963]">{item.desc}</p>
                  </div>
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-[#eae4da] px-5 py-3 text-center text-[11px] text-[#5d6963]">
            Every money number is calculated in code.
          </div>
        </aside>
      </div>
    </div>
  );
}
