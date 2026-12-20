"use client";

import { useState, useRef } from "react";
import { Mic, Square, Check, Loader2 } from "lucide-react";
import { BottomSheet } from "./BottomSheet";
import { CATEGORIES, formatINR } from "@/lib/types";
import { UI_CONFIG } from "@/lib/config";
import { useT } from "@/lib/i18n";
import { useHand } from "@/lib/handedness";
import { useToast } from "@/lib/toast";

interface ParsedVoice {
  transcript: string;
  intent: "log_expense" | "ask_question";
  amount?: number;
  category?: string;
  merchant?: string;
  answerText?: string | null;
}

const CONFIRM_CATS = [
  "Vegetables & Dairy",
  "Groceries",
  "Quick Commerce",
  "Transport",
  "Fuel",
  "Dining & Snacks",
  "Medical",
  "Education",
  "Utilities",
  "Other",
] as const;

export function VoiceSheet({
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
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [typedFallback, setTypedFallback] = useState("");
  const [parsed, setParsed] = useState<ParsedVoice | null>(null);
  const [confirmAmt, setConfirmAmt] = useState("");
  const [confirmCat, setConfirmCat] = useState("Groceries");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function applyResult(data: ParsedVoice) {
    setParsed(data);
    if (data.intent === "log_expense") {
      if (data.amount) setConfirmAmt(String(data.amount));
      if (data.category && CATEGORIES.includes(data.category as (typeof CATEGORIES)[number])) {
        setConfirmCat(data.category);
      }
    }
    haptic(12);
  }

  async function sendTranscript(transcript: string) {
    setProcessing(true);
    setError(null);
    try {
      const res = await fetch("/api/voice/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t("common.errorGeneric"));
        return;
      }
      applyResult(data);
    } catch {
      setError(t("common.errorGeneric"));
    } finally {
      setProcessing(false);
    }
  }

  function startBrowserSpeechFallback() {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setError(t("voice.unsupported"));
      return;
    }

    const recognition = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    recognition.lang = locale;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setRecording(true);
    setError(null);
    haptic(15);

    recognition.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript;
      if (text) sendTranscript(text);
    };
    recognition.onerror = () => {
      setRecording(false);
      setError(t("voice.unsupported"));
    };
    recognition.onend = () => setRecording(false);
    recognition.start();
  }

  async function startRecording() {
    setParsed(null);
    setError(null);
    haptic(15);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      startBrowserSpeechFallback();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (timerRef.current) clearTimeout(timerRef.current);
        setRecording(false);
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setProcessing(true);
        try {
          const form = new FormData();
          form.append("audio", blob, "command.webm");
          const res = await fetch("/api/voice/command", { method: "POST", body: form });
          const data = await res.json();
          if (data.fallback) {
            setProcessing(false);
            startBrowserSpeechFallback();
            return;
          }
          if (!res.ok) {
            setError(data.error || t("common.errorGeneric"));
            return;
          }
          applyResult(data);
        } catch {
          setError(t("common.errorGeneric"));
        } finally {
          setProcessing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      timerRef.current = setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, UI_CONFIG.maxVoiceRecordingMs);
    } catch {
      startBrowserSpeechFallback();
    }
  }

  function stopRecording() {
    haptic(10);
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  }

  async function confirmExpense() {
    const num = Number(confirmAmt);
    if (!Number.isFinite(num) || num <= 0) {
      setError(t("expense.invalidAmount"));
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: num,
          direction: "debit",
          category: confirmCat,
          merchant: parsed?.merchant || confirmCat,
          narration: parsed?.transcript,
          mode: UI_CONFIG.paymentModes[0],
          source: "voice",
        }),
      });
      if (res.ok) {
        const saved = await res.json();
        const createdId: string | undefined = saved?.transaction?.id;
        haptic(15);
        setParsed(null);
        onSaved();
        onClose();
        showToast({
          text: t("expense.savedToast", {
            amount: formatINR(num, { locale }),
            category: confirmCat,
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
      } else {
        setError(t("common.errorGeneric"));
      }
    } finally {
      setSaving(false);
    }
  }

  const examples = [t("voice.exampleLog"), t("voice.exampleQuestion")];

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t("voice.title")}
      subtitle={t("voice.subtitle")}
    >
      <div className="space-y-4">
        {error && (
          <p className="rounded-xl bg-danger-bg px-3 py-2 text-xs text-danger">{error}</p>
        )}

        {parsed?.intent === "ask_question" && parsed.answerText && (
          <div className="rounded-2xl border border-ok-line bg-ok-bg p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ok">
              {t("voice.answerTitle")}
            </p>
            <p className="mt-1 text-sm font-medium text-ink">{parsed.answerText}</p>
          </div>
        )}

        {parsed?.intent === "log_expense" && (
          <div className="space-y-3 rounded-2xl border border-line bg-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              {t("voice.confirmTitle")}
            </p>
            <p className="text-xs italic text-muted">&ldquo;{parsed.transcript}&rdquo;</p>
            <input
              type="number"
              inputMode="decimal"
              value={confirmAmt}
              onChange={(e) => setConfirmAmt(e.target.value)}
              className="tabular-nums w-full rounded-xl border border-line px-3 py-2.5 text-xl font-bold text-ink"
            />
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {CONFIRM_CATS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    haptic(6);
                    setConfirmCat(c);
                  }}
                  className={`min-h-[36px] shrink-0 rounded-full px-3 text-xs font-semibold ${
                    confirmCat === c ? "bg-brand text-white" : "bg-surface text-muted"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={confirmExpense}
              disabled={saving}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-brand text-sm font-bold text-white active:scale-[0.99]"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {t("voice.confirmSave")}
            </button>
          </div>
        )}

        {/* Quick example chips (easy one-thumb demos!) */}
        <div className="flex flex-col gap-1.5">
          {examples.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                haptic(8);
                setTypedFallback(ex);
                sendTranscript(ex);
              }}
              className="min-h-[42px] w-full rounded-2xl border border-line bg-card px-4 text-left text-xs font-semibold text-ink active:scale-[0.99]"
            >
              &ldquo;{ex}&rdquo;
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={typedFallback}
            onChange={(e) => setTypedFallback(e.target.value)}
            placeholder={t("voice.typePlaceholder")}
            className="min-h-[46px] flex-1 rounded-2xl border border-line bg-card px-3.5 text-sm outline-none focus:border-brand"
          />
          <button
            type="button"
            onClick={() => typedFallback.trim() && sendTranscript(typedFallback)}
            className="min-h-[46px] rounded-2xl bg-surface px-4 text-xs font-bold text-ink active:scale-95"
          >
            {t("voice.parse")}
          </button>
        </div>

        {/* Giant bottom-anchored thumb mic orb */}
        <div className="flex flex-col items-center pt-1">
          <button
            type="button"
            onClick={recording ? stopRecording : startRecording}
            disabled={processing}
            className={`flex h-24 w-24 items-center justify-center rounded-full shadow-xl transition-all active:scale-95 ${
              recording
                ? "animate-pulse bg-danger text-white ring-8 ring-danger/20"
                : "bg-brand text-white hover:bg-brand-hover ring-8 ring-ok-bg"
            }`}
            aria-label={recording ? t("voice.recording") : t("voice.tapToSpeak")}
          >
            {processing ? (
              <Loader2 className="h-9 w-9 animate-spin" />
            ) : recording ? (
              <Square className="h-8 w-8 fill-current" />
            ) : (
              <Mic className="h-9 w-9" />
            )}
          </button>
          <p className="mt-3 text-xs font-semibold text-muted">
            {processing
              ? t("voice.processing")
              : recording
              ? t("voice.recording")
              : t("voice.tapToSpeak")}
          </p>
        </div>

        <p className="text-center text-[11px] text-muted">{t("home.voiceFooter")}</p>
      </div>
    </BottomSheet>
  );
}
