"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogle() {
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

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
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
          router.push("/");
          router.refresh();
        } else {
          setMessage("Account created! Check your email to confirm, or sign in once confirmed.");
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
    <main className="flex min-h-dvh flex-col justify-between px-6 py-10">
      <div className="mt-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1b5e4a] text-2xl font-extrabold text-white shadow-md">
          ₹
        </div>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-[#17211c]">
          LedgerMum
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5d6963]">
          A calm daily, monthly, and yearly spending plan built for single working mothers.
        </p>
      </div>

      <div className="my-8 space-y-4">
        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="flex w-full items-center justify-center gap-3 rounded-2xl border border-[#eae4da] bg-white py-3.5 text-sm font-semibold text-[#17211c] shadow-sm transition hover:bg-[#f9f6f0] active:scale-[0.99]"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          Continue with Google
        </button>

        <div className="flex items-center gap-3 text-xs text-[#5d6963]">
          <span className="h-px flex-1 bg-[#eae4da]" />
          or with email
          <span className="h-px flex-1 bg-[#eae4da]" />
        </div>

        <form onSubmit={handleEmailAuth} className="space-y-3">
          <input
            type="email"
            required
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm outline-none focus:border-[#1b5e4a]"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Password (min 6 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-2xl border border-[#eae4da] bg-white px-4 py-3 text-sm outline-none focus:border-[#1b5e4a]"
          />

          {error && (
            <p className="rounded-xl bg-[#fff1f2] px-3 py-2 text-xs text-[#be123c]">{error}</p>
          )}
          {message && (
            <p className="rounded-xl bg-[#ecf8f3] px-3 py-2 text-xs text-[#0d7a56]">{message}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1b5e4a] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#154b3b] disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError(null);
            setMessage(null);
          }}
          className="w-full py-1 text-center text-xs font-medium text-[#5d6963] hover:text-[#17211c]"
        >
          {mode === "signin" ? "New to LedgerMum? Create an account" : "Already have an account? Sign in"}
        </button>

        <div className="rounded-2xl border border-[#eae4da] bg-[#f2ede4]/70 px-4 py-3 text-xs text-[#5d6963]">
          <p className="flex items-center gap-1.5 font-semibold text-[#17211c]">
            <Sparkles className="h-3.5 w-3.5 text-[#1b5e4a]" />
            Demo persona A2 (Chennai)
          </p>
          <p className="mt-1">
            After signing in, tap <strong>Load A2 Chennai Demo</strong> to explore the live
            2 Nov 2025 timeline (₹1,466 safe today, ₹42,508 month, ₹4.08 lakh year).
          </p>
        </div>
      </div>

      <p className="text-center text-[11px] text-[#5d6963]">
        Team Raptors · Every money number is calculated in code.
      </p>
    </main>
  );
}
