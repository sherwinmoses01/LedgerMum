"use client";

import { useState } from "react";
import { X, Camera, Loader2, Check } from "lucide-react";
import { CATEGORIES } from "@/lib/types";
import { UI_CONFIG } from "@/lib/config";
import { useT } from "@/lib/i18n";

export function AddExpenseSheet({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useT();
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>("Groceries");
  const [merchant, setMerchant] = useState("");
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<string>(UI_CONFIG.paymentModes[0]);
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
        setMessage(t("expense.billPrefilled"));
      } else {
        setMessage(data.message || t("expense.billUnavailable"));
      }
    } catch {
      setMessage(t("expense.billUnavailable"));
    } finally {
      setScanning(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setMessage(t("expense.invalidAmount"));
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
        setMessage(d.error || t("common.errorGeneric"));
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
        className="animate-slide-up relative z-10 w-full max-w-[480px] rounded-t-[28px] bg-canvas px-5 pt-4 pb-8 shadow-2xl"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line-strong" />
        <div className="flex items-center justify-between border-b border-line pb-3">
          <h2 className="text-base font-bold text-ink">{t("expense.title")}</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-card"
            aria-label={t("common.close")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{t("expense.amount")}</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              autoFocus
              className="tabular-nums w-full rounded-2xl border border-line bg-card px-4 py-3 text-2xl font-bold text-ink outline-none focus:border-brand"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">{t("expense.category")}</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-2xl border border-line bg-card px-3 py-3 text-sm font-medium text-ink outline-none focus:border-brand"
              >
                {CATEGORIES.filter((c) => c !== "Salary").map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">{t("expense.mode")}</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full rounded-2xl border border-line bg-card px-3 py-3 text-sm font-medium text-ink outline-none focus:border-brand"
              >
                {UI_CONFIG.paymentModes.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">{t("expense.note")}</label>
            <input
              type="text"
              placeholder={t("expense.notePlaceholder")}
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              className="w-full rounded-2xl border border-line bg-card px-4 py-3 text-sm text-ink outline-none focus:border-brand"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong bg-card/80 py-3 text-xs font-semibold text-brand hover:bg-card">
            {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            {scanning ? t("expense.scanningBill") : t("expense.scanBill")}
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
            <p className="rounded-xl bg-ok-bg px-3 py-2 text-xs text-ok">{message}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-hover disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {t("expense.saveExpense")}
          </button>
        </div>
      </form>
    </div>
  );
}
