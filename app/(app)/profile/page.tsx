"use client";

import { useState } from "react";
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
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatDisplayDate } from "@/lib/clock";

export default function ProfilePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: async () => (await fetch("/api/me")).json(),
  });

  async function advanceDemo(days: number) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/demo/advance?days=${days}`, { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setMsg(`Demo clock moved to ${formatDisplayDate(data.demoAsOf)}.`);
        await queryClient.invalidateQueries();
      } else {
        setMsg(data.error || "Could not advance demo clock.");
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
        setMsg(`Demo clock reset to ${formatDisplayDate(data.demoAsOf)}.`);
        await queryClient.invalidateQueries();
      }
    } finally {
      setBusy(false);
    }
  }

  async function loadA2Demo() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/demo/load-a2", { method: "POST" });
      if (res.ok) {
        setMsg("Loaded A2 Chennai demo dataset at 2 Nov 2025.");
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
        setMsg("Exported! Opening Google Sheet...");
        window.open(data.spreadsheetUrl, "_blank");
      } else {
        setMsg(data.error || "Sheets export unavailable until Google OAuth is configured.");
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
    if (!confirm("Delete your LedgerMum account and all your data permanently?")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/me", { method: "DELETE" });
      if (res.ok) {
        router.push("/login");
      } else {
        const d = await res.json();
        setMsg(d.error || "Could not delete account.");
      }
    } finally {
      setBusy(false);
    }
  }

  const profile = me?.profile;

  return (
    <div className="min-h-dvh pb-10">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-[#eae4da] bg-[#faf8f4]/95 px-4 py-3 backdrop-blur">
        <Link
          href="/"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[#eae4da] bg-white"
        >
          <ArrowLeft className="h-4.5 w-4.5" />
        </Link>
        <h1 className="text-base font-bold text-[#17211c]">Profile &amp; Settings</h1>
      </header>

      <main className="space-y-4 px-4 py-4">
        <div className="rounded-2xl border border-[#eae4da] bg-white p-4">
          <p className="text-sm font-bold text-[#17211c]">{profile?.name || "Amma"}</p>
          <p className="text-xs text-[#5d6963]">{me?.user?.email}</p>
          <p className="mt-1 text-xs text-[#5d6963]">
            City: {profile?.city || "Chennai"} · Language: {profile?.language === "ta" ? "தமிழ்" : "English"}
          </p>
        </div>

        {msg && (
          <p className="rounded-xl bg-[#ecf8f3] px-3.5 py-2.5 text-xs font-medium text-[#0d7a56]">{msg}</p>
        )}

        {/* Demo Clock Controls (Section 10 & 21) */}
        <section className="rounded-2xl border border-[#eae4da] bg-white p-4 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-[#17211c]">Demo time machine (A2)</h2>
            <p className="text-xs text-[#5d6963]">
              Current date:{" "}
              <strong>{profile?.demo_as_of ? formatDisplayDate(profile.demo_as_of) : "Live today (IST)"}</strong>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => advanceDemo(3)}
              disabled={busy || !profile?.is_demo}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#1b5e4a] py-2.5 text-xs font-bold text-white disabled:opacity-50"
            >
              <FastForward className="h-3.5 w-3.5" /> +3 days
            </button>
            <button
              type="button"
              onClick={() => advanceDemo(7)}
              disabled={busy || !profile?.is_demo}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#f2ede4] py-2.5 text-xs font-bold text-[#17211c] disabled:opacity-50"
            >
              <FastForward className="h-3.5 w-3.5" /> +7 days
            </button>
            <button
              type="button"
              onClick={resetDemo}
              disabled={busy || !profile?.is_demo}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#eae4da] bg-white py-2.5 text-xs font-semibold text-[#17211c] disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset 2 Nov
            </button>
            <button
              type="button"
              onClick={loadA2Demo}
              disabled={busy}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#cfe7dc] bg-[#ecf8f3] py-2.5 text-xs font-bold text-[#0d7a56]"
            >
              <Sparkles className="h-3.5 w-3.5" /> Reload A2
            </button>
          </div>
        </section>

        {/* Google Services */}
        <section className="rounded-2xl border border-[#eae4da] bg-white p-4 space-y-2.5">
          <h2 className="text-sm font-bold text-[#17211c]">Google services</h2>
          <a
            href="/api/google/connect"
            className="flex w-full items-center gap-3 rounded-xl border border-[#eae4da] px-3.5 py-3 text-xs font-semibold text-[#17211c] hover:bg-[#faf8f4]"
          >
            <Calendar className="h-4 w-4 text-[#1b5e4a]" />
            Connect Google Calendar &amp; Sheets
          </a>
          <button
            type="button"
            onClick={exportSheets}
            disabled={busy}
            className="flex w-full items-center gap-3 rounded-xl border border-[#eae4da] px-3.5 py-3 text-xs font-semibold text-[#17211c] hover:bg-[#faf8f4]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#0d7a56]" />
            Export transactions to Google Sheet
          </button>
        </section>

        <section className="space-y-2">
          <button
            type="button"
            onClick={signOut}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#eae4da] bg-white py-3 text-sm font-semibold text-[#17211c]"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
          <button
            type="button"
            onClick={deleteAccount}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#fecdd3] bg-[#fff1f2] py-3 text-sm font-semibold text-[#be123c]"
          >
            <Trash2 className="h-4 w-4" /> Delete my data
          </button>
        </section>
      </main>
    </div>
  );
}
