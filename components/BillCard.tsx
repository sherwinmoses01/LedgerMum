"use client";

import { Calendar, CalendarPlus, Pencil } from "lucide-react";
import { formatINR, type UpcomingBillItem } from "@/lib/types";
import { addDays, formatShortDate } from "@/lib/clock";
import { useT } from "@/lib/i18n";
import { useHand } from "@/lib/handedness";

function buildGoogleCalendarUrl(bill: UpcomingBillItem): string {
  const reminderDate = addDays(bill.dueDate, -2);
  const endDate = addDays(reminderDate, 1);
  const fmt = (s: string) => s.replace(/-/g, "");
  const amt = Math.round(bill.amount).toLocaleString("en-IN");
  const title = `LedgerMum: ${bill.label} due in 2 days (₹${amt}${bill.isEstimate ? " est." : ""})`;
  const details = `Due date: ${bill.dueDate}. Added from LedgerMum.`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${fmt(reminderDate)}/${fmt(endDate)}`,
    details,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function BillCard({
  bill,
  onEdit,
}: {
  bill: UpcomingBillItem;
  onEdit?: () => void;
}) {
  const { t, locale } = useT();
  const { haptic } = useHand();

  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-card px-4 py-3.5">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface text-brand">
          <Calendar className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-sm font-semibold text-ink">{bill.label}</p>
            {bill.isEstimate && (
              <span className="rounded-full bg-warn-bg px-2 py-0.5 text-[10px] font-semibold text-warn">
                {t("common.estimated")}
              </span>
            )}
          </div>
          <p className="text-xs text-muted">
            {formatShortDate(bill.dueDate, locale)} ·{" "}
            {bill.daysAway === 0
              ? t("common.today")
              : t("common.inDays", { days: bill.daysAway })}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="tabular-nums text-sm font-bold text-ink">
          {formatINR(bill.amount, { locale })}
        </span>
        <a
          href={buildGoogleCalendarUrl(bill)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => haptic(6)}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-brand hover:bg-ok-bg active:scale-95"
          aria-label={t("profile.calendarSingle")}
          title={t("profile.calendarSingle")}
        >
          <CalendarPlus className="h-4 w-4" />
        </a>
        {onEdit && (
          <button
            type="button"
            onClick={() => {
              haptic(8);
              onEdit();
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-muted hover:text-ink active:scale-95"
            aria-label={t("common.edit")}
          >
            <Pencil className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
