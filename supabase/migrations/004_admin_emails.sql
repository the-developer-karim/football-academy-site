-- Admin allowlist: an email listed here becomes admin automatically when it signs up.
-- Run once in the Supabase SQL editor (safe to re-run).

create table if not exists public.admin_emails (
  email text primary key,
  note text not null default '',
  created_at timestamptz not null default now()
);

alter table public.admin_emails enable row level security;

drop policy if exists admin_emails_admin on public.admin_emails;
create policy admin_emails_admin on public.admin_emails for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- New signup: an allowlisted email gets the admin role whatever the form sent.
-- Everyone else still only gets player / parent / coach, so nobody can make
-- themselves admin by sending role=admin in the signup metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare r text := coalesce(new.raw_user_meta_data->>'role', 'parent');
begin
  if exists (select 1 from admin_emails a where lower(a.email) = lower(new.email)) then
    r := 'admin';
  else
    if r not in ('player', 'parent', 'coach') then r := 'parent'; end if;
  end if;
  insert into profiles (id, role, full_name, contact, approved)
  values (new.id, r,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          coalesce(new.email, ''),
          r <> 'coach');
  return new;
end $function$;

insert into public.admin_emails (email, note)
values ('alialiali27787@gmail.com', 'Ali - site developer')
on conflict (email) do nothing;
