# LedgerMum

**A calm, mobile-first money planner that turns messy bank history into one safe daily spending number for a single working mother.**

[![License: MIT](https://img.shields.io/badge/License-MIT-1b5e4a.svg)](./LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-15%20App%20Router-000000.svg)](https://nextjs.org/)
[![Supabase](https://img.shields.io/badge/Database-Supabase%20Postgres%20%2B%20RLS-3ecf8e.svg)](https://supabase.com/)
[![Deployed on Vercel](https://img.shields.io/badge/Deploy-Vercel%20Hobby-000000.svg)](https://ledgermum.vercel.app)

- **Live App:** https://ledgermum.vercel.app
- **Repository:** https://github.com/sherwinmoses01/LedgerMum
- **Team:** Team Raptors · The Fable Club Build

---

## 1. Problem & User

A single working mother managing a household on a fixed monthly salary rarely asks *"What was my pie-chart spend on dining last quarter?"* She asks one quiet question every morning:

> **"After rent, EMI, tuition, school fees, medical buffer, and a small amount for myself — how much can I safely spend today?"**

LedgerMum is designed around **Persona A2** (synthetic personal expenses dataset, Chennai): a single working mother juggling recurring monthly commitments, lumpy term-based school fees (March, June, November), extra classes, household expenses, and her own often-neglected personal allowance.

---

## 2. Core Features

- **Calm Home Screen:** Centered greeting, one big color-coded *"Safe to spend today"* number (`Comfortable` / `Tight` / `Over plan`), swipeable **Day (default) / Month / Year** switcher, and a `☰` menu drawer keeping Home serene.
- **Explainable Math (*"How is this calculated?"*):** Tapping the hero number shows the exact line-by-line deterministic formula behind it. **AI never invents or computes money numbers.**
- **8-Step Multi-Item Onboarding:** Real users start with empty forms (zero demo data leaked) and can add multiple children, extra classes, income sources, recurring bills (with due days, frequencies, and custom due months), medical buffers (privacy-by-design: no diagnoses ever stored), personal allowance, balance, and goals.
- **CSV Statement Auto-Detection:** Uploading a statement CSV detects recurring bills and income sources and populates them directly into the editable onboarding form for review.
- **Non-Destructive Editing:** Updating setup merges bills safely instead of wiping ones added later. Bills and allowance can also be added, edited, and deleted inline from **Your Plan**.
- **Voice Expense Logging & Spoken Daily Summary:** Powered by **ElevenLabs** (free plan with SHA-256 `tts_cache`, daily character cap, 10s recording limit, and automatic browser Web Speech API fallback). Always waits for confirmation before saving a voice-logged expense.
- **Bill-Photo Reading & Smart Daily Tips:** **Gemini 3.5 Flash-Lite** (free tier, server-side only) prefills expenses from bill photos, categorises unresolved merchants in batches, and turns code-computed findings into one friendly daily tip.
- **Google Calendar, `.ics`, & CSV/Sheets Export:** Optional OAuth sync plus **always-working** instant `.ics` bill-reminder download, 1-tap Google Calendar bill links, and CSV transaction export (zero OAuth required).
- **Bilingual UI (English & தமிழ்):** Connected end-to-end via `useT()` across screens, menus, date/INR formatting, voice recognition, spoken summaries, and AI suggestion templates.
- **Offline-Ready PWA:** Next.js `app/manifest.ts`, PNG/SVG icons (`192`, `512`, `svg`), and service worker (`public/sw.js`) caching the app shell and last plan response.
- **Demo Time Machine:** Per-user `profiles.demo_as_of` clock anchored at **2 Nov 2025** lets judges step forward (`+3 days`, `+7 days`, reset) and watch real spending catch up with the forecast.

---

## 3. Why Existing Tools Fall Short & What Is New

| Existing tools | Where they fall short | How LedgerMum differs |
|---|---|---|
| Expense trackers & bank apps | Show backward-looking totals and pie charts after money is already gone | Shows forward-looking **Day / Month / Year** safe-to-spend numbers before spending |
| Spreadsheets / budgeting templates | Require manual upkeep and fail on lumpy school fees and variable bills | Auto-detects recurring bills, estimates variable fees conservatively (highest prior payment), and protects medical buffer + personal allowance first |
| Generic AI finance chatbots | Hallucinate arithmetic and demand long typing | **Deterministic code** owns every calculation; **voice + Gemini** only lower input friction and explain verified numbers |

---

## 4. Hardest Combo Challenge (Dataset × User × Format)

Combining a **static historical dataset** (ending **30 Nov 2025**), a **time-poor single working mother**, and a **mobile-first PWA** creates three coupled problems:
1. A static CSV shows an empty future on today's real date. → **Solved with a per-user `demo_as_of` clock (`lib/clock.ts`)** anchored on `2025-11-02`, filtering queries strictly to transactions on or before that date while keeping later rows ready for the demo advance control.
2. Busy parents will not read dense dashboards or manually tag messy rows. → **Solved with one hero number on Home, a merchant-rule categoriser with Gemini fallback, and 10-second confirm-before-save voice logging.**
3. Free-tier quotas (Supabase 1-week pause, ElevenLabs 10k credits/month, Gemini rate limits) can break live mobile demos. → **Solved with a daily Vercel Cron keep-alive, SHA-256 `tts_cache`, daily char cap, one tip/day, and zero AI calls on Home load.**

---

## 5. Dataset Credit, Licence & Insights

- **Dataset:** Synthetic personal expenses dataset provided for **The Fable Club** event — persona **A2** (5,187 rows across synthetic accounts A1–A5, timestamps in IST `+05:30`, ending `2025-11-30`). *(Synthetic data only; no real PII or bank credentials. Event dataset licence: confirm/link the official organiser licence terms here.)*
- **Backup strategy:** Because Supabase Free has no automatic backups, the seed script (`scripts/seed.py`) and local CSV directory convention (`data/`) serve as reproducible backups.

### Verified Acceptance Numbers (Persona A2, as of `2025-11-02`)
All verified automatically by `npm run test:planner` ([tests/planner.test.ts](./tests/planner.test.ts)):

| Metric | Value | Notes |
|---|---|---|
| Balance on 2 Nov 2025 | **₹86,423.22** | After 1 Nov salary (₹58,000) and 2 Nov spends |
| Bills due before 1 Dec | **₹40,915.11** | Rent ₹14,000 · EMI ₹4,200 · Tuition ₹3,600 · SIP ₹1,000 · School fee est. ₹18,115.11 |
| Days to next payday (1 Dec) | **29** | Filtered strictly via `demo_as_of` |
| **Day view (safe to spend today)** | **₹1,466** | Green (`≥` typical daily spend of ₹1,040/day) |
| **Month view (until payday)** | **₹42,508** | After bills and ₹3,000 protected allowance |
| **Year view (next 12 months)** | **₹4,08,478** | **≈ ₹1,119/day** after 12× bills, 3× school fees, ₹36k allowance & ₹10k medical buffer |
| Forecast end-of-month balance | **₹15,348.11** | Actual 29 Nov balance in dataset: **₹11,307.07** |

### Key Insights from the Data
1. **Lumpy fee risk explains the forecast gap:** The school fee hit on 8 Nov at **₹22,796.15** — about **₹4,681** above the highest earlier fee (₹18,115.11). This single variable bill explains most of the gap between forecast (₹15,348) and reality (₹11,307), validating why LedgerMum labels variable fees as *"estimated"* and warns before due dates.
2. **Hidden spend in uncategorised rows:** In A2's raw data, 38 rows (~₹19,900) are marked *"Uncategorised"* despite obvious merchants (ride-hailing, metro, fuel). Rule-first categorisation cleans them immediately at zero AI cost.
3. **High-leverage swaps:** Quick-commerce orders (Blinkit/Zepto) vs local shops and cab trips vs public transit surface actionable monthly savings.

---

## 6. Format Fit (Why a Mobile-First PWA?)

A single working mother checks spending on her phone while commuting, buying vegetables, or paying school fees — not on a laptop spreadsheet. Delivering LedgerMum as an **installable mobile-first PWA** gives:
- One-thumb actions (`+ Add expense`, `🎤 Voice`, swipeable `Day / Month / Year`).
- App-store-free installation on Android and iOS (`Add to Home Screen`).
- Offline resilience: `public/sw.js` caches the app shell and last plan summary so the daily number remains visible on patchy networks.

---

## 7. How the Snowball Twist & Format Shaped the Design

### Snowball Twist: **One-Hand Operation** (*"Usable with one hand, start to finish."*)
A single working mother checks her spending while holding groceries, a child's hand, or a bus rail. Rather than patching a floating button onto a desktop-style app, we re-architected every single screen around **ThumbFirst™ One-Hand Architecture**:

| Ergonomic zone | What lives there | Why |
|---|---|---|
| **Top zone (passive display only)** | App wordmark, demo date pill, page titles | Never forces thumb stretching to top-left/top-right corners |
| **Comfort zone (middle)** | Hero number, swipeable `Day / Month / Year` switcher, scrollable content | Easy horizontal thumb swipe (`↔`) and generous tap cards |
| **Thumb arc (bottom 40%)** | Persistent `ThumbDock`, `+ Log`, `🎤 Voice`, `🔊 Listen`, sub-tabs, Search/Filter bar, Onboarding `Back / Next`, Login actions, Delete Confirm sheets | 100% of navigation and input sits within natural thumb reach (`≥44–56px` targets) |

**Key one-hand engineering features:**
- **Left / Right Handedness Mirroring (`lib/handedness.tsx`):** One-tap `L | R` switch on **Login**, inside **MenuDrawer**, and in **Profile & Settings** flips the `MenuDrawer` opening side, `ThumbDock` Menu trigger, Home action bar (`🔊` / `+ Log` / `🎤`), `BottomSheet` close buttons, and Onboarding `← Back / Next` bar to match the user's dominant thumb.
- **Reachability Pull-Down Mode (`Reach` toggle):** Shifts upper headers and lists down into comfortable thumb reach (`14vh` transform) on tall phones.
- **Custom One-Thumb Numeric Keypad (`components/ThumbKeypad.tsx`):** Inside **Add expense**, replaces awkward top-of-keyboard reaching with large bottom-aligned keys plus quick rupee chips (`+₹50`, `+₹100`, `+₹200`, `+₹500`, `+₹1000`) and category chips.
- **Swipe-Down-to-Dismiss Bottom Sheets (`components/BottomSheet.tsx`):** Every modal — *How is this calculated?*, *Add expense*, *Voice*, *Edit Bill*, *Add Child*, *Add Medical*, *Add Goal*, *Category Picker*, and *Delete Account confirmation* — is a drag-to-dismiss bottom sheet.
- **5-Second Undo Toast (`lib/toast.tsx`):** Mistaps happen with one hand; saving an expense (manual or voice) shows a bottom snackbar with one-tap **Undo** (`DELETE /api/transactions/[id]`).
- **Tactile Haptic Feedback:** Subtle `navigator.vibrate()` pulses on key thumb actions (safe no-op where unsupported).

- **Format influence:** Because the assigned format is a mobile-first installable PWA, Home focuses on one glanceable safe-to-spend number with offline caching (`public/sw.js` `v3`).
- **Evolution since Round 1:** Re-designed the entire UI around ThumbFirst™ one-hand operation, added handedness mirroring & Reach mode, built `ThumbDock`, `ThumbKeypad`, `BottomSheet`, and 5s Undo toast, added full CRUD bottom sheets for Bills/Kids/Medical/Allowance, added instant **Calendar `.ics` + 1-tap Google Calendar links** and **CSV export** (both work with zero OAuth), fixed EN/TA live refresh across screens, fixed `PlanChart` theme tokens/locale, and stopped unnecessary `/api/me` fetches on `/login`.

---

## 8. Architecture & Tech Stack

```mermaid
flowchart TD
    Phone["Mobile PWA (Next.js App Router + sw.js)"] -->|HTTPS + session cookie| API["Vercel Hobby: /api/* route handlers"]
    Phone -->|Google / Email Auth| Auth["Supabase Auth"]
    API -->|auth.uid() + RLS| DB["Supabase Postgres (17 tables)"]
    API -->|Server-only, structured JSON| Gemini["Gemini 3.5 Flash-Lite (free tier)"]
    API -->|SHA-256 cache + daily cap| Voice["ElevenLabs TTS/STT (free plan)"]
    API -->|Separate OAuth consent| Google["Google Calendar & Sheets APIs"]
    Cron["Vercel Cron (daily 03:00 UTC)"] -->|Keep-alive + 1 tip/day| API
```

| Layer | Choice |
|---|---|
| Framework & Language | Next.js 15 (App Router), TypeScript, React 19 |
| Styling & UI | Tailwind CSS v4 (`@theme` tokens), Lucide Icons, Recharts, TanStack Query |
| PWA | `app/manifest.ts`, `public/sw.js` (`v2`), `192` & `512` PNG + SVG icons |
| Hosting & Cron | Vercel Hobby + daily `/api/cron/daily` |
| Database & Auth | Supabase Postgres with strict `TO authenticated` RLS + Supabase Auth |
| AI | Gemini API (`gemini-3.5-flash-lite`) — tips wording, categorisation fallback, bill photo OCR |
| Voice | ElevenLabs (`eleven_flash_v2_5` / `scribe_v1`) + Web Speech API fallback |
| Integrations | Google Calendar API & Google Sheets API (optional user-triggered OAuth) |
| Seeding | Python + pandas (`scripts/seed.py`) |

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for the database schema, RLS security rules, and deterministic planner formulas.

---

## 9. Quick Start (Fresh Clone → Running in ≤ 10 Minutes)

### Prerequisites
- Node.js 20+ and npm
- A free [Supabase](https://supabase.com/) project (with `supabase/schema.sql` executed once in the SQL Editor)
- Optional: Gemini API key, ElevenLabs key, Google OAuth credentials (app works cleanly with graceful fallbacks without them)

### 1. Clone & install
```bash
git clone https://github.com/sherwinmoses01/LedgerMum.git
cd LedgerMum
npm install
```

### 2. Configure environment
```bash
cp .env.example .env.local
```
Fill in at minimum:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `DEMO_PASSWORD` (for one-click demo login)

### 3. Verify planner math & types
```bash
npm run test:planner   # Asserts Section 10 A2 numbers (Day ₹1,466 · Month ₹42,508 · Year ₹4,08,478)
npm run typecheck      # TypeScript strict check
npm run build          # Production build check
```

### 4. Run locally
```bash
npm run dev
```
Open http://localhost:3000.

### 5. Optional: Full CSV dataset seed
Place `accounts.csv` and `transactions.csv` inside `data/`, set `SUPABASE_SERVICE_ROLE_KEY` and `DEMO_PASSWORD`, and run:
```bash
python scripts/seed.py
```

---

## 10. Limitations & Next Steps

### Honest Limitations
- **Free-tier quotas:** Supabase Free pauses after 7 days of inactivity (mitigated by daily cron); no automatic DB backups (mitigated by `scripts/seed.py`).
- **Synthetic data only:** Gemini free-tier prompts may be used for model improvement, so only synthetic demo data should ever be sent on the free tier.
- **Google OAuth Testing mode:** Refresh tokens can expire after ~7 days until the app passes OAuth verification.
- **Voice fallback variance:** ElevenLabs free tier has 10,000 credits/month and low concurrency; browser speech fallback works reliably in English, while Tamil support varies by OS/browser.
- **Static demo end date:** The synthetic dataset ends on `2025-11-30`, so the demo clock caps at that date.

### Next Steps
- Integrate the live event twist directly into planner forecasts and decision prompts.
- Add real-time SMS/UPI notification parsing (opt-in, on-device) for zero-typing logging.
- Move to production custom SMTP + verified Google OAuth for unrestricted real-user onboarding.
- Add automated Playwright end-to-end tests covering onboarding, voice confirm flow, and demo advance.

---

## 11. Repository Structure

```text
LedgerMum/
├─ app/
│  ├─ (auth)/login/         Google, email, and one-click demo login
│  ├─ (app)/                Home, Plan (edit bills/allowance), Spend, Goals, Profile
│  ├─ onboarding/[step]/    8-step empty-by-default multi-item onboarding + CSV scan
│  ├─ api/                  Route handlers (plan, onboarding, txns, voice, google, cron, demo)
│  ├─ manifest.ts           PWA manifest
│  └─ globals.css           Tailwind v4 @theme design tokens
├─ components/              HeroNumber, ViewSwitcher, MenuDrawer, Sheets, PlanChart
├─ docs/                    ARCHITECTURE.md (data model, RLS, planner formulas)
├─ i18n/                    en.json, ta.json (connected via lib/i18n.tsx)
├─ lib/                     config.ts, planner.ts, clock.ts, recurring.ts, categoriser.ts,
│                           suggestions.ts, gemini.ts, elevenlabs.ts, google.ts, supabase/
├─ public/                  sw.js (v2), icons (192px, 512px PNG + SVG)
├─ scripts/                 seed.py (Python + pandas dataset loader)
├─ supabase/                schema.sql (17 tables, strict RLS, profile trigger)
├─ tests/                   planner.test.ts (deterministic acceptance suite)
├─ LICENSE                  MIT License
└─ vercel.json              Daily cron schedule
```

**Branch convention:** `main` stays clean and deployable; new changes use `feature/<name>`, `fix/<name>`, or `docs/<name>` branches with conventional commit prefixes (`feat:`, `fix:`, `docs:`, `chore:`).

---

## 12. Team Members

- **Team Raptors:**
  - `@sherwinmoses01`
  - `@nandinis0824-cse`
  - `@bhavana2504-cse`

---

## 13. Licence

Released under the [MIT License](./LICENSE).
