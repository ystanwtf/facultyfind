-- The original class_schedules table did not track creation time. Add it so
-- administrator schedule rows can be sorted and audited consistently.
alter table public.class_schedules
  add column if not exists created_at timestamptz not null default now();
