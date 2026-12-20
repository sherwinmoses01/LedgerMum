"use client";

import { useState, useRef } from "react";
import { X, Mic, Square, Check, Loader2 } from "lucide-react";
import { CATEGORIES } from "@/lib/types";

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
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [typedFallback, setTypedFallback] = useState("");
  const [parsed, setParsed] = useState<ParsedVoice | null>(null);
  const [confirmAmt, setConfirmAmt] = useState("");
  const [confirmCat, setConfirmCat] = useState("Vegetables & Dairy");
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
        setError(data.error || "Could not process voice command.");
        return;
      }
      applyResult(data);
    } catch {
      setError("Network error processing voice.");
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
      setError("Voice input isn't supported here — type your command below (e.g. 'Spent ₹120 on vegetables').");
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
    recognition.lang = "en-IN";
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
      setError("Could not capture speech — try typing below.");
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
        stream.getTracks().forEach((t) => t.stop());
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
            setError("ElevenLabs STT unavailable on this key — tap mic again to use browser voice or type below.");
            return;
          }
          if (!res.ok) {
            setError(data.error || "Could not transcribe audio.");
            return;
          }
          applyResult(data);
        } catch {
          setError("Could not reach voice server.");
        } finally {
          setProcessing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      // 10s cap protects ElevenLabs free credits (Section 15)
      timerRef.current = setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 10_000);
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
      setError("Please enter a valid amount.");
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
          mode: "UPI",
          source: "voice",
        }),
      });
      if (res.ok) {
        setParsed(null);
        onSaved();
        onClose();
      } else {
        setError("Could not save expense.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="fixed inset-0 bg-black/40 animate-fade-in" onClick={onClose} />
      <div className="animate-slide-up relative z-10 w-full max-w-[480px] rounded-t-[28px] bg-[#faf8f4] px-5 pt-4 pb-8 shadow-2xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#d6cfc2]" />
        <div className="flex items-center justify-between border-b border-[#eae4da] pb-3">
          <div>
            <h2 className="text-base font-bold text-[#17211c]">Voice command</h2>
            <p className="text-xs text-[#5d6963]">Max 10s · &ldquo;Spent ₹120 on vegetables&rdquo;</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#eae4da] bg-white"
            aria-label="Close"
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
                ? "bg-[#be123c] text-white animate-pulse"
                : "bg-[#1b5e4a] text-white hover:bg-[#154b3b]"
            }`}
            aria-label={recording ? "Stop recording" : "Start recording"}
          >
            {processing ? (
              <Loader2 className="h-8 w-8 animate-spin" />
            ) : recording ? (
              <Square className="h-7 w-7 fill-current" />
            ) : (
              <Mic className="h-8 w-8" />
            )}
          </button>
          <p className="mt-3 text-xs font-medium text-[#5d6963]">
            {processing ? "Listening & understanding..." : recording ? "Recording... tap to stop" : "Tap to speak"}
          </p>
        </div>

        {/* Quick demo / fallback input */}
        <div className="mt-5 flex gap-2">
          <input
            type="text"
            value={typedFallback}
            onChange={(e) => setTypedFallback(e.target.value)}
            placeholder="Or type: Spent ₹120 on vegetables"
            className="flex-1 rounded-2xl border border-[#eae4da] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#1b5e4a]"
          />
          <button
            type="button"
            onClick={() => typedFallback.trim() && sendTranscript(typedFallback)}
            className="rounded-2xl bg-[#f2ede4] px-4 py-2.5 text-xs font-bold text-[#17211c]"
          >
            Parse
          </button>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {["Spent ₹120 on vegetables", "How much did I spend on groceries this week?"].map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setTypedFallback(ex);
                sendTranscript(ex);
              }}
              className="rounded-full border border-[#eae4da] bg-white px-3 py-1 text-[11px] font-medium text-[#5d6963] hover:text-[#17211c]"
            >
              {ex}
            </button>
          ))}
        </div>

        {error && (
          <p className="mt-3 rounded-xl bg-[#fff1f2] px-3 py-2 text-xs text-[#be123c]">{error}</p>
        )}

        {parsed?.intent === "ask_question" && parsed.answerText && (
          <div className="mt-4 rounded-2xl border border-[#cfe7dc] bg-[#ecf8f3] p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#0d7a56]">Answer from your data</p>
            <p className="mt-1 text-sm font-medium text-[#17211c]">{parsed.answerText}</p>
          </div>
        )}

        {parsed?.intent === "log_expense" && (
          <div className="mt-4 rounded-2xl border border-[#eae4da] bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5d6963]">
              Confirm before saving
            </p>
            <p className="mt-1 text-xs italic text-[#5d6963]">&ldquo;{parsed.transcript}&rdquo;</p>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <input
                type="number"
                value={confirmAmt}
                onChange={(e) => setConfirmAmt(e.target.value)}
                className="tabular-nums rounded-xl border border-[#eae4da] px-3 py-2 text-base font-bold text-[#17211c]"
              />
              <select
                value={confirmCat}
                onChange={(e) => setConfirmCat(e.target.value)}
                className="rounded-xl border border-[#eae4da] px-2 py-2 text-xs font-medium text-[#17211c]"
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
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#1b5e4a] py-3 text-sm font-bold text-white"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Confirm &amp; save
            </button>
          </div>
        )}

        <p className="mt-4 text-center text-[11px] text-[#5d6963]">Voice by ElevenLabs</p>
      </div>
    </div>
  );
}
