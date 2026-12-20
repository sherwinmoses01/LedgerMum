"use client";

import type { PlanView } from "@/lib/types";
import { useT } from "@/lib/i18n";

const VIEWS: PlanView[] = ["day", "month", "year"];

export function ViewSwitcher({
  value,
  onChange,
}: {
  value: PlanView;
  onChange: (v: PlanView) => void;
}) {
  const { t } = useT();

  return (
    <div className="mx-auto flex w-full max-w-[290px] rounded-full border border-line bg-surface p-1">
      {VIEWS.map((view) => {
        const active = value === view;
        return (
          <button
            key={view}
            type="button"
            onClick={() => onChange(view)}
            className={`flex-1 rounded-full py-2.5 text-sm font-semibold transition-all ${
              active
                ? "bg-card text-ink shadow-[0_2px_8px_rgba(23,33,28,0.08)]"
                : "text-muted hover:text-ink"
            }`}
          >
            {t(`views.${view}`)}
          </button>
        );
      })}
    </div>
  );
}
