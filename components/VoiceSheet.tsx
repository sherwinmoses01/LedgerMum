"use client";

import { useState, useRef } from "react";
import { X, Mic, Square, Check, Loader2 } from "lucide-react";
import { CATEGORIES } from "@/lib/types";
import { UI_CONFIG } from "@/lib/config";
import { useT } from "@/lib/i18n";

interface ParsedVoice {
  transcript: string;
  intent: "log_expense" | "ask_question";
  amount?: number;
  category?: string;
  merchant?: string;
  answerText?: string | null;
}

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

  if (!open) return null;

  function applyResult(data: ParsedVoice) {
    setParsed(data);
    if (data.intent === "log_expense") {
      if (data.amount) setConfirmAmt(String(data.amount));
      if (data.category && CATEGORIES.includes(data.category as (typeof CATEGORIES)[number])) {
        setConfirmCat(data.category);
      }
    }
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
            setError(t("voice.sttFallback"));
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
        setParsed(null);
        onSaved();
        onClose();
      } else {
        setError(t("common.errorGeneric"));
      }
    } finally {
      setSaving(false);
    }
  }

  const examples = [t("voice.exampleLog"), t("voice.exampleQuestion")];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="fixed inset-0 bg-black/40 animate-fade-in" onClick={onClose} />
      <div className="animate-slide-up relative z-10 w-full max-w-[480px] rounded-t-[28px] bg-canvas px-5 pt-4 pb-8 shadow-2xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line-strong" />
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <h2 className="text-base font-bold text-ink">{t("voice.title")}</h2>
            <p className="text-xs text-muted">{t("voice.subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-card"
            aria-label={t("common.close")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center">
          <button
            type="button"
            onClick={recording ? stopRecording : startRecording}
            disabled={processing}
            className={`flex h-20 w-20 items-center justify-center rounded-full shadow-lg transition-all active:scale-95 ${
              recording
                ? "animate-pulse bg-danger text-white"
                : "bg-brand text-white hover:bg-brand-hover"
            }`}
            aria-label={recording ? t("voice.recording") : t("voice.tapToSpeak")}
          >
            {processing ? (
              <Loader2 className="h-8 w-8 animate-spin" />
            ) : recording ? (
              <Square className="h-7 w-7 fill-current" />
            ) : (
              <Mic className="h-8 w-8" />
            )}
          </button>
          <p className="mt-3 text-xs font-medium text-muted">
            {processing
              ? t("voice.processing")
              : recording
              ? t("voice.recording")
              : t("voice.tapToSpeak")}
          </p>
        </div>

        <div className="mt-5 flex gap-2">
          <input
            type="text"
            value={typedFallback}
            onChange={(e) => setTypedFallback(e.target.value)}
            placeholder={t("voice.typePlaceholder")}
            className="flex-1 rounded-2xl border border-line bg-card px-3.5 py-2.5 text-sm outline-none focus:border-brand"
          />
          <button
            type="button"
            onClick={() => typedFallback.trim() && sendTranscript(typedFallback)}
            className="rounded-2xl bg-surface px-4 py-2.5 text-xs font-bold text-ink"
          >
            {t("voice.parse")}
          </button>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {examples.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setTypedFallback(ex);
                sendTranscript(ex);
              }}
              className="rounded-full border border-line bg-card px-3 py-1 text-[11px] font-medium text-muted hover:text-ink"
            >
              {ex}
            </button>
          ))}
        </div>

        {error && (
          <p className="mt-3 rounded-xl bg-danger-bg px-3 py-2 text-xs text-danger">{error}</p>
        )}

        {parsed?.intent === "ask_question" && parsed.answerText && (
          <div className="mt-4 rounded-2xl border border-ok-line bg-ok-bg p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ok">
              {t("voice.answerTitle")}
            </p>
            <p className="mt-1 text-sm font-medium text-ink">{parsed.answerText}</p>
          </div>
        )}

        {parsed?.intent === "log_expense" && (
          <div className="mt-4 rounded-2xl border border-line bg-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              {t("voice.confirmTitle")}
            </p>
            <p className="mt-1 text-xs italic text-muted">&ldquo;{parsed.transcript}&rdquo;</p>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <input
                type="number"
                value={confirmAmt}
                onChange={(e) => setConfirmAmt(e.target.value)}
                className="tabular-nums rounded-xl border border-line px-3 py-2 text-base font-bold text-ink"
              />
              <select
                value={confirmCat}
                onChange={(e) => setConfirmCat(e.target.value)}
                className="rounded-xl border border-line px-2 py-2 text-xs font-medium text-ink"
              >
                {CATEGORIES.filter((c) => c !== "Salary").map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={confirmExpense}
              disabled={saving}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-bold text-white"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {t("voice.confirmSave")}
            </button>
          </div>
        )}

        <p className="mt-4 text-center text-[11px] text-muted">{t("home.voiceFooter")}</p>
      </div>
    </div>
  );
}
