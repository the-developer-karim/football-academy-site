-- 014_school_teachers.sql
-- School teachers: a person attached to a school (not an academy coach), paid either per session
-- (بالحصة) or on a contract (عقد), so the manager can see how many sessions each per-session
-- teacher has actually worked.
--
-- Two rules this migration is built around:
--   1. A session is attributed to a teacher on the session row itself (sessions.teacher_id), not
--      read through the team. A team can be moved to another teacher or coach, and the sessions a
--      teacher was paid for must not move with it.
--   2. A session counts for a teacher once attendance has been marked on it, not because its
--      scheduled time has passed.
--
-- Additive only: one new table, one nullable column on sessions, one admin-only function. No
-- existing column, policy or row is changed, and the coach side (attendance, QR, reports) keeps
-- working exactly as it does today.

begin;

create table if not exists public.school_teachers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  full_name text not null,
  contact text not null default '',
  pay_type text not null default 'per_session' check (pay_type in ('per_session', 'contract')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists school_teachers_school_idx on public.school_teachers (school_id);

-- who ran this session. Nullable: sessions that predate this, and sessions with no teacher, are
-- simply unattributed. Set by the admin when the session is created or corrected afterwards.
alter table public.sessions
  add column if not exists teacher_id uuid references public.school_teachers(id) on delete set null;

create index if not exists sessions_teacher_idx on public.sessions (teacher_id);

-- the teachers section is for the academy admin only, like schools themselves
alter table public.school_teachers enable row level security;

drop policy if exists school_teachers_admin_all on public.school_teachers;
create policy school_teachers_admin_all on public.school_teachers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.school_teachers to authenticated;
revoke all on public.school_teachers from anon;

-- Per-teacher numbers for one school, or for every school when p_school is null. Admin only.
-- sessions_worked follows the rule: a session counts once attendance has been marked on it.
create or replace function public.school_teachers_report(p_school uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v jsonb;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;

  select coalesce(jsonb_agg(to_jsonb(t) order by t.full_name), '[]'::jsonb) into v
    from (
      select st.id,
             st.school_id,
             st.full_name,
             st.contact,
             st.pay_type,
             st.active,
             st.created_at,
             (select count(*) from public.sessions s
               where s.teacher_id = st.id) as sessions_total,
             (select count(*) from public.sessions s
               where s.teacher_id = st.id
                 and exists (select 1 from public.attendance a where a.session_id = s.id)) as sessions_worked,
             (select count(*) from public.sessions s
               where s.teacher_id = st.id and s.starts_at > now()) as sessions_upcoming
        from public.school_teachers st
       where p_school is null or st.school_id = p_school
    ) t;

  return v;
end $fn$;

grant execute on function public.school_teachers_report(uuid) to authenticated;
revoke all on function public.school_teachers_report(uuid) from anon;

commit;
