# LedgerMum — Money Planner for a Single Working Mother

Team Raptors · The Fable Club build · Persona **A2** (Chennai)

Every money number is computed deterministically in code (`lib/planner.ts`). AI only explains numbers that the code has already produced.

## Stack (Free Tier Only)
- **App framework:** Next.js (App Router) + TypeScript + Tailwind CSS + Recharts + TanStack Query
- **PWA:** `app/manifest.ts` + `public/sw.js` (caches app shell and last plan response offline)
- **Hosting:** Vercel Hobby (project: `ledgermum` / `prj_MvP6aeOLXCo8x1f9w5nMSMP8tJnP`)
- **Database & Auth:** Supabase Postgres + Auth + Row Level Security (project: `ledgermum` / `vtlpvzjhegmfabmfacad`, `ap-south-1`)
- **Daily Cron:** `vercel.json` → `/api/cron/daily` (keep-alive + one tip/day)
- **AI:** Gemini API free tier (`lib/gemini.ts`, server-side only)
- **Voice:** ElevenLabs free plan with SHA-256 `tts_cache`, daily character cap, and browser Web Speech fallback (`lib/elevenlabs.ts`)
- **Google Integrations:** Calendar reminders + Sheets export (`lib/google.ts`, separate OAuth consent)

## Verification
```bash
npm run test:planner   # Verifies Section 10 A2 acceptance numbers (Day ₹1,466 · Month ₹42,508 · Year ≈ ₹4.08 lakh)
npm run typecheck
npm run build
```

## Seeding Data (`scripts/seed.py`)
1. Drop `accounts.csv` and `transactions.csv` into `data/`.
2. Set `SUPABASE_SERVICE_ROLE_KEY` and `DEMO_PASSWORD`.
3. Run `python scripts/seed.py`.

Alternatively, sign in to the deployed app and tap **Load A2 Demo** to load the synthetic Chennai persona A2 timeline (`2025-11-02`) directly into your authenticated Supabase session via RLS.

## Environment Variables Needed in Vercel
Already configured:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `ELEVENLABS_TTS_MODEL`, `ELEVENLABS_STT_MODEL`, `ELEVENLABS_DAILY_CHAR_CAP`, `GEMINI_MODEL`

Add these secrets in the Vercel dashboard when ready:
- `SUPABASE_SERVICE_ROLE_KEY`
- `CRON_SECRET`
- `DEMO_PASSWORD`
- `GEMINI_API_KEY`
- `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`
- `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID_EN`, `ELEVENLABS_VOICE_ID_TA`
