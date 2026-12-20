"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FastForward,
  RotateCcw,
  Calendar,
  FileSpreadsheet,
  Download,
  LogOut,
  Trash2,
  Sparkles,
  CheckCircle2,
  Hand,
  ArrowDownToLine,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BottomSheet } from "@/components/BottomSheet";
import { ThumbDock } from "@/components/ThumbDock";
import { MenuDrawer } from "@/components/MenuDrawer";
import { formatDisplayDate } from "@/lib/clock";
import { DEMO_CONFIG } from "@/lib/config";
import { useT } from "@/lib/i18n";
import { useHand } from "@/lib/handedness";
import { useToast } from "@/lib/toast";
import type { Language } from "@/lib/types";

export default function ProfilePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t, language, setLanguage, locale } = useT();
  const { hand, setHand, reachMode, toggleReachMode, haptic } = useHand();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("google");
    if (q === "not_configured") {
      showToast({ text: t("profile.googleNotConnected"), tone: "warn" });
    } else if (q === "connected") {
      showToast({ text: t("profile.googleConnected") });
    } else if (q === "error" || q === "missing_token") {
      showToast({ text: t("common.errorGeneric"), tone: "danger" });
    }
  }, [showToast, t]);

  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: async () => (await fetch("/api/me")).json(),
  });

  async function switchLanguage(next: Language) {
    haptic(8);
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
    try {
      const res = await fetch(`/api/demo/advance?days=${days}`, { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        haptic(12);
        showToast({ text: formatDisplayDate(data.demoAsOf, locale) });
        await queryClient.invalidateQueries();
      } else {
        showToast({ text: data.error || t("common.errorGeneric"), tone: "danger" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function resetDemo() {
    setBusy(true);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        haptic(12);
        showToast({ text: formatDisplayDate(data.demoAsOf, locale) });
        await queryClient.invalidateQueries();
      }
    } finally {
      setBusy(false);
    }
  }

  async function loadDemo() {
    setBusy(true);
    try {
      const res = await fetch("/api/demo/load-a2", { method: "POST" });
      if (res.ok) {
        haptic(12);
        showToast({ text: t("profile.demoLoaded") });
        await queryClient.invalidateQueries();
      }
    } finally {
      setBusy(false);
    }
  }

  async function downloadCsvExport() {
    haptic(10);
    setBusy(true);
    try {
      const res = await fetch("/api/export/csv");
      if (!res.ok) {
        showToast({ text: t("common.errorGeneric"), tone: "danger" });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ledgermum-transactions.csv";
      a.click();
      URL.revokeObjectURL(url);
      showToast({ text: t("profile.exportCsvDone") });
    } finally {
      setBusy(false);
    }
  }

  async function exportSheets() {
    setBusy(true);
    try {
      const res = await fetch("/api/google/sheets/export", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (data.spreadsheetUrl) {
        window.open(data.spreadsheetUrl, "_blank");
        return;
      }
      // Graceful always-working CSV fallback when Google OAuth isn't configured
      await downloadCsvExport();
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    haptic(8);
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
        showToast({ text: d.error || t("common.errorGeneric"), tone: "danger" });
      }
    } finally {
      setBusy(false);
      setConfirmDeleteOpen(false);
    }
  }

  const profile = me?.profile;
  const googleConnected = Boolean(me?.googleConnected);

  return (
    <div className="min-h-dvh safe-pb-dock">
      <header className="px-5 pt-5 pb-3 text-center">
        <h1 className="text-lg font-extrabold text-ink">{t("profile.title")}</h1>
      </header>

      <main className="reach-target space-y-4 px-4">
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-sm font-bold text-ink">{profile?.name || me?.user?.email}</p>
          <p className="text-xs text-muted">{me?.user?.email}</p>
          {profile?.city && (
            <p className="mt-1 text-xs text-muted">
              {t("profile.city")}: {profile.city}
            </p>
          )}
        </div>

        {/* One-Hand Mode (Snowball Twist primary control!) */}
        <section className="space-y-3 rounded-2xl border border-ok-line bg-ok-bg/60 p-4">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold text-ink">
              <Hand className="h-4.5 w-4.5 text-brand" />
              {t("hand.title")}
            </p>
            <p className="mt-0.5 text-xs text-muted">{t("hand.desc")}</p>
          </div>
          <div className="flex gap-2">
            {(["left", "right"] as const).map((side) => (
              <button
                key={side}
                type="button"
                onClick={() => setHand(side)}
                className={`min-h-[46px] flex-1 rounded-xl border text-sm font-bold transition active:scale-95 ${
                  hand === side
                    ? "border-brand bg-brand text-white shadow-xs"
                    : "border-line bg-card text-ink"
                }`}
              >
                {t(`hand.${side}`)}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={toggleReachMode}
            className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-line bg-card px-3.5 text-left active:scale-[0.99]"
          >
            <div className="flex items-center gap-2.5">
              <ArrowDownToLine className="h-4 w-4 text-brand" />
              <div>
                <p className="text-xs font-bold text-ink">{t("hand.reachMode")}</p>
                <p className="text-[11px] text-muted">{t("hand.reachModeDesc")}</p>
              </div>
            </div>
            <span
              className={`h-6 w-11 rounded-full p-0.5 transition ${
                reachMode ? "bg-brand" : "bg-line-strong"
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow transition ${
                  reachMode ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </span>
          </button>
        </section>

        {/* Language Toggle */}
        <section className="rounded-2xl border border-line bg-card p-4">
          <p className="text-sm font-bold text-ink">{t("profile.language")}</p>
          <div className="mt-3 flex gap-2">
            {(["en", "ta"] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => switchLanguage(lang)}
                className={`min-h-[46px] flex-1 rounded-xl border text-sm font-bold transition active:scale-95 ${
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
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-brand text-xs font-bold text-white active:scale-95 disabled:opacity-50"
              >
                <FastForward className="h-4 w-4" /> {t("profile.advanceDays", { days })}
              </button>
            ))}
            <button
              type="button"
              onClick={resetDemo}
              disabled={busy || !profile?.is_demo}
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-line bg-card text-xs font-semibold text-ink active:scale-95 disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" /> {t("profile.resetDemo")}
            </button>
            <button
              type="button"
              onClick={loadDemo}
              disabled={busy}
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-ok-line bg-ok-bg text-xs font-bold text-ok active:scale-95"
            >
              <Sparkles className="h-4 w-4" /> {t("profile.reloadDemo")}
            </button>
          </div>
        </section>

        {/* Export & Google Services */}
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
            className="flex min-h-[46px] w-full items-center gap-3 rounded-xl border border-line px-3.5 text-xs font-semibold text-ink hover:bg-canvas active:scale-[0.99]"
          >
            <Calendar className="h-4 w-4 text-brand" />
            {t("profile.connectGoogle")}
          </a>
          <button
            type="button"
            onClick={exportSheets}
            disabled={busy}
            className="flex min-h-[46px] w-full items-center gap-3 rounded-xl border border-line px-3.5 text-xs font-semibold text-ink hover:bg-canvas active:scale-[0.99]"
          >
            <FileSpreadsheet className="h-4 w-4 text-ok" />
            {t("profile.exportSheets")}
          </button>
          <button
            type="button"
            onClick={downloadCsvExport}
            disabled={busy}
            className="flex min-h-[46px] w-full items-center gap-3 rounded-xl border border-line px-3.5 text-xs font-semibold text-ink hover:bg-canvas active:scale-[0.99]"
          >
            <Download className="h-4 w-4 text-brand" />
            {t("profile.exportCsv")}
          </button>
        </section>

        <section className="space-y-2.5">
          <button
            type="button"
            onClick={signOut}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-line bg-card text-sm font-semibold text-ink active:scale-[0.99]"
          >
            <LogOut className="h-4.5 w-4.5" /> {t("profile.signOut")}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            disabled={busy}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-danger-line bg-danger-bg text-sm font-semibold text-danger active:scale-[0.99]"
          >
            <Trash2 className="h-4.5 w-4.5" /> {t("profile.deleteData")}
          </button>
        </section>
      </main>

      <ThumbDock onOpenMenu={() => setMenuOpen(true)} />
      <Suspense fallback={null}>
        <MenuDrawer
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          userName={profile?.name}
          city={profile?.city}
        />
      </Suspense>

      {/* Bottom-anchored Delete Confirm Sheet (one-hand friendly!) */}
      <BottomSheet
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title={t("profile.deleteConfirmTitle")}
      >
        <p className="text-sm leading-relaxed text-muted">{t("profile.deleteConfirmDesc")}</p>
        <div className="mt-5 flex gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(false)}
            className="min-h-[50px] flex-1 rounded-2xl border border-line bg-card text-sm font-bold text-ink active:scale-95"
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            onClick={deleteAccount}
            disabled={busy}
            className="min-h-[50px] flex-1 rounded-2xl bg-danger text-sm font-bold text-white active:scale-95"
          >
            {t("common.confirm")}
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
