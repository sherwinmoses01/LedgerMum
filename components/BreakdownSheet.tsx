"use client";

import { X } from "lucide-react";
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
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="fixed inset-0 bg-black/40 animate-fade-in" onClick={onClose} />
      <div className="animate-slide-up relative z-10 w-full max-w-[480px] rounded-t-[28px] bg-canvas px-5 pt-4 pb-8 shadow-2xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line-strong" />
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <h2 className="text-base font-bold text-ink">{t("home.howCalculated")}</h2>
            <p className="text-xs text-muted">
              {t("home.computedSubtitle", { view: t(`views.${summary.view}`) })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-card"
            aria-label={t("common.close")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {summary.breakdown.map((line, i) => {
            if (line.kind === "result") {
              return (
                <div
                  key={i}
                  className="mt-2 flex items-center justify-between rounded-2xl bg-brand px-4 py-3.5 text-white"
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
                className="flex items-center justify-between rounded-xl border border-line bg-card px-4 py-2.5 text-sm"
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
      </div>
    </div>
  );
}
