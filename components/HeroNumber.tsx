"use client";

import { ChevronRight } from "lucide-react";
import { formatINR, type PlanStatus, type PlanView } from "@/lib/types";

interface HeroNumberProps {
  userName: string;
  amount: number;
  view: PlanView;
  label: string;
  supportingLine: string;
  status: PlanStatus;
  onExplain: () => void;
}

const STATUS_STYLES: Record<PlanStatus, { text: string; pill: string; badge: string; ring: string }> = {
  green: {
    text: "text-[#0d7a56]",
    pill: "bg-[#ecf8f3] text-[#0d7a56]",
    badge: "Comfortable",
    ring: "ring-[#0d7a56]/10",
  },
  amber: {
    text: "text-[#b45309]",
    pill: "bg-[#fef6e6] text-[#b45309]",
    badge: "Tight",
    ring: "ring-[#b45309]/10",
  },
  red: {
    text: "text-[#be123c]",
    pill: "bg-[#fff1f2] text-[#be123c]",
    badge: "Over plan",
    ring: "ring-[#be123c]/10",
  },
};

export function HeroNumber({
  userName,
  amount,
  view,
  label,
  supportingLine,
  status,
  onExplain,
}: HeroNumberProps) {
  const style = STATUS_STYLES[status];
  const display = view === "year" ? formatINR(amount, { compact: true }) : formatINR(amount);

  return (
    <div className="flex flex-col items-center px-6 pt-6 pb-4 text-center">
      <p className="text-sm font-medium tracking-wide text-[#5d6963]">
        Hi {userName || "Amma"}
      </p>

      <div className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${style.pill}`}>
        <span className={`h-1.5 w-1.5 rounded-full bg-current`} />
        {style.badge}
      </div>

      <button
        type="button"
        onClick={onExplain}
        className={`group mt-5 flex flex-col items-center rounded-3xl px-5 py-4 transition-all active:scale-[0.98] hover:bg-white/70 ring-1 ${style.ring} bg-white/50`}
        aria-label="How is this calculated?"
      >
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5d6963]">
          {label}
        </span>
        <span
          className={`tabular-nums mt-2 text-[52px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[56px] ${style.text}`}
        >
          {display}
        </span>
        <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#5d6963] group-hover:text-[#17211c]">
          How is this calculated?
          <ChevronRight className="h-3.5 w-3.5" />
        </span>
      </button>

      <p className="mt-4 max-w-[300px] text-sm leading-relaxed text-[#5d6963]">
        {supportingLine}
      </p>
    </div>
  );
}
