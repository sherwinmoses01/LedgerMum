"use client";

import { ChevronRight } from "lucide-react";
import { formatINR, type PlanStatus, type PlanView } from "@/lib/types";
import { useT } from "@/lib/i18n";
import { useHand } from "@/lib/handedness";

interface HeroNumberProps {
  userName: string;
  amount: number;
  view: PlanView;
  label: string;
  supportingLine: string;
  status: PlanStatus;
  onExplain: () => void;
}

const STATUS_STYLES: Record<PlanStatus, { text: string; pill: string; ring: string }> = {
  green: {
    text: "text-ok",
    pill: "bg-ok-bg text-ok",
    ring: "ring-ok/15",
  },
  amber: {
    text: "text-warn",
    pill: "bg-warn-bg text-warn",
    ring: "ring-warn/15",
  },
  red: {
    text: "text-danger",
    pill: "bg-danger-bg text-danger",
    ring: "ring-danger/15",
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
  const { t, locale } = useT();
  const { haptic } = useHand();
  const style = STATUS_STYLES[status];
  const display = formatINR(amount, { compact: view === "year", locale });
  const greetingName = userName?.trim() || t("common.defaultGreetingName");

  return (
    <div className="flex flex-col items-center px-6 pt-4 pb-3 text-center">
      <p className="text-sm font-medium tracking-wide text-muted">
        {t("home.hi", { name: greetingName })}
      </p>

      <div className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold ${style.pill}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        {t(`status.${status}`)}
      </div>

      <button
        type="button"
        onClick={() => {
          haptic(10);
          onExplain();
        }}
        className={`group mt-5 flex w-full max-w-[330px] flex-col items-center rounded-[32px] px-5 py-5 transition-all active:scale-[0.98] hover:bg-card/80 ring-1 ${style.ring} bg-card/70 shadow-[0_8px_30px_rgba(23,33,28,0.04)]`}
        aria-label={t("home.howCalculated")}
      >
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
          {label}
        </span>
        <span
          className={`tabular-nums mt-2 text-[52px] font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-[56px] ${style.text}`}
        >
          {display}
        </span>
        <span className="mt-3 inline-flex min-h-[28px] items-center gap-1 rounded-full bg-surface/80 px-3 py-1 text-xs font-semibold text-muted group-hover:text-ink">
          {t("home.howCalculated")}
          <ChevronRight className="h-3.5 w-3.5" />
        </span>
      </button>

      <p className="mt-4 max-w-[300px] text-sm leading-relaxed text-muted">
        {supportingLine}
      </p>
    </div>
  );
}
