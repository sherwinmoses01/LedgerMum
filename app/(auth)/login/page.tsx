"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles, Hand } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/lib/i18n";
import { useHand } from "@/lib/handedness";

export default function LoginPage() {
  const router = useRouter();
  const { t, language, setLanguage } = useT();
  const { hand, setHand, haptic } = useHand();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogle() {
    haptic(8);
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) setError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    haptic(12);
    setError(null);
    setMessage(null);
    setDemoLoading(true);
    try {
      const res = await fetch("/api/demo/login", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || t("auth.demoError"));
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError(t("auth.demoError"));
    } finally {
      setDemoLoading(false);
    }
  }

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    haptic(10);
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const supabase = createClient();
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) {
          setError(error.message);
          return;
        }
        if (data.session) {
          router.push("/onboarding/1");
          router.refresh();
        } else {
          setMessage(t("auth.signUpCheckEmail"));
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          setError(error.message);
          return;
        }
        router.push("/");
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col justify-between px-5 pt-12 pb-[calc(env(safe-area-inset-bottom)+20px)]">
      {/* Passive brand header in upper zone */}
      <div className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-brand text-3xl font-extrabold text-white shadow-md">
          ₹
        </div>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-ink">
          {t("appName")}
        </h1>
        <p className="mx-auto mt-2 max-w-[280px] text-sm leading-relaxed text-muted">
          {t("tagline")}
        </p>
      </div>

      {/* ALL interactive auth controls anchored comfortably inside the bottom thumb arc */}
      <div className="mt-auto space-y-3.5 pt-8">
        {/* Instant One-Click Demo Login */}
        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={demoLoading || loading}
          className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-brand bg-ok-bg text-sm font-bold text-brand shadow-xs transition active:scale-[0.99] disabled:opacity-60"
        >
          {demoLoading ? <Loader2 className="h-4.5 w-4.5 animate-spin" /> : <Sparkles className="h-4.5 w-4.5" />}
          {t("auth.demoButton")}
        </button>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading || demoLoading}
          className="flex min-h-[52px] w-full items-center justify-center gap-3 rounded-2xl border border-line bg-card text-sm font-semibold text-ink shadow-xs transition active:scale-[0.99]"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
          {t("auth.google")}
        </button>

        <div className="flex items-center gap-3 text-xs text-muted">
          <span className="h-px flex-1 bg-line" />
          {t("auth.orEmail")}
          <span className="h-px flex-1 bg-line" />
        </div>

        <form onSubmit={handleEmailAuth} className="space-y-2.5">
          <input
            type="email"
            required
            placeholder={t("auth.emailPlaceholder")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-h-[48px] w-full rounded-2xl border border-line bg-card px-4 text-sm outline-none focus:border-brand"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder={t("auth.passwordPlaceholder")}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-[48px] w-full rounded-2xl border border-line bg-card px-4 text-sm outline-none focus:border-brand"
          />

          {error && (
            <p className="rounded-xl bg-danger-bg px-3 py-2 text-xs text-danger">{error}</p>
          )}
          {message && (
            <p className="rounded-xl bg-ok-bg px-3 py-2 text-xs text-ok">{message}</p>
          )}

          <button
            type="submit"
            disabled={loading || demoLoading}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-brand text-sm font-bold text-white shadow-sm transition hover:bg-brand-hover active:scale-[0.99] disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "signin" ? t("auth.signIn") : t("auth.signUp")}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError(null);
            setMessage(null);
          }}
          className="min-h-[40px] w-full text-center text-xs font-semibold text-muted hover:text-ink"
        >
          {mode === "signin" ? t("auth.switchToSignUp") : t("auth.switchToSignIn")}
        </button>

        {/* Bottom quick toggles: Handedness + Language right at thumb edge */}
        <div className="flex items-center gap-2 pt-1">
          <div className="flex flex-1 rounded-xl border border-line bg-surface p-0.5">
            {(["left", "right"] as const).map((side) => (
              <button
                key={side}
                type="button"
                onClick={() => setHand(side)}
                className={`flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg text-[11px] font-bold ${
                  hand === side ? "bg-card text-brand shadow-xs" : "text-muted"
                }`}
              >
                <Hand className="h-3 w-3" /> {side === "left" ? "L" : "R"}
              </button>
            ))}
          </div>
          <div className="flex flex-1 rounded-xl border border-line bg-surface p-0.5">
            {(["en", "ta"] as const).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => {
                  haptic(6);
                  setLanguage(lang);
                }}
                className={`min-h-[36px] flex-1 rounded-lg text-[11px] font-bold ${
                  language === lang ? "bg-card text-brand shadow-xs" : "text-muted"
                }`}
              >
                {lang === "en" ? "EN" : "தமிழ்"}
              </button>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
