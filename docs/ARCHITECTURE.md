# LedgerMum — Architecture & Data Model

## 1. Design Principle
**Every money number is computed deterministically in `lib/planner.ts`.**
AI (`lib/gemini.ts`) never calculates balances, safe spend, or savings projections — it only:
1. Phrases structured JSON findings generated in code (`lib/suggestions.ts`).
2. Categorises unresolved merchant strings in batches (`lib/categoriser.ts`).
3. Extracts candidate expense fields from bill photos (always user-confirmed before save).

## 2. Deterministic Planner Formulas

Let `asOf` come from `lib/clock.ts` (`profiles.demo_as_of` for demo users, current IST date for real users).

- **Day (default):**
  ```text
  safe_to_spend_today =
    (balance - bills_before_payday - goal_contrib_due - allowance_left) / days_to_payday
  ```
- **Month:**
  ```text
  left_until_payday =
    balance - bills_before_payday - goal_contrib_due - allowance_left
  ```
- **Year (rolling next 12 months):**
  ```text
  left_next_12_months =
    balance + income_12m - bills_12m - extra_classes_12m
    - allowance_12m - medical_buffer_12m - goals_12m
  ```
- **Status thresholds** (centralised in `lib/config.ts`):
  - `green`: daily available `>= 100%` of typical daily everyday spend (median of last 3 completed months using actual `daysInMonth`).
  - `amber`: `50%` to `< 100%`.
  - `red`: `< 50%` or forecast end balance falls below `safetyFloor` (`₹2,000`).

## 3. Security & Privacy Model (Supabase Postgres)
- **Strict Row Level Security** on all 17 tables in `public` using `TO authenticated` and `(select auth.uid()) = user_id` (or `id` on `profiles`), with explicit `USING` and `WITH CHECK` clauses on updates.
- **Server-only tables** (`google_connections`, `tts_cache`): RLS enabled with **zero policies** and `REVOKE ALL` from `anon`/`authenticated`.
- **Medical privacy by design:** only `kind`, `for_whom` (plain label), `amount`, `frequency`, and `renewal_date` are stored. Diagnoses are never collected or stored.
- **Secrets hygiene:** all third-party keys (`GEMINI_API_KEY`, `ELEVENLABS_API_KEY`, `GOOGLE_OAUTH_CLIENT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `DEMO_PASSWORD`) live exclusively in environment variables — never prefixed with `NEXT_PUBLIC_`.

## 4. API Surface Summary
- **Onboarding:** `/api/onboarding/{profile,children,income,bills,medical,allowance,balance-goals,statement}` (non-destructive bill merging by default).
- **Planning:** `/api/plan/{summary,calendar,what-if}`
- **Money data:** `/api/transactions`, `/api/transactions/[id]`, `/api/transactions/photo`, `/api/bills` (`GET`/`POST`/`PATCH`/`DELETE`), `/api/goals`
- **AI & Voice:** `/api/suggestions`, `/api/suggestions/[id]/{apply,dismiss}`, `/api/voice/{command,speak}`
- **Google:** `/api/google/{connect,callback,calendar/sync,sheets/export}`
- **Demo & System:** `/api/demo/{login,state,advance,reset,load-a2}`, `/api/calendar/ics`, `/api/export/csv`, `/api/household`, `/api/medical`, `/api/cron/daily`, `/api/health`, `/api/me`

## 5. One-Hand Operation Architecture (Snowball Twist)
- **State & Mirroring:** `lib/handedness.tsx` persists `hand` (`right` | `left`) and `reachMode` in `localStorage`, sets `data-hand` / `data-reach` on `<html>`, and provides safe `haptic()` feedback.
- **Component Ergonomics:**
  - `components/ThumbDock.tsx`: persistent bottom nav bar placing the Menu trigger on the user's dominant thumb edge.
  - `components/BottomSheet.tsx`: drag-to-dismiss (`dy > 90px`) bottom sheet replacing all centered modals and top-corner close buttons.
  - `components/ThumbKeypad.tsx`: custom bottom numeric keypad with quick rupee chips (`+₹50..+₹1000`).
  - `lib/toast.tsx`: 5.5s bottom Undo snackbar protecting against one-hand mistaps via `DELETE /api/transactions/[id]`.
