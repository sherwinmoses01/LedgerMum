"use client";

import { Delete } from "lucide-react";
import { useHand } from "@/lib/handedness";
import { useT } from "@/lib/i18n";

const QUICK_CHIPS = [50, 100, 200, 500, 1000] as const;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "DEL"] as const;

export function ThumbKeypad({
  value,
  onChange,
  showQuickChips = true,
}: {
  value: string;
  onChange: (next: string) => void;
  showQuickChips?: boolean;
}) {
  const { haptic } = useHand();
  const { t } = useT();

  function press(key: (typeof KEYS)[number]) {
    haptic(8);
    if (key === "DEL") {
      onChange(value.slice(0, -1));
      return;
    }
    if (key === ".") {
      if (value.includes(".")) return;
      onChange(value ? `${value}.` : "0.");
      return;
    }
    if (value.includes(".") && value.split(".")[1].length >= 2) return;
    if (value === "0") {
      onChange(key);
      return;
    }
    if (value.length >= 8) return;
    onChange(`${value}${key}`);
  }

  function addQuick(amt: number) {
    haptic(10);
    const cur = Number(value) || 0;
    onChange(String(cur + amt));
  }

  return (
    <div className="space-y-2.5">
      {showQuickChips && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <span className="shrink-0 text-[11px] font-semibold text-muted pr-1">
            {t("expense.quickAmounts")}
          </span>
          {QUICK_CHIPS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => addQuick(amt)}
              className="tabular-nums min-h-[38px] shrink-0 rounded-full border border-ok-line bg-ok-bg px-3 text-xs font-bold text-ok active:scale-95"
            >
              +₹{amt}
            </button>
          ))}
          {value && (
            <button
              type="button"
              onClick={() => {
                haptic(8);
                onChange("");
              }}
              className="min-h-[38px] shrink-0 rounded-full border border-line bg-card px-3 text-xs font-semibold text-muted active:scale-95"
            >
              Clear
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => press(key)}
            aria-label={key === "DEL" ? "Delete digit" : key}
            className={`tabular-nums flex h-12 items-center justify-center rounded-2xl border text-lg font-bold transition active:scale-95 ${
              key === "DEL"
                ? "border-line bg-surface text-muted"
                : "border-line bg-card text-ink shadow-[0_1px_0_rgba(23,33,28,0.04)]"
            }`}
          >
            {key === "DEL" ? <Delete className="h-5 w-5" /> : key}
          </button>
        ))}
      </div>
    </div>
  );
}
