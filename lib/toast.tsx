"use client";

import { createContext, useContext, useState, useCallback, useRef, useEffect } from "react";
import { RotateCcw, X } from "lucide-react";

export interface ToastMessage {
  id: number;
  text: string;
  undoLabel?: string;
  onUndo?: () => void | Promise<void>;
  tone?: "ok" | "warn" | "danger";
}

interface ToastContextValue {
  showToast: (opts: Omit<ToastMessage, "id">) => void;
  dismissToast: () => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
  dismissToast: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idRef = useRef(0);

  const dismissToast = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast(null);
  }, []);

  const showToast = useCallback(
    (opts: Omit<ToastMessage, "id">) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      const id = ++idRef.current;
      setToast({ ...opts, id });
      timerRef.current = setTimeout(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
      }, opts.onUndo ? 5500 : 3200);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const toneClass =
    toast?.tone === "danger"
      ? "bg-danger text-white"
      : toast?.tone === "warn"
      ? "bg-warn text-white"
      : "bg-ink text-white";

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-[60] flex justify-center px-4">
          <div
            role="status"
            aria-live="polite"
            className={`pointer-events-auto animate-slide-up flex w-full max-w-[448px] items-center justify-between gap-2 rounded-2xl px-4 py-3 text-sm font-medium shadow-xl ${toneClass}`}
          >
            <span className="min-w-0 flex-1 leading-snug">{toast.text}</span>
            <div className="flex shrink-0 items-center gap-1.5">
              {toast.onUndo && (
                <button
                  type="button"
                  onClick={async () => {
                    const fn = toast.onUndo;
                    dismissToast();
                    await fn?.();
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-white/20 px-3 py-1.5 text-xs font-bold text-white active:scale-95"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {toast.undoLabel || "Undo"}
                </button>
              )}
              <button
                type="button"
                onClick={dismissToast}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
