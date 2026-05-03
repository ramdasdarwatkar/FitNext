-- FITPWA Supabase migration v2 — run ONCE in Supabase SQL Editor
-- Adds new columns introduced after initial release.

alter table public.profile add column if not exists dob date;
alter table public.profile add column if not exists experience_months integer default 0;

select 'FitPWA v2 schema migration applied ✔' as status;
