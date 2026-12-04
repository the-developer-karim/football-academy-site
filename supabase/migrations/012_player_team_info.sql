-- 012_player_team_info.sql
-- A player sees his own team and who coaches it. profiles is only readable by its
-- owner (or the admin), so the coach's name comes through this small function.
-- Additive: one read-only function, no column, table or policy changed.

begin;

create or replace function public.team_coach_name(p_team uuid)
returns text
language sql
stable
security definer
set search_path = public
as $fn$
  select pr.full_name
    from public.teams t
    join public.profiles pr on pr.id = t.coach_id
   where t.id = p_team
$fn$;

grant execute on function public.team_coach_name(uuid) to authenticated;

commit;
