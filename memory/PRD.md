# FitPWA — Product Requirements Document

**Last updated**: 2026-02-03

## Original problem statement
Build a mobile-first Fitness PWA with:
- Offline-first (IndexedDB = source of truth)
- Supabase for auth + backup sync (RLS enforced)
- 5 tabs: Dashboard, Library, History, Analytics, Profile
- Workout screen with fast set logging, rest timer, XP system
- Body map (front/back) with muscle heatmap
- AI rule-based suggested routine (same weekday last week)
- PWA with install prompt

## User choices (from ask_human)
- Design: Bold & energetic (WeightUp-inspired)
- Accent color: #22c55e green
- PWA install: yes
- Body metrics: height, chest, shoulder, bicep, belly, waist, hip, thigh, forearm
- Signup: disabled (credentials mailed); first login = onboarding
- Default exercises: comprehensive library pre-seeded (~55 exercises)
- Units: metric (kg, cm)
- AI routine: rule-based

## Architecture
- **Frontend**: React 19 + CRA + Tailwind + shadcn/ui + Dexie (IndexedDB) + Supabase JS + Framer Motion + @phosphor-icons/react + recharts
- **Auth/Sync**: Supabase (email/password + per-user RLS)
- **Backend**: FastAPI (minimal/unused; Supabase handles data)
- **PWA**: manifest.json + service worker (network-first + cache fallback)

## Implemented (2026-02-03)
### Core infrastructure
- IndexedDB schema (profile, exercises, routines, workouts, sets, body_metrics, rest_days, xp_log, sync_queue)
- Supabase client with persisted session
- AuthProvider with email/password login
- Sync engine (push queue → Supabase, pull all tables on login/reconnect)
- XP & Level system (10 levels, Rookie → Mythic)
- Seed library of ~55 default exercises across 8 muscle groups
- PWA manifest + service worker

### UI Screens
- **Login** — hero background, email+password, redirects to onboarding on first login
- **Onboarding** (3 steps) — name/goal → 10 body measurements → confirm
- **Dashboard** — Top bar with sync indicator, XP header with animated progress, 14-day calendar strip, active workout banner (conditional), today status card, body map (SVG front/back), progress snapshot, quick actions (Start/Rest), AI suggested routine (from last week same weekday), insights, weekly summary
- **Workout** — calendar strip, floating FAB + button, exercise picker modal with search+filter+multi-select, exercise blocks with inline sets table (warmup/main, reps/weight/distance/duration/steps), per-set completion toggle, rest timer overlay, Workout Done modal (note+time), Discard confirm
- **Library** — Tabs: Exercises (CRUD + muscle group pills + metrics selector) / Routines (create/edit/delete/start)
- **History** — Month calendar with colored dots (workout/rest/missed), day detail (sets, duration, volume, exercises, notes), Repeat (clone) and Export (image) actions
- **Analytics** — Range filter (W/M/3M/6M/Y), stats grid, volume bar chart, per-exercise progression line, body-metrics line per metric (9 metrics)
- **Profile** — Profile card, Measurements card (all 9 metrics), XP info with level ladder, Preferences, Account (logout + clear local data)

### Data flow
- All actions save to IndexedDB instantly (UI never waits)
- Sync queue enqueues every mutation
- Background push every 30s + on online + after local save
- RLS enforces per-user isolation server-side

## Setup required by user
1. Run `/app/supabase_setup.sql` in Supabase SQL Editor (creates tables + RLS)
2. Create test user via Supabase Dashboard → Authentication → Users

## Backlog (P1/P2)
- P1: XP gain floating toast attached to global state (currently only on dashboard rest day / workout done path)
- P1: Achievement PR detection (personal record) in insights
- P1: Install prompt button (beforeinstallprompt handler)
- P2: Exercise history hint ("Last: 5×85kg")
- P2: Routine quick assignment from history
- P2: Dark/light theme toggle (currently dark-only)
- P2: Haptic feedback on complete (navigator.vibrate)
- P2: Notifications / streak reminders

## Next tasks
- Test auth + dashboard render with a real Supabase user
- Add install prompt UI
- Verify sync round-trip after SQL setup
