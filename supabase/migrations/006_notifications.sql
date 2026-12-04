-- Email reminders: a parent's consent, and an outbox nothing leaves without approval.
-- Run once in the Supabase SQL editor (safe to re-run).

-- What each parent agreed to, when, and where the consent came from.
create table if not exists public.notification_settings (
  parent_id    uuid primary key references public.profiles(id) on delete cascade,
  email        text not null default '',
  email_ok     boolean not null default false,
  sessions_ok  boolean not null default true,
  fees_ok      boolean not null default true,
  consented_at timestamptz,
  source       text not null default 'site',
  updated_at   timestamptz not null default now()
);

alter table public.notification_settings enable row level security;

drop policy if exists ns_select on public.notification_settings;
create policy ns_select on public.notification_settings
  for select to authenticated
  using (parent_id = auth.uid() or public.is_admin());

drop policy if exists ns_insert on public.notification_settings;
create policy ns_insert on public.notification_settings
  for insert to authenticated
  with check (parent_id = auth.uid());

drop policy if exists ns_update on public.notification_settings;
create policy ns_update on public.notification_settings
  for update to authenticated
  using (parent_id = auth.uid())
  with check (parent_id = auth.uid());

grant select, insert, update on public.notification_settings to authenticated;

-- Every reminder is written here first. A row only becomes 'sent' after the owner
-- approves the wording and the recipient list; the sender records the outcome.
create table if not exists public.notification_outbox (
  id          uuid primary key default gen_random_uuid(),
  parent_id   uuid not null references public.profiles(id) on delete cascade,
  player_id   uuid references public.players(id) on delete set null,
  kind        text not null check (kind in ('session','fee')),
  to_email    text not null,
  subject     text not null,
  body        text not null,
  status      text not null default 'draft' check (status in ('draft','approved','sent','skipped','failed')),
  approved_at timestamptz,
  approved_by uuid references public.profiles(id) on delete set null,
  sent_at     timestamptz,
  error       text,
  created_at  timestamptz not null default now()
);

alter table public.notification_outbox enable row level security;

drop policy if exists no_select on public.notification_outbox;
create policy no_select on public.notification_outbox
  for select to authenticated
  using (parent_id = auth.uid() or public.is_admin());

drop policy if exists no_admin_write on public.notification_outbox;
create policy no_admin_write on public.notification_outbox
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select, insert, update, delete on public.notification_outbox to authenticated;

create index if not exists notification_outbox_status_idx on public.notification_outbox (status, created_at desc);
