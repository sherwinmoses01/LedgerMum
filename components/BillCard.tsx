"use client";

import { Calendar, Pencil } from "lucide-react";
import { formatINR, type UpcomingBillItem } from "@/lib/types";
import { formatShortDate } from "@/lib/clock";
import { useT } from "@/lib/i18n";

export function BillCard({
  bill,
  onEdit,
}: {
  bill: UpcomingBillItem;
  onEdit?: () => void;
}) {
  const { t, locale } = useT();

  return (
    <div className="flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3.5">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-brand">
          <Calendar className="h-5 w-5" />
        </span>
        <div>
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-ink">{bill.label}</p>
            {bill.isEstimate && (
              <span className="rounded-full bg-warn-bg px-2 py-0.5 text-[10px] font-semibold text-warn">
                {t("common.estimated")}
              </span>
            )}
          </div>
          <p className="text-xs text-muted">
            {formatShortDate(bill.dueDate, locale)} · {bill.daysAway === 0 ? "today" : `in ${bill.daysAway}d`}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="tabular-nums text-sm font-bold text-ink">
          {formatINR(bill.amount, { locale })}
        </span>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted hover:text-ink"
            aria-label={t("common.edit")}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
