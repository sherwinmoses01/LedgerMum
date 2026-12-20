"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import en from "@/i18n/en.json";
import ta from "@/i18n/ta.json";
import type { Language } from "@/lib/types";

type Dict = typeof en;

const DICTS: Record<Language, Dict> = { en, ta };

function getByPath(obj: unknown, path: string): string {
  const parts = path.split(".");
  let cur: unknown = obj;
  for (const p of parts) {
    if (cur && typeof cur === "object" && p in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[p];
    } else {
      return path;
    }
  }
  return typeof cur === "string" ? cur : path;
}

export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

interface I18nContextValue {
  language: Language;
  locale: string;
  setLanguage: (lang: Language) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  language: "en",
  locale: "en-IN",
  setLanguage: () => {},
  t: (key, vars) => interpolate(getByPath(en, key), vars),
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("ledgermum_lang");
      if (saved === "ta" || saved === "en") setLanguageState(saved);
    } catch {
      // ignore storage errors
    }

    // Avoid firing an unauthenticated /api/me request on /login
    if (typeof window !== "undefined" && window.location.pathname.startsWith("/login")) {
      return;
    }

    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const lang = data?.profile?.language;
        if (lang === "ta" || lang === "en") {
          setLanguageState(lang);
          try {
            window.localStorage.setItem("ledgermum_lang", lang);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = language;
    }
  }, [language]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem("ledgermum_lang", lang);
    } catch {
      // ignore
    }
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      const raw = getByPath(DICTS[language], key);
      return interpolate(raw === key ? getByPath(en, key) : raw, vars);
    },
    [language]
  );

  const locale = language === "ta" ? "ta-IN" : "en-IN";

  return (
    <I18nContext.Provider value={{ language, locale, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useT() {
  return useContext(I18nContext);
}
