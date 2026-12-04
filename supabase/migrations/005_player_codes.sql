-- One personal code per player, created with the player.
-- The parent (or the player himself) types it once to link the account to that player.
-- Run once in the Supabase SQL editor (safe to re-run).

create or replace function public.gen_player_code() returns text
language plpgsql
security definer
set search_path = public
as $function$
declare abc text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; c text; i int;
begin
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1);
    end loop;
    exit when not exists (select 1 from players where code = c);
  end loop;
  return c;
end $function$;
grant execute on function public.gen_player_code() to authenticated;

alter table public.players add column if not exists code text;
alter table public.players add column if not exists code_used_by uuid references public.profiles(id) on delete set null;
alter table public.players add column if not exists code_used_at timestamptz;

update public.players set code = public.gen_player_code() where code is null;

alter table public.players alter column code set default public.gen_player_code();
alter table public.players alter column code set not null;
create unique index if not exists players_code_key on public.players (code);

-- Redeem: one code, one use. A parent gets the child linked to their account;
-- a player account gets its own player row.
create or replace function public.redeem_player_code(p_code text) returns uuid
language plpgsql
security definer
set search_path = public
as $function$
declare me profiles; pl players;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'not signed in'; end if;
  select * into pl from players where code = upper(trim(p_code)) for update;
  if pl.id is null then raise exception 'code not found'; end if;
  if pl.code_used_at is not null then raise exception 'code already used'; end if;
  if me.role = 'parent' then
    insert into parent_players (parent_id, player_id) values (me.id, pl.id)
      on conflict do nothing;
  elsif me.role = 'player' then
    if pl.profile_id is not null then raise exception 'player already linked'; end if;
    update players set profile_id = me.id where id = pl.id;
  else
    raise exception 'code not usable by this account type';
  end if;
  update players set code_used_by = me.id, code_used_at = now() where id = pl.id;
  return pl.id;
end $function$;
grant execute on function public.redeem_player_code(text) to authenticated;

-- Admin safety valve: issue a fresh code for a player (for example the old one
-- was used by the wrong account, or a second parent needs one).
create or replace function public.reset_player_code(p_player uuid) returns text
language plpgsql
security definer
set search_path = public
as $function$
declare c text;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  c := public.gen_player_code();
  update players set code = c, code_used_by = null, code_used_at = null where id = p_player;
  return c;
end $function$;
grant execute on function public.reset_player_code(uuid) to authenticated;

-- The old admin-generated invite codes are gone.
drop function if exists public.redeem_invite(text);
drop table if exists public.invite_codes;
