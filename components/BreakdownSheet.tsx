"use client";

import { BottomSheet } from "./BottomSheet";
import { formatINRExact, type PlanSummary } from "@/lib/types";
import { useT } from "@/lib/i18n";

export function BreakdownSheet({
  open,
  onClose,
  summary,
}: {
  open: boolean;
  onClose: () => void;
  summary: PlanSummary;
}) {
  const { t, locale } = useT();

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t("home.howCalculated")}
      subtitle={t("home.computedSubtitle", { view: t(`views.${summary.view}`) })}
    >
      <div className="space-y-2.5">
        {summary.breakdown.map((line, i) => {
          if (line.kind === "result") {
            return (
              <div
                key={i}
                className="mt-2 flex items-center justify-between rounded-2xl bg-brand px-4 py-4 text-white"
              >
                <span className="text-sm font-semibold">{line.label}</span>
                <span className="tabular-nums text-lg font-extrabold">
                  {formatINRExact(line.amount, locale)}
                </span>
              </div>
            );
          }
          if (line.kind === "meta") {
            return (
              <div key={i} className="flex items-center justify-between px-2 py-1 text-xs text-muted">
                <span>{line.label}</span>
                <span>{line.note}</span>
              </div>
            );
          }
          return (
            <div
              key={i}
              className="flex items-center justify-between rounded-xl border border-line bg-card px-4 py-3 text-sm"
            >
              <span className="text-ink">{line.label}</span>
              <span
                className={`tabular-nums font-semibold ${
                  line.kind === "subtract"
                    ? "text-danger"
                    : line.kind === "add"
                    ? "text-ok"
                    : "text-ink"
                }`}
              >
                {line.kind === "subtract" ? "−" : line.kind === "add" ? "+" : ""}
                {formatINRExact(Math.abs(line.amount), locale)}
              </span>
            </div>
          );
        })}
      </div>

      {summary.warnings.length > 0 && (
        <div className="mt-4 rounded-2xl border border-warn-line bg-warn-bg px-4 py-3 text-xs text-warn-ink">
          {summary.warnings.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={onClose}
        className="mt-5 flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-line bg-card text-sm font-bold text-ink active:scale-[0.99]"
      >
        {t("common.close")}
      </button>
    </BottomSheet>
  );
}
