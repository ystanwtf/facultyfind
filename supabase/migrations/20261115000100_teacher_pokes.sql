-- =============================================================
-- FacultyFind – teacher profiles, live poke delivery
-- Safe to run more than once in the Supabase SQL editor.
-- =============================================================

-- 1. Teacher profile, availability, schedule, request, and event tables.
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

create table if not exists public.faculty_availability (
  faculty_id uuid primary key references public.faculty (id) on delete cascade,
  status text not null check (status in ('available', 'unavailable')),
  start_time timestamptz not null default now(),
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);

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

-- 2. Keep a public teacher profile for every teacher auth account. This is
-- what lets a student choose a real faculty member and deliver a poke.
create or replace function public.sync_teacher_faculty_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  metadata jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  teacher_name text := nullif(btrim(coalesce(metadata ->> 'full_name', '')), '');
begin
  if lower(coalesce(metadata ->> 'account_type', '')) <> 'teacher' then
    return new;
  end if;

  insert into public.faculty (id, faculty_code, full_name, department, position, email, status)
  values (
    new.id,
    nullif(btrim(coalesce(metadata ->> 'faculty_id', '')), ''),
    coalesce(teacher_name, new.email, 'Teacher'),
    nullif(btrim(coalesce(metadata ->> 'department', '')), ''),
    nullif(btrim(coalesce(metadata ->> 'position', '')), ''),
    new.email,
    'active'
  )
  on conflict (id) do update set
    faculty_code = coalesce(excluded.faculty_code, public.faculty.faculty_code),
    full_name = coalesce(nullif(excluded.full_name, ''), public.faculty.full_name),
    department = coalesce(excluded.department, public.faculty.department),
    position = coalesce(excluded.position, public.faculty.position),
    email = coalesce(excluded.email, public.faculty.email);

  return new;
end;
$$;

drop trigger if exists sync_teacher_faculty_profile on auth.users;
create trigger sync_teacher_faculty_profile
after insert or update of raw_user_meta_data, email on auth.users
for each row execute function public.sync_teacher_faculty_profile();

-- Backfill teachers who were invited before this trigger existed.
insert into public.faculty (id, faculty_code, full_name, department, position, email, status)
select
  users.id,
  nullif(btrim(coalesce(users.raw_user_meta_data ->> 'faculty_id', '')), ''),
  coalesce(
    nullif(btrim(coalesce(users.raw_user_meta_data ->> 'full_name', '')), ''),
    users.email,
    'Teacher'
  ),
  nullif(btrim(coalesce(users.raw_user_meta_data ->> 'department', '')), ''),
  nullif(btrim(coalesce(users.raw_user_meta_data ->> 'position', '')), ''),
  users.email,
  'active'
from auth.users
where lower(coalesce(users.raw_user_meta_data ->> 'account_type', '')) = 'teacher'
on conflict (id) do update set
  faculty_code = coalesce(excluded.faculty_code, public.faculty.faculty_code),
  full_name = coalesce(nullif(excluded.full_name, ''), public.faculty.full_name),
  department = coalesce(excluded.department, public.faculty.department),
  position = coalesce(excluded.position, public.faculty.position),
  email = coalesce(excluded.email, public.faculty.email);

-- 3. Row-level security.
alter table public.faculty enable row level security;
alter table public.faculty_availability enable row level security;
alter table public.class_schedules enable row level security;
alter table public.poke_requests enable row level security;
alter table public.calendar_events enable row level security;

grant select, insert, update, delete on public.faculty, public.faculty_availability,
  public.class_schedules, public.poke_requests, public.calendar_events to authenticated;
grant all on public.faculty, public.faculty_availability, public.class_schedules,
  public.poke_requests, public.calendar_events to service_role;

drop policy if exists "faculty: read own" on public.faculty;
create policy "faculty: read own" on public.faculty for select to authenticated
  using (id = auth.uid());

drop policy if exists "availability: own" on public.faculty_availability;
create policy "availability: own" on public.faculty_availability for all to authenticated
  using (faculty_id = auth.uid()) with check (faculty_id = auth.uid());

drop policy if exists "availability: signed-in read" on public.faculty_availability;
create policy "availability: signed-in read" on public.faculty_availability for select to authenticated
  using (true);

drop policy if exists "classes: read own" on public.class_schedules;
create policy "classes: read own" on public.class_schedules for select to authenticated
  using (faculty_id = auth.uid());

drop policy if exists "classes: signed-in read" on public.class_schedules;
create policy "classes: signed-in read" on public.class_schedules for select to authenticated
  using (true);

drop policy if exists "requests: teacher reads own" on public.poke_requests;
create policy "requests: teacher reads own" on public.poke_requests for select to authenticated
  using (faculty_id = auth.uid() or student_id = auth.uid());

drop policy if exists "requests: teacher responds" on public.poke_requests;
create policy "requests: teacher responds" on public.poke_requests for update to authenticated
  using (faculty_id = auth.uid() and status = 'pending')
  with check (faculty_id = auth.uid() and status in ('confirmed', 'declined'));

drop policy if exists "requests: student creates" on public.poke_requests;
create policy "requests: student creates" on public.poke_requests for insert to authenticated
  with check (
    student_id = auth.uid()
    and status = 'pending'
    and lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'account_type', '')) = 'student'
  );

drop policy if exists "events: own" on public.calendar_events;
create policy "events: own" on public.calendar_events for all to authenticated
  using (faculty_id = auth.uid()) with check (faculty_id = auth.uid());

-- A safe read-only teacher directory for students. The base faculty table
-- stays private to the teacher who owns the row.
create or replace view public.faculty_directory as
select id, faculty_code, full_name, department, position, email, status
from public.faculty
where status = 'active';

revoke all on public.faculty_directory from anon, authenticated;
grant select on public.faculty_directory to authenticated;
grant select on public.faculty_directory to service_role;

-- 4. Fast lookup for the teacher inbox and a student's request history.
create index if not exists poke_requests_faculty_status_idx
  on public.poke_requests (faculty_id, status, created_at desc);
create index if not exists poke_requests_student_idx
  on public.poke_requests (student_id, created_at desc);

-- 5. Realtime is optional; polling in the screens is the fallback. Adding the
-- table to the publication makes a new poke appear immediately.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'poke_requests'
    )
  then
    alter publication supabase_realtime add table public.poke_requests;
  end if;
end;
$$;

-- 6. Unanswered requests are declined at 8:00 PM PH time.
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

-- Schedule with pg_cron if available:
-- select cron.schedule('auto-decline-pokes', '0 12 * * *', 'select public.auto_decline_expired_pokes()');
