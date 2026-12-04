-- Player progress: coach evaluations (1 to 10 per skill). Run once in the Supabase SQL editor.
create table public.evaluations (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  coach_id uuid not null references public.profiles(id) on delete cascade,
  eval_date date not null default current_date,
  technique smallint not null check (technique between 1 and 10),   -- ball control
  passing   smallint not null check (passing between 1 and 10),
  shooting  smallint not null check (shooting between 1 and 10),
  fitness   smallint not null check (fitness between 1 and 10),     -- speed and stamina
  tactics   smallint not null check (tactics between 1 and 10),     -- game understanding
  teamwork  smallint not null check (teamwork between 1 and 10),
  attitude  smallint not null check (attitude between 1 and 10),    -- effort and discipline
  note text not null default '',                                    -- visible to the player and parents
  created_at timestamptz not null default now()
);
create index on public.evaluations (player_id, eval_date);

alter table public.evaluations enable row level security;

-- read: the player, linked parents, the team's approved coach, admin (same rule as attendance and fees)
create policy evals_select on public.evaluations for select to authenticated
  using (public.can_see_player(player_id));
-- write: the team's approved coach (as themselves) or admin
create policy evals_insert on public.evaluations for insert to authenticated
  with check (coach_id = auth.uid() and (public.is_admin() or public.coach_of_player(player_id)));
create policy evals_update on public.evaluations for update to authenticated
  using (public.is_admin() or (coach_id = auth.uid() and public.coach_of_player(player_id)))
  with check (public.is_admin() or (coach_id = auth.uid() and public.coach_of_player(player_id)));
create policy evals_delete on public.evaluations for delete to authenticated
  using (public.is_admin() or (coach_id = auth.uid() and public.coach_of_player(player_id)));

revoke all on public.evaluations from anon;
