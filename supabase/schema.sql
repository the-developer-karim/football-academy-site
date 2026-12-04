-- Al-Basheer Football Academy: schema + Row Level Security
-- Paste into Supabase: SQL Editor > New query > Run. Safe to run once on an empty project.
-- Roles: player, parent, coach, admin. Deny by default: every table has RLS on.

create extension if not exists pgcrypto;

-- ---------- tables ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('player','parent','coach','admin')),
  full_name text not null default '',
  contact text not null default '',
  approved boolean not null default true,   -- coaches start unapproved
  created_at timestamptz not null default now()
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  coach_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  team_id uuid references public.teams(id) on delete set null,
  full_name text not null,
  position text not null default '',
  birth_year int check (birth_year between 1990 and 2030),
  jersey_no int check (jersey_no between 0 and 99),
  created_at timestamptz not null default now()
);

create table public.parent_players (
  parent_id uuid not null references public.profiles(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  primary key (parent_id, player_id)
);

create table public.invite_codes (
  code text primary key,
  player_id uuid not null references public.players(id) on delete cascade,
  for_role text not null check (for_role in ('parent','player')),
  expires_at timestamptz not null default now() + interval '14 days',
  used_by uuid references public.profiles(id),
  used_at timestamptz
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  starts_at timestamptz not null,
  pitch text not null default ''
);

create table public.attendance (
  session_id uuid not null references public.sessions(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  status text not null check (status in ('present','absent','late')),
  primary key (session_id, player_id)
);

create table public.fees (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  period date not null,                       -- first day of the month
  amount numeric(10,2) not null check (amount >= 0),
  status text not null check (status in ('paid','late')),
  paid_at timestamptz,
  unique (player_id, period)
);

create table public.coach_notes (            -- phase 2
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  coach_id uuid not null references public.profiles(id) on delete cascade,
  note text not null,
  created_at timestamptz not null default now()
);

create index on public.players (team_id);
create index on public.sessions (team_id, starts_at);
create index on public.attendance (player_id);
create index on public.fees (player_id);
create index on public.parent_players (player_id);

-- ---------- helper functions (security definer, so policies do not recurse) ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_coach_of_team(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from teams tm join profiles p on p.id = tm.coach_id
    where tm.id = t and tm.coach_id = auth.uid() and p.role = 'coach' and p.approved
  );
$$;

-- can the current user see this player at all?
create or replace function public.can_see_player(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin()
    or exists (select 1 from players pl where pl.id = pid and pl.profile_id = auth.uid())
    or exists (select 1 from parent_players pp where pp.player_id = pid and pp.parent_id = auth.uid())
    or exists (select 1 from players pl where pl.id = pid and pl.team_id is not null
               and public.is_coach_of_team(pl.team_id));
$$;

create or replace function public.can_see_team(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin()
    or public.is_coach_of_team(tid)
    or exists (select 1 from players pl where pl.team_id = tid and pl.profile_id = auth.uid())
    or exists (select 1 from players pl join parent_players pp on pp.player_id = pl.id
               where pl.team_id = tid and pp.parent_id = auth.uid());
$$;

create or replace function public.coach_of_player(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from players pl where pl.id = pid and pl.team_id is not null
                 and public.is_coach_of_team(pl.team_id));
$$;

-- ---------- signup: the role comes from here, never from the client alone ----------
-- The site sends role in signup metadata. Only 'player' and 'parent' are accepted as-is.
-- 'coach' creates an UNAPPROVED coach (no access until an admin approves). 'admin' is never accepted.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role', 'parent');
begin
  if r not in ('player','parent','coach') then r := 'parent'; end if;
  insert into profiles (id, role, full_name, contact, approved)
  values (new.id, r,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          coalesce(new.email, ''),
          r <> 'coach');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- redeem an invite code (the only way a parent/player is linked) ----------
create or replace function public.redeem_invite(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv invite_codes; me profiles;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'not signed in'; end if;
  select * into inv from invite_codes where code = p_code for update;
  if inv.code is null or inv.used_by is not null or inv.expires_at < now() then
    raise exception 'invalid or expired code';
  end if;
  if inv.for_role <> me.role then raise exception 'code is for another account type'; end if;
  if me.role = 'parent' then
    insert into parent_players (parent_id, player_id) values (me.id, inv.player_id)
      on conflict do nothing;
  elsif me.role = 'player' then
    update players set profile_id = me.id where id = inv.player_id and profile_id is null;
    if not found then raise exception 'player already linked'; end if;
  else
    raise exception 'code not usable by this account type';
  end if;
  update invite_codes set used_by = me.id, used_at = now() where code = p_code;
  return inv.player_id;
end $$;

-- ---------- Row Level Security ----------
alter table public.profiles      enable row level security;
alter table public.teams         enable row level security;
alter table public.players       enable row level security;
alter table public.parent_players enable row level security;
alter table public.invite_codes  enable row level security;
alter table public.sessions      enable row level security;
alter table public.attendance    enable row level security;
alter table public.fees          enable row level security;
alter table public.coach_notes   enable row level security;

-- profiles: see your own; admin sees all. Users may edit only name/contact (column grant below).
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_admin_all on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- teams
create policy teams_select on public.teams for select to authenticated
  using (public.can_see_team(id));
create policy teams_admin_write on public.teams for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- players: read if it is you, your child, your team (coach), or admin. Writes: admin only.
create policy players_select on public.players for select to authenticated
  using (public.can_see_player(id));
create policy players_admin_write on public.players for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- parent_players: see your own links. Created only by redeem_invite() or admin.
create policy pp_select on public.parent_players for select to authenticated
  using (parent_id = auth.uid() or public.is_admin());
create policy pp_admin_write on public.parent_players for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- invite codes: admin, or the approved coach of that player's team (create + see). Nobody else.
create policy invites_select on public.invite_codes for select to authenticated
  using (public.is_admin() or public.coach_of_player(player_id));
create policy invites_insert on public.invite_codes for insert to authenticated
  with check (public.is_admin() or public.coach_of_player(player_id));
create policy invites_admin_all on public.invite_codes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- sessions: visible to team members/parents/coach; coach of the team or admin may write.
create policy sessions_select on public.sessions for select to authenticated
  using (public.can_see_team(team_id));
create policy sessions_write on public.sessions for all to authenticated
  using (public.is_admin() or public.is_coach_of_team(team_id))
  with check (public.is_admin() or public.is_coach_of_team(team_id));

-- attendance: read follows the player; the team's coach or admin may write.
create policy attendance_select on public.attendance for select to authenticated
  using (public.can_see_player(player_id));
create policy attendance_write on public.attendance for all to authenticated
  using (public.is_admin() or public.coach_of_player(player_id))
  with check (public.is_admin() or public.coach_of_player(player_id));

-- fees: read follows the player (coach can read own team); admin only writes.
create policy fees_select on public.fees for select to authenticated
  using (public.can_see_player(player_id));
create policy fees_admin_write on public.fees for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- coach notes (phase 2): only the coach of that player's team (own notes) and admin.
create policy notes_select on public.coach_notes for select to authenticated
  using (public.is_admin() or (coach_id = auth.uid() and public.coach_of_player(player_id)));
create policy notes_insert on public.coach_notes for insert to authenticated
  with check (coach_id = auth.uid() and public.coach_of_player(player_id));
create policy notes_admin_all on public.coach_notes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- privileges: nothing for anonymous visitors; users cannot change role/approved ----------
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;
revoke update on public.profiles from authenticated;
grant update (full_name, contact) on public.profiles to authenticated;
grant execute on function public.redeem_invite(text) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------- attendance stats (respects the caller's RLS) ----------
create or replace view public.player_attendance_stats with (security_invoker = true) as
select p.id as player_id,
       count(a.session_id) filter (where a.status in ('present','late')) as attended,
       count(a.session_id) as total,
       case when count(a.session_id) = 0 then 0
            else round(100.0 * count(a.session_id) filter (where a.status in ('present','late'))
                       / count(a.session_id)) end as percent
from public.players p
left join public.attendance a on a.player_id = p.id
group by p.id;
grant select on public.player_attendance_stats to authenticated;

-- ---------- make yourself admin (run ONCE after you sign up on the site) ----------
-- update public.profiles set role = 'admin', approved = true where contact = 'YOUR-EMAIL-HERE';
