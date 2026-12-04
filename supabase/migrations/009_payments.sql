-- 009_payments.sql
-- Parents pay by transfer (InstaPay or Vodafone Cash) and upload proof; the admin approves and the
-- fee becomes paid. No payment gateway is involved, and nothing here collects money online.
-- Additive: new tables only, no change to fees, attendance, sessions or any existing policy.

begin;

-- where a parent transfers to; the admin edits these two numbers in the payments tab
create table if not exists public.academy_settings (
  id integer primary key default 1 check (id = 1),
  instapay text not null default '',
  vodafone_cash text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.academy_settings (id) values (1) on conflict (id) do nothing;

alter table public.academy_settings enable row level security;
drop policy if exists as_read on public.academy_settings;
create policy as_read on public.academy_settings for select to authenticated using (true);
drop policy if exists as_admin_write on public.academy_settings;
create policy as_admin_write on public.academy_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, update on public.academy_settings to authenticated;

-- one transfer claim against one fee
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  fee_id uuid not null references public.fees(id) on delete cascade,
  parent_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(10,2) not null check (amount >= 0),
  method text not null check (method in ('instapay', 'vodafone_cash', 'cash')),
  reference text not null default '',
  proof_path text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text not null default '',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null
);
create index if not exists payments_status_idx on public.payments (status, created_at desc);
create index if not exists payments_fee_idx on public.payments (fee_id);

alter table public.payments enable row level security;
drop policy if exists pay_insert on public.payments;
create policy pay_insert on public.payments for insert to authenticated
  with check (parent_id = auth.uid() and status = 'pending');
drop policy if exists pay_select on public.payments;
create policy pay_select on public.payments for select to authenticated
  using (parent_id = auth.uid() or public.is_admin());
drop policy if exists pay_admin_all on public.payments;
create policy pay_admin_all on public.payments for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, insert on public.payments to authenticated;

-- approve marks the fee paid; reject keeps it overdue with the reason kept on the payment
create or replace function public.payment_review(p_id uuid, p_approve boolean, p_note text default '')
returns void
language plpgsql security definer set search_path = public as $$
declare pay payments;
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  select * into pay from payments where id = p_id for update;
  if pay.id is null then raise exception 'payment not found'; end if;
  if pay.status <> 'pending' then raise exception 'already reviewed'; end if;

  update payments
     set status = case when p_approve then 'approved' else 'rejected' end,
         note = coalesce(p_note, ''),
         reviewed_at = now(),
         reviewed_by = auth.uid()
   where id = p_id;

  if p_approve then
    update fees set status = 'paid', paid_at = now() where id = pay.fee_id;
  end if;
end $$;

revoke execute on function public.payment_review(uuid, boolean, text) from public, anon;
grant execute on function public.payment_review(uuid, boolean, text) to authenticated;

-- proof images live in a private bucket: a parent writes only under their own folder
insert into storage.buckets (id, name, public)
values ('payment-proofs', 'payment-proofs', false)
on conflict (id) do nothing;

drop policy if exists proof_insert on storage.objects;
create policy proof_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists proof_select on storage.objects;
create policy proof_select on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

commit;
