-- FITPWA Supabase Setup
-- Run this in Supabase SQL Editor: Dashboard → SQL Editor → New Query → Paste → Run
-- This creates all tables, indexes, and Row Level Security policies for user isolation.

-- =========================
-- EXTENSIONS
-- =========================
create extension if not exists "pgcrypto";

-- =========================
-- PROFILE
-- =========================
create table if not exists public.profile (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text,
  goal_weight numeric,
  units text default 'metric',
  theme text default 'dark',
  xp integer default 0,
  last_workout_date date,
  last_activity_date date,
  onboarded boolean default false,
  updated_at timestamptz default now()
);
create index if not exists idx_profile_user on public.profile(user_id);

-- =========================
-- EXERCISES
-- =========================
create table if not exists public.exercises (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  muscle_group text not null,
  metrics jsonb default '["reps","weight"]',
  rest_seconds integer default 90,
  is_custom boolean default true,
  updated_at timestamptz default now()
);
create index if not exists idx_exercises_user on public.exercises(user_id);

-- =========================
-- ROUTINES
-- =========================
create table if not exists public.routines (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  exercise_ids jsonb default '[]',
  updated_at timestamptz default now()
);
create index if not exists idx_routines_user on public.routines(user_id);

-- =========================
-- WORKOUTS
-- =========================
create table if not exists public.workouts (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  start_time timestamptz,
  end_time timestamptz,
  note text,
  exercise_ids jsonb default '[]',
  completed boolean default false,
  duration_sec integer default 0,
  updated_at timestamptz default now()
);
create index if not exists idx_workouts_user on public.workouts(user_id);
create index if not exists idx_workouts_user_date on public.workouts(user_id, date);

-- =========================
-- SETS
-- =========================
create table if not exists public.sets (
  id uuid primary key,
  workout_id uuid not null,
  exercise_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  set_number integer,
  reps numeric,
  weight numeric,
  distance numeric,
  duration numeric,
  steps numeric,
  type text default 'main',
  completed boolean default false,
  updated_at timestamptz default now()
);
create index if not exists idx_sets_user on public.sets(user_id);
create index if not exists idx_sets_workout on public.sets(workout_id);

-- =========================
-- BODY METRICS
-- =========================
create table if not exists public.body_metrics (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  weight numeric,
  height numeric,
  chest numeric,
  shoulder numeric,
  bicep numeric,
  belly numeric,
  waist numeric,
  hip numeric,
  thigh numeric,
  forearm numeric,
  updated_at timestamptz default now()
);
create index if not exists idx_metrics_user on public.body_metrics(user_id);

-- =========================
-- REST DAYS
-- =========================
create table if not exists public.rest_days (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  updated_at timestamptz default now()
);
create index if not exists idx_rest_user on public.rest_days(user_id);

-- =========================
-- XP LOG
-- =========================
create table if not exists public.xp_log (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date,
  delta integer,
  reason text,
  updated_at timestamptz default now()
);
create index if not exists idx_xp_user on public.xp_log(user_id);

-- =========================
-- ENABLE ROW LEVEL SECURITY
-- =========================
alter table public.profile enable row level security;
alter table public.exercises enable row level security;
alter table public.routines enable row level security;
alter table public.workouts enable row level security;
alter table public.sets enable row level security;
alter table public.body_metrics enable row level security;
alter table public.rest_days enable row level security;
alter table public.xp_log enable row level security;

-- =========================
-- RLS POLICIES (per-user isolation)
-- =========================
-- Helper: drops & recreates policies idempotently
do $$
declare tbl text;
begin
  for tbl in select unnest(array['profile','exercises','routines','workouts','sets','body_metrics','rest_days','xp_log']) loop
    execute format('drop policy if exists "own_rows_select" on public.%I', tbl);
    execute format('drop policy if exists "own_rows_insert" on public.%I', tbl);
    execute format('drop policy if exists "own_rows_update" on public.%I', tbl);
    execute format('drop policy if exists "own_rows_delete" on public.%I', tbl);
    execute format('create policy "own_rows_select" on public.%I for select using (auth.uid() = user_id)', tbl);
    execute format('create policy "own_rows_insert" on public.%I for insert with check (auth.uid() = user_id)', tbl);
    execute format('create policy "own_rows_update" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', tbl);
    execute format('create policy "own_rows_delete" on public.%I for delete using (auth.uid() = user_id)', tbl);
  end loop;
end $$;

-- =========================
-- DONE
-- =========================
select 'FitPWA schema ready ✔' as status;
