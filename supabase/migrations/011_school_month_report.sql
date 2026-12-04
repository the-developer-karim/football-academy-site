-- 011_school_month_report.sql
-- One month of a school's numbers, in one call: teams, players, sessions held, attendance
-- and the fees of that month. Admin only. Additive: reads the tables that already exist,
-- adds no column and changes no policy.

begin;

create or replace function public.school_month_report(p_school uuid, p_month date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_start timestamptz;
  v_end timestamptz;
  v_name text;
  v_teams jsonb;
  v_totals jsonb;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;

  select s.name into v_name from public.schools s where s.id = p_school;
  if v_name is null then raise exception 'school not found'; end if;

  v_start := date_trunc('month', p_month);
  v_end := v_start + interval '1 month';

  with mem as (
    select p.id as player_id, p.team_id
      from public.players p
     where p.school_id = p_school
        or (p.school_id is null
            and p.team_id in (select t.id from public.teams t where t.school_id = p_school))
  ),
  sess as (
    select s.id, s.team_id
      from public.sessions s
     where s.starts_at >= v_start and s.starts_at < v_end
       and s.team_id in (select t.id from public.teams t where t.school_id = p_school)
  ),
  att as (
    select a.player_id, a.status
      from public.attendance a
     where a.session_id in (select id from sess)
  ),
  fee as (
    select f.player_id, f.amount, f.status
      from public.fees f
     where f.period = v_start::date
       and f.player_id in (select player_id from mem)
  ),
  per_team as (
    select t.name as team,
           (select count(*) from mem m where m.team_id = t.id) as players,
           (select count(*) from sess s where s.team_id = t.id) as sessions,
           (select count(*) from att a join mem m on m.player_id = a.player_id
             where m.team_id = t.id and a.status in ('present', 'late')) as present,
           (select count(*) from att a join mem m on m.player_id = a.player_id
             where m.team_id = t.id and a.status = 'absent') as absent
      from public.teams t
     where t.school_id = p_school
  )
  select
    coalesce((select jsonb_agg(jsonb_build_object(
                'team', team, 'players', players, 'sessions', sessions,
                'present', present, 'absent', absent) order by team)
              from per_team), '[]'::jsonb),
    jsonb_build_object(
      'players',        (select count(*) from mem),
      'sessions',       (select count(*) from sess),
      'present',        (select count(*) from att where status in ('present', 'late')),
      'absent',         (select count(*) from att where status = 'absent'),
      'fees_count',     (select count(*) from fee),
      'fees_paid',      (select count(*) from fee where status = 'paid'),
      'fees_late',      (select count(*) from fee where status = 'late'),
      'paid_amount',    (select coalesce(sum(amount), 0) from fee where status = 'paid'),
      'late_amount',    (select coalesce(sum(amount), 0) from fee where status = 'late')
    )
  into v_teams, v_totals;

  return jsonb_build_object(
    'school', v_name,
    'month',  to_char(v_start, 'YYYY-MM'),
    'teams',  v_teams,
    'totals', v_totals
  );
end $fn$;

grant execute on function public.school_month_report(uuid, date) to authenticated;

commit;
