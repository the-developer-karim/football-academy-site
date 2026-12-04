-- 013_dynamic_player_qr.sql
-- A player's check-in code rotates about once a minute and is signed on the server,
-- so a screenshot of it dies quickly and a teammate cannot use it.
--
-- Additive: one secret table that nobody can read, three functions. Nothing existing
-- is changed; the coach's manual marking keeps working exactly as before.

begin;

create extension if not exists pgcrypto;

-- The signing secret. One row, unreadable: RLS is on and there is no policy,
-- so only the security-definer functions below can see it.
create table if not exists public.qr_secret (
  id     integer primary key default 1 check (id = 1),
  secret text not null
);
insert into public.qr_secret (id, secret)
values (1, replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
on conflict (id) do nothing;
alter table public.qr_secret enable row level security;
revoke all on public.qr_secret from authenticated, anon;

-- Signature for one player and one minute window.
create or replace function public.qr_sig(p_player uuid, p_win bigint)
returns text
language sql
stable
security definer
set search_path = public
as $fn$
  select substr(encode(extensions.hmac(convert_to(p_player::text || ':' || p_win::text, 'UTF8'),
                                       convert_to((select secret from public.qr_secret where id = 1), 'UTF8'),
                                       'sha256'), 'hex'), 1, 20)
$fn$;
revoke all on function public.qr_sig(uuid, bigint) from authenticated, anon;

-- The player's own current code. Shape: qr1.<player>.<window>.<signature>
create or replace function public.player_qr_token()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_player uuid;
  v_win    bigint;
begin
  select p.id into v_player from public.players p where p.profile_id = auth.uid();
  if v_player is null then
    raise exception 'this account is not linked to a player';
  end if;
  v_win := floor(extract(epoch from now()) / 60)::bigint;
  return jsonb_build_object(
    'token', 'qr1.' || v_player::text || '.' || v_win::text || '.' || public.qr_sig(v_player, v_win),
    'seconds_left', 60 - (extract(epoch from now())::int % 60)
  );
end $fn$;
grant execute on function public.player_qr_token() to authenticated;

-- The coach scans a code. Accepted only in the current minute or the one before,
-- and only once per player per session.
create or replace function public.mark_present_by_token(p_token text, p_session uuid)
returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_parts  text[];
  v_player uuid;
  v_win    bigint;
  v_sig    text;
  v_now    bigint := floor(extract(epoch from now()) / 60)::bigint;
  v_team   uuid;
  v_sess   uuid;
  v_name   text;
begin
  v_parts := string_to_array(coalesce(p_token, ''), '.');
  if array_length(v_parts, 1) <> 4 or v_parts[1] <> 'qr1' then
    raise exception 'bad code';
  end if;
  begin
    v_player := v_parts[2]::uuid;
    v_win    := v_parts[3]::bigint;
  exception when others then
    raise exception 'bad code';
  end;
  v_sig := v_parts[4];

  if v_win > v_now or v_win < v_now - 1 then
    raise exception 'code expired';
  end if;
  if v_sig <> public.qr_sig(v_player, v_win) then
    raise exception 'bad code';
  end if;

  select p.team_id, p.full_name into v_team, v_name from public.players p where p.id = v_player;
  if v_name is null then raise exception 'bad code'; end if;
  if not (public.is_admin() or public.coach_of_player(v_player)) then
    raise exception 'not your player';
  end if;

  select s.id into v_sess from public.sessions s where s.id = p_session and s.team_id = v_team;
  if v_sess is null then
    raise exception 'this player is not in that session';
  end if;

  insert into public.attendance (session_id, player_id, status)
  values (v_sess, v_player, 'present')
  on conflict (session_id, player_id) do update set status = 'present';

  return v_name;
end $fn$;
grant execute on function public.mark_present_by_token(text, uuid) to authenticated;

commit;
