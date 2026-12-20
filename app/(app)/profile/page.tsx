"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  FastForward,
  RotateCcw,
  Calendar,
  FileSpreadsheet,
  LogOut,
  Trash2,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatDisplayDate } from "@/lib/clock";
import { DEMO_CONFIG } from "@/lib/config";
import { useT } from "@/lib/i18n";
import type { Language } from "@/lib/types";

export default function ProfilePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t, language, setLanguage, locale } = useT();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("google");
    if (q === "not_configured") {
      setMsg("Google OAuth isn't configured on the server yet. You can still export all bill reminders via Calendar (.ics) or 1-tap Google Calendar links on the Bills tab.");
    } else if (q === "connected") {
      setMsg("Google Calendar & Sheets connected!");
    } else if (q === "error" || q === "missing_token") {
      setMsg("Could not complete Google connection. Please try again.");
    }
  }, []);

  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: async () => (await fetch("/api/me")).json(),
  });

  async function switchLanguage(next: Language) {
    setLanguage(next);
    const name = me?.profile?.name || me?.user?.email?.split("@")[0] || "User";
    await fetch("/api/onboarding/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone: me?.profile?.phone ?? undefined,
        city: me?.profile?.city ?? undefined,
        language: next,
      }),
    });
    await queryClient.invalidateQueries();
  }

  async function advanceDemo(days: number) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/demo/advance?days=${days}`, { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setMsg(`${formatDisplayDate(data.demoAsOf, locale)}`);
        await queryClient.invalidateQueries();
      } else {
        setMsg(data.error || t("common.errorGeneric"));
      }
    } finally {
      setBusy(false);
    }
  }

  async function resetDemo() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setMsg(`${formatDisplayDate(data.demoAsOf, locale)}`);
        await queryClient.invalidateQueries();
      }
    } finally {
      setBusy(false);
    }
  }

  async function loadDemo() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/demo/load-a2", { method: "POST" });
      if (res.ok) {
        setMsg(t("profile.demoLoaded"));
        await queryClient.invalidateQueries();
      }
    } finally {
      setBusy(false);
    }
  }

  async function exportSheets() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/google/sheets/export", { method: "POST" });
      const data = await res.json();
      if (data.needsConnect) {
        window.location.href = "/api/google/connect";
        return;
      }
      if (data.spreadsheetUrl) {
        window.open(data.spreadsheetUrl, "_blank");
      } else {
        setMsg(data.error || t("common.errorGeneric"));
      }
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  async function deleteAccount() {
    setBusy(true);
    try {
      const res = await fetch("/api/me", { method: "DELETE" });
      if (res.ok) {
        router.push("/login");
      } else {
        const d = await res.json();
        setMsg(d.error || t("common.errorGeneric"));
      }
    } finally {
      setBusy(false);
      setConfirmDeleteOpen(false);
    }
  }

  const profile = me?.profile;
  const googleConnected = Boolean(me?.googleConnected);

  return (
    <div className="min-h-dvh pb-10">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-canvas/95 px-4 py-3 backdrop-blur">
        <Link
          href="/"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card"
        >
          <ArrowLeft className="h-4.5 w-4.5" />
        </Link>
        <h1 className="text-base font-bold text-ink">{t("profile.title")}</h1>
      </header>

      <main className="space-y-4 px-4 py-4">
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-sm font-bold text-ink">{profile?.name || me?.user?.email}</p>
          <p className="text-xs text-muted">{me?.user?.email}</p>
          {profile?.city && (
            <p className="mt-1 text-xs text-muted">
              {t("profile.city")}: {profile.city}
            </p>
          )}
        </div>

        {/* Language Toggle */}
        <section className="rounded-2xl border border-line bg-card p-4">
          <p className="text-sm font-bold text-ink">{t("profile.language")}</p>
          <div className="mt-3 flex gap-2">
            {(["en", "ta"] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => switchLanguage(lang)}
                className={`flex-1 rounded-xl border py-2.5 text-sm font-bold transition ${
                  language === lang
                    ? "border-brand bg-ok-bg text-brand"
                    : "border-line bg-canvas text-muted"
                }`}
              >
                {lang === "en" ? "English" : "தமிழ்"}
              </button>
            ))}
          </div>
        </section>

        {msg && (
          <p className="rounded-xl bg-ok-bg px-3.5 py-2.5 text-xs font-medium text-ok">{msg}</p>
        )}

        {/* Demo Clock Controls */}
        <section className="space-y-3 rounded-2xl border border-line bg-card p-4">
          <div>
            <h2 className="text-sm font-bold text-ink">{t("profile.demoTitle")}</h2>
            <p className="text-xs text-muted">
              {t("profile.currentDate")}:{" "}
              <strong>
                {profile?.demo_as_of
                  ? formatDisplayDate(profile.demo_as_of, locale)
                  : t("profile.liveToday")}
              </strong>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_CONFIG.advanceSteps.map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => advanceDemo(days)}
                disabled={busy || !profile?.is_demo}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-xs font-bold text-white disabled:opacity-50"
              >
                <FastForward className="h-3.5 w-3.5" /> {t("profile.advanceDays", { days })}
              </button>
            ))}
            <button
              type="button"
              onClick={resetDemo}
              disabled={busy || !profile?.is_demo}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-line bg-card py-2.5 text-xs font-semibold text-ink disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> {t("profile.resetDemo")}
            </button>
            <button
              type="button"
              onClick={loadDemo}
              disabled={busy}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-ok-line bg-ok-bg py-2.5 text-xs font-bold text-ok"
            >
              <Sparkles className="h-3.5 w-3.5" /> {t("profile.reloadDemo")}
            </button>
          </div>
        </section>

        {/* Google Services */}
        <section className="space-y-2.5 rounded-2xl border border-line bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">{t("profile.googleTitle")}</h2>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                googleConnected ? "bg-ok-bg text-ok" : "bg-surface text-muted"
              }`}
            >
              {googleConnected && <CheckCircle2 className="h-3 w-3" />}
              {googleConnected ? t("profile.googleConnected") : t("profile.googleNotConnected")}
            </span>
          </div>
          <a
            href="/api/google/connect"
            className="flex w-full items-center gap-3 rounded-xl border border-line px-3.5 py-3 text-xs font-semibold text-ink hover:bg-canvas"
          >
            <Calendar className="h-4 w-4 text-brand" />
            {t("profile.connectGoogle")}
          </a>
          <button
            type="button"
            onClick={exportSheets}
            disabled={busy}
            className="flex w-full items-center gap-3 rounded-xl border border-line px-3.5 py-3 text-xs font-semibold text-ink hover:bg-canvas"
          >
            <FileSpreadsheet className="h-4 w-4 text-ok" />
            {t("profile.exportSheets")}
          </button>
        </section>

        <section className="space-y-2">
          <button
            type="button"
            onClick={signOut}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-line bg-card py-3 text-sm font-semibold text-ink"
          >
            <LogOut className="h-4 w-4" /> {t("profile.signOut")}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-danger-line bg-danger-bg py-3 text-sm font-semibold text-danger"
          >
            <Trash2 className="h-4 w-4" /> {t("profile.deleteData")}
          </button>
        </section>
      </main>

      {/* In-app translated delete confirmation modal */}
      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5 animate-fade-in">
          <div className="w-full max-w-[360px] rounded-3xl bg-card p-5 shadow-2xl">
            <h2 className="text-base font-bold text-ink">{t("profile.deleteConfirmTitle")}</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              {t("profile.deleteConfirmDesc")}
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="flex-1 rounded-xl border border-line py-2.5 text-xs font-semibold text-ink"
              >
                {t("common.cancel")}
              </button>
              <button
                type="button"
                onClick={deleteAccount}
                disabled={busy}
                className="flex-1 rounded-xl bg-danger py-2.5 text-xs font-bold text-white"
              >
                {t("common.confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
