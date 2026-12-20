"use client";

import type { PlanView } from "@/lib/types";

const VIEWS: { value: PlanView; label: string }[] = [
  { value: "day", label: "Day" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
];

export function ViewSwitcher({
  value,
  onChange,
}: {
  value: PlanView;
  onChange: (v: PlanView) => void;
}) {
  return (
    <div className="mx-auto flex w-full max-w-[290px] rounded-full border border-[#eae4da] bg-[#f2ede4] p-1">
      {VIEWS.map((item) => {
        const active = value === item.value;
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            className={`flex-1 rounded-full py-2.5 text-sm font-semibold transition-all ${
              active
                ? "bg-white text-[#17211c] shadow-[0_2px_8px_rgba(23,33,28,0.08)]"
                : "text-[#5d6963] hover:text-[#17211c]"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
