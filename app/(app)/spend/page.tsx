"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Search, Lightbulb, Check, X, Loader2 } from "lucide-react";
import { CATEGORIES, formatINR, type Suggestion, type Transaction } from "@/lib/types";
import { formatShortDate } from "@/lib/clock";

function SpendContent() {
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const showTipFirst = params.get("tab") === "tips";

  const { data: tipData, refetch: refetchTip } = useQuery<{ suggestion: Suggestion }>({
    queryKey: ["suggestion"],
    queryFn: async () => (await fetch("/api/suggestions")).json(),
  });

  const { data: txnData, isLoading } = useQuery<{ transactions: Transaction[] }>({
    queryKey: ["transactions", category, search],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (category !== "all") qs.set("category", category);
      if (search.trim()) qs.set("search", search.trim());
      return (await fetch(`/api/transactions?${qs.toString()}`)).json();
    },
  });

  async function updateCategory(id: string, nextCat: string) {
    await fetch(`/api/transactions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: nextCat }),
    });
    queryClient.invalidateQueries({ queryKey: ["transactions"] });
  }

  async function actOnTip(id: string, action: "apply" | "dismiss") {
    await fetch(`/api/suggestions/${id}/${action}`, { method: "POST" });
    refetchTip();
  }

  const tip = tipData?.suggestion;

  return (
    <div className="min-h-dvh pb-10">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-[#eae4da] bg-[#faf8f4]/95 px-4 py-3 backdrop-blur">
        <Link
          href="/"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#eae4da] bg-white"
        >
          <ArrowLeft className="h-4.5 w-4.5" />
        </Link>
        <h1 className="text-base font-bold text-[#17211c]">
          {showTipFirst ? "Today's suggestion" : "Transactions"}
        </h1>
      </header>

      <main className="space-y-4 px-4 py-4">
        {tip && tip.status !== "dismissed" && (
          <div className="rounded-2xl border border-[#f5d59c] bg-[#fef6e6] p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#b45309]">
                <Lightbulb className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#b45309]">
                  Today&apos;s tip · {tip.kind}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-[#17211c]">{tip.text}</p>
                {tip.est_saving ? (
                  <p className="mt-1 text-xs font-semibold text-[#0d7a56]">
                    Est. saving: {formatINR(tip.est_saving)}/month
                  </p>
                ) : null}
                {tip.status === "new" && tip.id !== "ephemeral" && (
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => actOnTip(tip.id, "apply")}
                      className="flex items-center gap-1 rounded-xl bg-[#1b5e4a] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <Check className="h-3.5 w-3.5" /> Got it
                    </button>
                    <button
                      type="button"
                      onClick={() => actOnTip(tip.id, "dismiss")}
                      className="flex items-center gap-1 rounded-xl border border-[#eae4da] bg-white px-3 py-1.5 text-xs font-semibold text-[#5d6963]"
                    >
                      <X className="h-3.5 w-3.5" /> Dismiss
                    </button>
                  </div>
                )}
                {tip.status === "applied" && (
                  <p className="mt-2 text-xs font-semibold text-[#0d7a56]">Marked as noted</p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-[#5d6963]" />
            <input
              type="text"
              placeholder="Search merchant..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-2xl border border-[#eae4da] bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#1b5e4a]"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="max-w-[130px] rounded-2xl border border-[#eae4da] bg-white px-2.5 py-2.5 text-xs font-medium outline-none"
          >
            <option value="all">All</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-[#1b5e4a]" />
          </div>
        ) : (
          <div className="space-y-2">
            {(txnData?.transactions ?? []).map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#eae4da] bg-white px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#17211c]">
                    {t.merchant || t.narration || t.category || "Expense"}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-[#5d6963]">
                    <span>{formatShortDate(t.occurred_at.slice(0, 10))}</span>
                    <span>·</span>
                    <select
                      value={t.category || "Other"}
                      onChange={(e) => updateCategory(t.id, e.target.value)}
                      className="rounded-lg bg-[#f2ede4] px-1.5 py-0.5 text-[11px] font-medium text-[#17211c] outline-none"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <span
                  className={`tabular-nums shrink-0 text-sm font-bold ${
                    t.direction === "credit" ? "text-[#0d7a56]" : "text-[#17211c]"
                  }`}
                >
                  {t.direction === "credit" ? "+" : "−"}
                  {formatINR(t.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default function SpendPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-[#5d6963]">Loading...</div>}>
      <SpendContent />
    </Suspense>
  );
}
