// Per-user clock anchored in IST (+05:30).
// Real users get today's IST date; demo users get profiles.demo_as_of.

import { DEMO_CONFIG } from "./config.ts";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
export const DEMO_MIN_DATE = DEMO_CONFIG.minDate;
export const DEMO_MAX_DATE = DEMO_CONFIG.maxDate;

export function todayISTDateString(now: Date = new Date()): string {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return ist.toISOString().slice(0, 10);
}

export function getAppToday(profile?: { demo_as_of?: string | null } | null): string {
  if (profile?.demo_as_of) {
    return profile.demo_as_of.slice(0, 10);
  }
  return todayISTDateString();
}

export function endOfDayISTIso(dateStr: string): string {
  return `${dateStr}T23:59:59.999+05:30`;
}

export function noonISTIso(dateStr: string): string {
  return `${dateStr}T12:00:00+05:30`;
}

export function parseDateUTC(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, days: number): string {
  const d = parseDateUTC(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return formatDateUTC(d);
}

export function diffDays(fromDateStr: string, toDateStr: string): number {
  const ms = parseDateUTC(toDateStr).getTime() - parseDateUTC(fromDateStr).getTime();
  return Math.round(ms / 86_400_000);
}

export function clampDemoDate(dateStr: string): string {
  if (dateStr < DEMO_MIN_DATE) return DEMO_MIN_DATE;
  if (dateStr > DEMO_MAX_DATE) return DEMO_MAX_DATE;
  return dateStr;
}

export function daysInMonth(year: number, month1to12: number): number {
  return new Date(Date.UTC(year, month1to12, 0)).getUTCDate();
}

export function safeDateInMonth(year: number, month1to12: number, day: number): string {
  const clamped = Math.min(Math.max(1, day), daysInMonth(year, month1to12));
  return `${year}-${String(month1to12).padStart(2, "0")}-${String(clamped).padStart(2, "0")}`;
}

export function formatShortDate(dateStr: string, locale = "en-IN"): string {
  const d = parseDateUTC(dateStr);
  return d.toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function formatDisplayDate(dateStr: string, locale = "en-IN"): string {
  const d = parseDateUTC(dateStr);
  return d.toLocaleDateString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
