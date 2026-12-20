"use client";

import { useState } from "react";
import { X, Camera, Loader2, Check } from "lucide-react";
import { CATEGORIES } from "@/lib/types";

export function AddExpenseSheet({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>("Vegetables & Dairy");
  const [merchant, setMerchant] = useState("");
  const [note, setNote] = useState("");
  const [mode, setMode] = useState("UPI");
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!open) return null;

  async function handlePhoto(file: File) {
    setScanning(true);
    setMessage(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/transactions/photo", { method: "POST", body: form });
      const data = await res.json();
      if (data.prefill) {
        if (data.prefill.amount) setAmount(String(data.prefill.amount));
        if (data.prefill.merchant) setMerchant(data.prefill.merchant);
        if (data.prefill.category && CATEGORIES.includes(data.prefill.category)) {
          setCategory(data.prefill.category);
        }
        if (data.prefill.note) setNote(data.prefill.note);
        setMessage("Filled from bill photo — please confirm before saving.");
      } else {
        setMessage(data.message || "Could not read photo — please type the amount.");
      }
    } catch {
      setMessage("Bill reader unavailable right now.");
    } finally {
      setScanning(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setMessage("Please enter a valid amount.");
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: num,
          direction: "debit",
          category,
          merchant: merchant.trim() || category,
          narration: note.trim() || undefined,
          mode,
          source: "manual",
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setMessage(d.error || "Could not save expense.");
        return;
      }
      setAmount("");
      setMerchant("");
      setNote("");
      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="fixed inset-0 bg-black/40 animate-fade-in" onClick={onClose} />
      <form
        onSubmit={handleSave}
        className="animate-slide-up relative z-10 w-full max-w-[480px] rounded-t-[28px] bg-[#faf8f4] px-5 pt-4 pb-8 shadow-2xl"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#d6cfc2]" />
        <div className="flex items-center justify-between pb-3 border-b border-[#eae4da]">
          <h2 className="text-base font-bold text-[#17211c]">Add expense</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#eae4da] bg-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5d6963]">Amount (₹)</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder="e.g. 120"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              autoFocus
              className="tabular-nums w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-2xl font-bold text-[#17211c] outline-none focus:border-[#1b5e4a]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5d6963]">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-2xl border border-[#eae4da] bg-white px-3 py-3 text-sm font-medium text-[#17211c] outline-none focus:border-[#1b5e4a]"
              >
                {CATEGORIES.filter((c) => c !== "Salary").map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5d6963]">Paid via</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full rounded-2xl border border-[#eae4da] bg-white px-3 py-3 text-sm font-medium text-[#17211c] outline-none focus:border-[#1b5e4a]"
              >
                {["UPI", "Cash", "Card", "NetBanking", "AutoDebit"].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5d6963]">Shop or note (optional)</label>
            <input
              type="text"
              placeholder="e.g. Aavin milk, Veg vendor"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm text-[#17211c] outline-none focus:border-[#1b5e4a]"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[#c9c0b1] bg-white/80 py-3 text-xs font-semibold text-[#1b5e4a] hover:bg-white">
            {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            {scanning ? "Reading bill photo..." : "Scan bill photo (Gemini)"}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handlePhoto(file);
              }}
            />
          </label>

          {message && (
            <p className="rounded-xl bg-[#ecf8f3] px-3 py-2 text-xs text-[#0d7a56]">{message}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1b5e4a] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#154b3b] disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Save expense
          </button>
        </div>
      </form>
    </div>
  );
}
