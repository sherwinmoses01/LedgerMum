"use client";

import { ChevronRight } from "lucide-react";
import { formatINR, type PlanStatus, type PlanView } from "@/lib/types";
import { useT } from "@/lib/i18n";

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
    ring: "ring-ok/10",
  },
  amber: {
    text: "text-warn",
    pill: "bg-warn-bg text-warn",
    ring: "ring-warn/10",
  },
  red: {
    text: "text-danger",
    pill: "bg-danger-bg text-danger",
    ring: "ring-danger/10",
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
  const style = STATUS_STYLES[status];
  const display = formatINR(amount, { compact: view === "year", locale });
  const greetingName = userName?.trim() || t("common.defaultGreetingName");

  return (
    <div className="flex flex-col items-center px-6 pt-6 pb-4 text-center">
      <p className="text-sm font-medium tracking-wide text-muted">
        {t("home.hi", { name: greetingName })}
      </p>

      <div className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${style.pill}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        {t(`status.${status}`)}
      </div>

      <button
        type="button"
        onClick={onExplain}
        className={`group mt-5 flex flex-col items-center rounded-3xl px-5 py-4 transition-all active:scale-[0.98] hover:bg-card/70 ring-1 ${style.ring} bg-card/50`}
        aria-label={t("home.howCalculated")}
      >
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
          {label}
        </span>
        <span
          className={`tabular-nums mt-2 text-[52px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[56px] ${style.text}`}
        >
          {display}
        </span>
        <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-muted group-hover:text-ink">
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
