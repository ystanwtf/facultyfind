-- =============================================================
-- FacultyFind – appointment requests share the poke inbox
-- Safe to run more than once in the Supabase SQL editor.
-- =============================================================

-- 1. Appointment requests use the existing request inbox. Poke rows keep the
-- default type so every existing screen continues to work unchanged.
alter table public.poke_requests
  add column if not exists request_type text not null default 'poke';

alter table public.poke_requests
  add column if not exists appointment_date date;

alter table public.poke_requests
  add column if not exists appointment_time time;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'poke_requests_request_type_check'
  ) then
    alter table public.poke_requests
      add constraint poke_requests_request_type_check
      check (request_type in ('poke', 'appointment'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'poke_requests_appointment_details_check'
  ) then
    alter table public.poke_requests
      add constraint poke_requests_appointment_details_check
      check (request_type <> 'appointment' or (appointment_date is not null and appointment_time is not null));
  end if;
end;
$$;

-- 2. Administrators can read every appointment so the dashboard totals and
-- faculty activity views use real requests instead of browser storage.
drop policy if exists "requests: admin reads all" on public.poke_requests;
create policy "requests: admin reads all" on public.poke_requests for select to authenticated
  using (
    lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'account_type', '')) in ('admin', 'administrator')
    or lower(coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) in ('admin', 'administrator')
    or lower(coalesce(auth.jwt() ->> 'email', '')) = 'christianpaul101720@gmail.com'
  );

-- 3. Appointment requests stay pending until the teacher responds. Only pokes
-- follow the 8:00 PM automatic decline rule.
create or replace function public.auto_decline_expired_pokes()
returns void language sql security definer set search_path = public as $$
  update public.poke_requests
     set status = 'declined', responded_at = now()
   where status = 'pending'
     and request_type = 'poke'
     and now() >= (
       case
         when (created_at at time zone 'Asia/Manila')::time >= time '20:00'
           then ((created_at at time zone 'Asia/Manila')::date + 1 + time '20:00')
           else ((created_at at time zone 'Asia/Manila')::date + time '20:00')
       end
     ) at time zone 'Asia/Manila';
$$;

-- 4. Fast lookups for the student appointment screens.
create index if not exists poke_requests_student_type_idx
  on public.poke_requests (student_id, request_type, created_at desc);

create index if not exists poke_requests_faculty_type_idx
  on public.poke_requests (faculty_id, request_type, created_at desc);
