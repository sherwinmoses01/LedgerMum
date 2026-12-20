"use client";

import type { PlanView } from "@/lib/types";
import { useT } from "@/lib/i18n";
import { useHand } from "@/lib/handedness";

const VIEWS: PlanView[] = ["day", "month", "year"];

export function ViewSwitcher({
  value,
  onChange,
}: {
  value: PlanView;
  onChange: (v: PlanView) => void;
}) {
  const { t } = useT();
  const { haptic } = useHand();

  return (
    <div className="mx-auto flex w-full max-w-[320px] rounded-full border border-line bg-surface p-1">
      {VIEWS.map((view) => {
        const active = value === view;
        return (
          <button
            key={view}
            type="button"
            onClick={() => {
              haptic(8);
              onChange(view);
            }}
            className={`min-h-[46px] flex-1 rounded-full text-sm font-bold transition-all active:scale-95 ${
              active
                ? "bg-card text-ink shadow-[0_2px_10px_rgba(23,33,28,0.09)]"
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
