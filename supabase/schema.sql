-- LedgerMum (Team Raptors) — Supabase Postgres Schema
-- Follows Section 8 architecture + Supabase Postgres RLS best practices.

create extension if not exists pgcrypto;

-- 1. Profile (one row per auth user)
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text,
  phone       text,                       -- not verified
  language    text not null default 'en' check (language in ('en', 'ta')),
  city        text,
  is_demo     boolean not null default false,
  demo_as_of  date,                       -- null for real users (Section 10)
  onboarded   boolean not null default false,
  created_at  timestamptz not null default now()
);

-- 2. Household
create table if not exists public.children (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references public.profiles(id) on delete cascade,
  name      text not null,
  age       int check (age is null or (age >= 0 and age <= 30)),
  grade     text
);
create index if not exists idx_children_user on public.children (user_id);

create table if not exists public.extra_classes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  child_id    uuid not null references public.children(id) on delete cascade,
  class_type  text not null,
  amount      numeric(12,2) not null check (amount >= 0),
  frequency   text not null check (frequency in ('monthly','quarterly','yearly')),
  due_day     int check (due_day is null or (due_day >= 1 and due_day <= 31))
);
create index if not exists idx_extra_classes_user_child on public.extra_classes (user_id, child_id);

create table if not exists public.dependants (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references public.profiles(id) on delete cascade,
  label     text not null
);
create index if not exists idx_dependants_user on public.dependants (user_id);

-- 3. Money in
create table if not exists public.income_sources (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  label        text not null,
  amount       numeric(12,2) not null check (amount >= 0),
  credit_day   int not null default 1 check (credit_day >= 1 and credit_day <= 31),
  is_variable  boolean not null default false
);
create index if not exists idx_income_sources_user on public.income_sources (user_id);

-- 4. Fixed commitments
create table if not exists public.recurring_bills (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  label       text not null,
  category    text,
  amount      numeric(12,2) not null check (amount >= 0),
  is_estimate boolean not null default false,
  frequency   text not null default 'monthly' check (frequency in ('monthly','quarterly','yearly','custom')),
  due_day     int not null default 1 check (due_day >= 1 and due_day <= 31),
  due_months  int[],                      -- e.g. A2 school fees: {3,6,11}
  child_id    uuid references public.children(id) on delete set null,
  source      text not null default 'user' check (source in ('user','detected'))
);
create index if not exists idx_recurring_bills_user on public.recurring_bills (user_id);
create index if not exists idx_recurring_bills_child on public.recurring_bills (child_id);

create table if not exists public.medical_items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  kind          text not null check (kind in ('medicine','insurance','checkup','other')),
  for_whom      text not null,            -- plain label only, never a diagnosis
  amount        numeric(12,2) not null check (amount >= 0),
  frequency     text not null default 'monthly' check (frequency in ('monthly','quarterly','yearly','one_time')),
  renewal_date  date
);
create index if not exists idx_medical_items_user on public.medical_items (user_id);

-- 5. Her own money
create table if not exists public.allowances (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  monthly_amount numeric(12,2) not null default 0 check (monthly_amount >= 0),
  protected      boolean not null default true
);

-- 6. Accounts and transactions
create table if not exists public.accounts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  label           text not null,
  opening_balance numeric(14,2) not null default 0
);
create index if not exists idx_accounts_user on public.accounts (user_id);

create table if not exists public.transactions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  account_id    uuid references public.accounts(id) on delete set null,
  external_id   text,
  occurred_at   timestamptz not null,     -- seeded with +05:30 (IST)
  amount        numeric(12,2) not null check (amount > 0),
  direction     text not null check (direction in ('debit','credit')),
  mode          text,                     -- UPI | Card | Cash | NetBanking | AutoDebit
  merchant      text,
  category      text,
  subcategory   text,
  narration     text,
  balance_after numeric(14,2),
  source        text not null default 'import' check (source in ('import','manual','voice','photo')),
  unique (user_id, external_id)
);
create index if not exists idx_txn_user_time on public.transactions (user_id, occurred_at desc);
create index if not exists idx_txn_user_cat on public.transactions (user_id, category);
create index if not exists idx_txn_account on public.transactions (account_id);

-- 7. Goals
create table if not exists public.goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  label         text not null,
  target_amount numeric(14,2) not null check (target_amount > 0),
  saved_amount  numeric(14,2) not null default 0 check (saved_amount >= 0),
  target_date   date
);
create index if not exists idx_goals_user on public.goals (user_id);

-- 8. Suggestions
create table if not exists public.suggestions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  kind        text not null check (kind in ('leak','swap','warning','tip')),
  text        text not null,
  est_saving  numeric(12,2),
  status      text not null default 'new' check (status in ('new','applied','dismissed')),
  created_for date,
  created_at  timestamptz not null default now()
);
create index if not exists idx_suggestions_user_day on public.suggestions (user_id, created_for desc);

-- 9. Google connections (server-only: RLS on, NO policies)
create table if not exists public.google_connections (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  refresh_token  text not null,
  scopes         text,
  updated_at     timestamptz not null default now()
);

create table if not exists public.calendar_links (
  bill_id   uuid primary key references public.recurring_bills(id) on delete cascade,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  event_id  text not null
);
create index if not exists idx_calendar_links_user on public.calendar_links (user_id);

-- 10. Voice (protects free ElevenLabs credits)
create table if not exists public.voice_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  transcript  text,
  intent      text check (intent in ('log_expense','ask_question')),
  result_json jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists idx_voice_logs_user on public.voice_logs (user_id, created_at desc);

create table if not exists public.voice_usage (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  day         date not null,
  tts_chars   int not null default 0,
  stt_calls   int not null default 0,
  primary key (user_id, day)
);

-- Server-only TTS cache: RLS on, NO policies
create table if not exists public.tts_cache (
  text_hash  text primary key,
  language   text not null,
  audio      bytea not null,
  chars      int not null,
  created_at timestamptz not null default now()
);

-- =============================================================================
-- Row Level Security (strict TO authenticated + (select auth.uid()) pattern)
-- =============================================================================

alter table public.profiles enable row level security;
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "profiles_delete_own" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

do $$
declare
  tbl text;
  user_tables text[] := array[
    'children',
    'extra_classes',
    'dependants',
    'income_sources',
    'recurring_bills',
    'medical_items',
    'allowances',
    'accounts',
    'transactions',
    'goals',
    'suggestions',
    'calendar_links',
    'voice_logs',
    'voice_usage'
  ];
begin
  foreach tbl in array user_tables loop
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('drop policy if exists %I on public.%I;', tbl || '_select_own', tbl);
    execute format('drop policy if exists %I on public.%I;', tbl || '_insert_own', tbl);
    execute format('drop policy if exists %I on public.%I;', tbl || '_update_own', tbl);
    execute format('drop policy if exists %I on public.%I;', tbl || '_delete_own', tbl);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id);',
      tbl || '_select_own', tbl
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id);',
      tbl || '_insert_own', tbl
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);',
      tbl || '_update_own', tbl
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id);',
      tbl || '_delete_own', tbl
    );
  end loop;
end $$;

-- Server-only tables: RLS enabled, NO policies, explicit revoke
alter table public.google_connections enable row level security;
alter table public.tts_cache enable row level security;
revoke all on table public.google_connections from anon, authenticated;
revoke all on table public.tts_cache from anon, authenticated;

-- =============================================================================
-- Auto-create profile row for every new auth user
-- =============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
