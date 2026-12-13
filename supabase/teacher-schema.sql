-- =============================================================
-- FacultyFind – teacher screens schema
-- Run once in Supabase → SQL Editor. Safe to re-run.
-- If you already have some of these tables, compare the columns
-- and only add what is missing.
-- =============================================================

-- 1. Faculty profile (one row per teacher, id = auth user id)
create table if not exists public.faculty (
  id uuid primary key references auth.users (id) on delete cascade,
  faculty_code text unique,
  full_name text not null,
  department text,
  position text,
  email text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now()
);

-- 2. Manual availability (one row per teacher, upserted)
create table if not exists public.faculty_availability (
  faculty_id uuid primary key references public.faculty (id) on delete cascade,
  status text not null check (status in ('available', 'unavailable')),
  start_time timestamptz not null default now(),
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);

-- 3. Weekly class schedule (day_of_week: 0 = Sunday … 6 = Saturday)
create table if not exists public.class_schedules (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.faculty (id) on delete cascade,
  subject text not null,
  room text,
  section text,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null check (end_time > start_time)
);

-- 4. Poke requests from students
create table if not exists public.poke_requests (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.faculty (id) on delete cascade,
  student_id uuid references auth.users (id) on delete set null,
  student_name text not null,
  student_number text,
  course text,
  purpose text not null,
  message text,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'declined')),
  decline_reason text,
  responded_at timestamptz,
  created_at timestamptz not null default now()
);

-- 5. Calendar events
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.faculty (id) on delete cascade,
  title text not null,
  category text not null,
  event_date date not null,
  start_time time not null,
  end_time time not null check (end_time > start_time),
  location text,
  created_at timestamptz not null default now()
);

-- Access for the website (anon/authenticated keys)
grant select, insert, update, delete on public.faculty, public.faculty_availability,
  public.class_schedules, public.poke_requests, public.calendar_events to authenticated;
grant all on public.faculty, public.faculty_availability, public.class_schedules,
  public.poke_requests, public.calendar_events to service_role;

alter table public.faculty enable row level security;
alter table public.faculty_availability enable row level security;
alter table public.class_schedules enable row level security;
alter table public.poke_requests enable row level security;
alter table public.calendar_events enable row level security;

-- Teachers manage only their own rows
drop policy if exists "faculty: read own" on public.faculty;
create policy "faculty: read own" on public.faculty for select to authenticated using (id = auth.uid());

drop policy if exists "availability: own" on public.faculty_availability;
create policy "availability: own" on public.faculty_availability for all to authenticated
  using (faculty_id = auth.uid()) with check (faculty_id = auth.uid());

drop policy if exists "classes: read own" on public.class_schedules;
create policy "classes: read own" on public.class_schedules for select to authenticated using (faculty_id = auth.uid());

drop policy if exists "requests: teacher reads own" on public.poke_requests;
create policy "requests: teacher reads own" on public.poke_requests for select to authenticated
  using (faculty_id = auth.uid() or student_id = auth.uid());

drop policy if exists "requests: teacher responds" on public.poke_requests;
create policy "requests: teacher responds" on public.poke_requests for update to authenticated
  using (faculty_id = auth.uid() and status = 'pending')
  with check (faculty_id = auth.uid() and status in ('confirmed', 'declined'));

drop policy if exists "requests: student creates" on public.poke_requests;
create policy "requests: student creates" on public.poke_requests for insert to authenticated
  with check (student_id = auth.uid() and status = 'pending');

drop policy if exists "events: own" on public.calendar_events;
create policy "events: own" on public.calendar_events for all to authenticated
  using (faculty_id = auth.uid()) with check (faculty_id = auth.uid());

-- Students can see every teacher's availability and schedule (for faculty search)
drop policy if exists "availability: signed-in read" on public.faculty_availability;
create policy "availability: signed-in read" on public.faculty_availability for select to authenticated using (true);
drop policy if exists "classes: signed-in read" on public.class_schedules;
create policy "classes: signed-in read" on public.class_schedules for select to authenticated using (true);

-- =============================================================
-- Auto-decline: unanswered requests are declined at 8:00 PM PH time
-- on the submission date (requests sent after 8:00 PM get until
-- 8:00 PM the next day). The screens already show this; the job
-- below makes it permanent in the database.
-- =============================================================
create or replace function public.auto_decline_expired_pokes()
returns void language sql security definer set search_path = public as $$
  update public.poke_requests
     set status = 'declined', responded_at = now()
   where status = 'pending'
     and now() >= (
       case
         when (created_at at time zone 'Asia/Manila')::time >= time '20:00'
           then ((created_at at time zone 'Asia/Manila')::date + 1 + time '20:00')
         else ((created_at at time zone 'Asia/Manila')::date + time '20:00')
       end
     ) at time zone 'Asia/Manila';
$$;

-- Requires the pg_cron extension (Database → Extensions → pg_cron).
-- 12:00 UTC = 8:00 PM Philippine time. Uncomment to schedule:
-- select cron.schedule('auto-decline-pokes', '0 12 * * *', 'select public.auto_decline_expired_pokes()');
