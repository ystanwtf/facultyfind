-- =============================================================
-- FacultyFind - administrator-owned class schedules
-- Safe to run more than once in the Supabase SQL editor.
-- =============================================================

-- The admin schedule screens only manage rows created through the admin
-- screens. Teacher/demo rows keep the default false value and stay out of the
-- administrator view.
alter table public.class_schedules
  add column if not exists created_by_admin boolean not null default false,
  add column if not exists created_by uuid references auth.users (id) on delete set null,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists class_schedules_admin_owner_idx
  on public.class_schedules (created_by_admin, faculty_id, day_of_week, start_time);

comment on column public.class_schedules.created_by_admin is
  'True only for schedules created through the administrator schedule screens.';
