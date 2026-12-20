"use client";

import { createContext, useContext, useState, useEffect, useCallback } from "react";

export type HandPreference = "right" | "left";

interface HandContextValue {
  hand: HandPreference;
  setHand: (hand: HandPreference) => void;
  toggleHand: () => void;
  reachMode: boolean;
  setReachMode: (enabled: boolean) => void;
  toggleReachMode: () => void;
  haptic: (pattern?: number | number[]) => void;
}

const HandContext = createContext<HandContextValue>({
  hand: "right",
  setHand: () => {},
  toggleHand: () => {},
  reachMode: false,
  setReachMode: () => {},
  toggleReachMode: () => {},
  haptic: () => {},
});

export function HandProvider({ children }: { children: React.ReactNode }) {
  const [hand, setHandState] = useState<HandPreference>("right");
  const [reachMode, setReachModeState] = useState(false);

  useEffect(() => {
    try {
      const savedHand = window.localStorage.getItem("ledgermum_hand");
      if (savedHand === "left" || savedHand === "right") {
        setHandState(savedHand);
      }
      const savedReach = window.localStorage.getItem("ledgermum_reach");
      if (savedReach === "1") {
        setReachModeState(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.hand = hand;
      document.documentElement.dataset.reach = reachMode ? "on" : "off";
    }
  }, [hand, reachMode]);

  const haptic = useCallback((pattern: number | number[] = 10) => {
    try {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(pattern);
      }
    } catch {
      // ignore unsupported devices
    }
  }, []);

  const setHand = useCallback(
    (next: HandPreference) => {
      haptic(12);
      setHandState(next);
      try {
        window.localStorage.setItem("ledgermum_hand", next);
      } catch {
        // ignore
      }
    },
    [haptic]
  );

  const toggleHand = useCallback(() => {
    setHand(hand === "right" ? "left" : "right");
  }, [hand, setHand]);

  const setReachMode = useCallback(
    (enabled: boolean) => {
      haptic(10);
      setReachModeState(enabled);
      try {
        window.localStorage.setItem("ledgermum_reach", enabled ? "1" : "0");
      } catch {
        // ignore
      }
    },
    [haptic]
  );

  const toggleReachMode = useCallback(() => {
    setReachMode(!reachMode);
  }, [reachMode, setReachMode]);

  return (
    <HandContext.Provider
      value={{ hand, setHand, toggleHand, reachMode, setReachMode, toggleReachMode, haptic }}
    >
      {children}
    </HandContext.Provider>
  );
}

export function useHand() {
  return useContext(HandContext);
}
