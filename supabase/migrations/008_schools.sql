-- 008_schools.sql
-- A schools section for the academy: several schools under one academy, each with its own billing
-- mode, and existing teams and players attached to them.
--
-- This migration is additive on purpose. It does not touch roles, does not change a single existing
-- policy, and does not alter how coaches, parents, codes, attendance, reports or emails work. A
-- school is a label on a team or a player plus a settings row; nothing requires one to exist.

begin;

create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text not null default '',
  billing_mode text not null default 'parents' check (billing_mode in ('school', 'parents', 'both')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- a team belongs to at most one school; a player can be attached directly when they have no team
alter table public.teams   add column if not exists school_id uuid references public.schools(id) on delete set null;
alter table public.players add column if not exists school_id uuid references public.schools(id) on delete set null;

create index if not exists teams_school_idx   on public.teams (school_id);
create index if not exists players_school_idx on public.players (school_id);

alter table public.schools enable row level security;

-- the section is for the academy admin only
drop policy if exists schools_admin_all on public.schools;
create policy schools_admin_all on public.schools for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.schools to authenticated;
revoke all on public.schools from anon;

-- per-school numbers, computed from the tables that already exist.
-- A player counts for a school through their team, or through their own link when they have no team.
create or replace view public.school_overview with (security_invoker = true) as
with member as (
  select s.id as school_id, p.id as player_id
    from public.schools s
    join public.players p on p.school_id = s.id
                                    or (p.school_id is null
                                        and p.team_id in (select t.id from public.teams t where t.school_id = s.id))
)
select s.id as school_id,
       s.name,
       s.contact,
       s.billing_mode,
       s.active,
       s.created_at,
       (select count(*) from public.teams t where t.school_id = s.id) as teams,
       (select count(*) from member m where m.school_id = s.id) as players,
       (select count(*) from public.sessions se
         where se.team_id in (select t.id from public.teams t where t.school_id = s.id)) as sessions,
       (select count(*) from public.sessions se
         where se.starts_at > now()
           and se.team_id in (select t.id from public.teams t where t.school_id = s.id)) as upcoming,
       (select count(*) from public.attendance a join member m on m.player_id = a.player_id
         where m.school_id = s.id) as attendance_rows,
       (select count(*) from public.attendance a join member m on m.player_id = a.player_id
         where m.school_id = s.id and a.status = 'present') as present_rows,
       (select coalesce(sum(f.amount), 0) from public.fees f join member m on m.player_id = f.player_id
         where m.school_id = s.id and f.status = 'paid') as fees_paid,
       (select coalesce(sum(f.amount), 0) from public.fees f join member m on m.player_id = f.player_id
         where m.school_id = s.id and f.status = 'late') as fees_late
  from public.schools s;

grant select on public.school_overview to authenticated;
revoke all on public.school_overview from anon;

commit;
