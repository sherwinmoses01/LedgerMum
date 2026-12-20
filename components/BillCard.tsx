import { Calendar } from "lucide-react";
import { formatINR, type UpcomingBillItem } from "@/lib/types";
import { formatShortDate } from "@/lib/clock";

export function BillCard({ bill }: { bill: UpcomingBillItem }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-[#eae4da] bg-white px-4 py-3.5">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f2ede4] text-[#1b5e4a]">
          <Calendar className="h-5 w-5" />
        </span>
        <div>
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-[#17211c]">{bill.label}</p>
            {bill.isEstimate && (
              <span className="rounded-full bg-[#fef6e6] px-2 py-0.5 text-[10px] font-semibold text-[#b45309]">
                estimated
              </span>
            )}
          </div>
          <p className="text-xs text-[#5d6963]">
            Due {formatShortDate(bill.dueDate)} · {bill.daysAway === 0 ? "today" : `in ${bill.daysAway}d`}
          </p>
        </div>
      </div>
      <span className="tabular-nums text-sm font-bold text-[#17211c]">
        {formatINR(bill.amount)}
      </span>
    </div>
  );
}
