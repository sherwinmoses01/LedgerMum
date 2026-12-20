import en from "@/i18n/en.json";
import ta from "@/i18n/ta.json";
import type { Language } from "@/lib/types";

export function getServerDict(lang?: string | null) {
  return lang === "ta" ? ta : en;
}

export function formatTemplate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}
