"use client";

import { useRef, useState } from "react";
import { X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useHand } from "@/lib/handedness";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  maxHeightClass?: string;
}

/**
 * Reusable one-hand bottom sheet with swipe-down-to-dismiss gesture and
 * dominant-thumb dismiss button positioned at the bottom-safe edge.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxHeightClass = "max-h-[88dvh]",
}: BottomSheetProps) {
  const { t } = useT();
  const { hand, haptic } = useHand();
  const [dragY, setDragY] = useState(0);
  const startYRef = useRef<number | null>(null);

  if (!open) return null;

  function onTouchStart(e: React.TouchEvent) {
    startYRef.current = e.touches[0].clientY;
  }

  function onTouchMove(e: React.TouchEvent) {
    if (startYRef.current === null) return;
    const dy = e.touches[0].clientY - startYRef.current;
    if (dy > 0) setDragY(dy);
  }

  function onTouchEnd() {
    if (dragY > 90) {
      haptic(8);
      setDragY(0);
      startYRef.current = null;
      onClose();
      return;
    }
    setDragY(0);
    startYRef.current = null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div
        className="fixed inset-0 bg-black/40 animate-fade-in"
        onClick={() => {
          haptic(6);
          onClose();
        }}
      />
      <div
        style={dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
        className={`animate-slide-up relative z-10 flex w-full max-w-[480px] flex-col rounded-t-[28px] bg-canvas shadow-2xl ${maxHeightClass} ${
          dragY > 0 ? "transition-none" : ""
        }`}
      >
        {/* Drag handle zone — easy swipe-down to dismiss */}
        <div
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          className="cursor-grab touch-none px-5 pt-3 pb-2"
        >
          <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-line-strong" />
          {(title || subtitle) && (
            <div
              className={`flex items-center justify-between border-b border-line pb-3 ${
                hand === "left" ? "flex-row-reverse text-right" : ""
              }`}
            >
              <div className="min-w-0">
                {title && <h2 className="text-base font-bold text-ink">{title}</h2>}
                {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={() => {
                  haptic(6);
                  onClose();
                }}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-card text-ink active:scale-95"
                aria-label={t("common.close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>

        <div className="overflow-y-auto px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-3">
          {children}
        </div>
      </div>
    </div>
  );
}
