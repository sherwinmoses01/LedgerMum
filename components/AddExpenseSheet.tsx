"use client";

import { useState } from "react";
import { Camera, Loader2, Check, ChevronDown, ChevronUp } from "lucide-react";
import { BottomSheet } from "./BottomSheet";
import { ThumbKeypad } from "./ThumbKeypad";
import { CATEGORIES, formatINR } from "@/lib/types";
import { UI_CONFIG } from "@/lib/config";
import { useT } from "@/lib/i18n";
import { useHand } from "@/lib/handedness";
import { useToast } from "@/lib/toast";

const QUICK_CATEGORIES = [
  "Groceries",
  "Vegetables & Dairy",
  "Quick Commerce",
  "Dining & Snacks",
  "Transport",
  "Fuel",
  "Medical",
  "Education",
  "Utilities",
  "Personal & Self-Care",
  "Shopping",
  "Other",
] as const;

export function AddExpenseSheet({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, locale } = useT();
  const { haptic } = useHand();
  const { showToast } = useToast();
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>("Groceries");
  const [merchant, setMerchant] = useState("");
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<string>(UI_CONFIG.paymentModes[0]);
  const [showNote, setShowNote] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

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
        if (data.prefill.merchant) {
          setMerchant(data.prefill.merchant);
          setShowNote(true);
        }
        if (data.prefill.category && CATEGORIES.includes(data.prefill.category)) {
          setCategory(data.prefill.category);
        }
        if (data.prefill.note) setNote(data.prefill.note);
        haptic([10, 40, 10]);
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

  async function handleSave() {
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      haptic([20, 40, 20]);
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
        const d = await res.json().catch(() => ({}));
        setMessage(d.error || t("common.errorGeneric"));
        return;
      }
      const saved = await res.json();
      const createdId: string | undefined = saved?.transaction?.id;
      const savedAmt = num;
      const savedCat = category;

      haptic(15);
      setAmount("");
      setMerchant("");
      setNote("");
      setShowNote(false);
      setMessage(null);
      onSaved();
      onClose();

      showToast({
        text: t("expense.savedToast", {
          amount: formatINR(savedAmt, { locale }),
          category: savedCat,
        }),
        undoLabel: t("common.undo"),
        onUndo: createdId
          ? async () => {
              await fetch(`/api/transactions/${createdId}`, { method: "DELETE" });
              onSaved();
              showToast({ text: t("expense.undoneToast"), tone: "warn" });
            }
          : undefined,
      });
    } finally {
      setSaving(false);
    }
  }

  const displayAmount = amount ? `₹${amount}` : "₹0";

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t("expense.title")}
      maxHeightClass="max-h-[92dvh]"
    >
      <div className="space-y-3">
        {/* Big readable amount readout */}
        <div className="flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3">
          <span
            className={`tabular-nums text-3xl font-extrabold tracking-tight ${
              amount ? "text-ink" : "text-muted/50"
            }`}
          >
            {displayAmount}
          </span>
          <label className="flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-ok-bg px-3 text-xs font-bold text-ok active:scale-95">
            {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            {scanning ? "..." : "Scan"}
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
        </div>

        {/* Category thumb chips — horizontal scroll, zero tiny dropdowns */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {QUICK_CATEGORIES.map((c) => {
            const active = category === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => {
                  haptic(6);
                  setCategory(c);
                }}
                className={`min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-semibold transition active:scale-95 ${
                  active
                    ? "bg-brand text-white"
                    : "border border-line bg-card text-muted hover:text-ink"
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>

        {/* Payment mode chips + optional note toggle */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {UI_CONFIG.paymentModes.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                haptic(6);
                setMode(m);
              }}
              className={`min-h-[34px] shrink-0 rounded-xl px-2.5 text-[11px] font-bold transition active:scale-95 ${
                mode === m
                  ? "bg-ink text-white"
                  : "border border-line bg-surface text-muted"
              }`}
            >
              {m}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowNote((v) => !v)}
            className="ml-auto inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl border border-line bg-card px-2.5 text-[11px] font-semibold text-muted"
          >
            Note
            {showNote ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        {showNote && (
          <input
            type="text"
            placeholder={t("expense.notePlaceholder")}
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            className="w-full rounded-2xl border border-line bg-card px-4 py-2.5 text-sm text-ink outline-none focus:border-brand"
          />
        )}

        {message && (
          <p className="rounded-xl bg-ok-bg px-3 py-2 text-xs text-ok">{message}</p>
        )}

        {/* Custom one-thumb numeric keypad */}
        <ThumbKeypad value={amount} onChange={setAmount} />

        {/* Big thumb-arc save button */}
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-brand text-sm font-bold text-white shadow-md transition hover:bg-brand-hover active:scale-[0.99] disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Check className="h-4.5 w-4.5" />}
          {t("expense.saveExpense")}
          {amount ? ` · ${displayAmount}` : ""}
        </button>
      </div>
    </BottomSheet>
  );
}
