-- 007_notification_sender.sql
-- The sending half of email reminders: the approved wording in one place, a live switch the owner
-- controls, and the functions a scheduled task uses to claim rows, send them, and record what
-- happened. Nothing here sends anything by itself.

begin;

-- --------------------------------------------------------------- outbox states
alter table notification_outbox drop constraint notification_outbox_status_check;
alter table notification_outbox
  add constraint notification_outbox_status_check
  check (status = any (array['draft','approved','sending','sent','skipped','failed']));

alter table notification_outbox add column if not exists resend_id text;
alter table notification_outbox add column if not exists attempts integer not null default 0;
alter table notification_outbox add column if not exists last_attempt_at timestamptz;
alter table notification_outbox add column if not exists ref_key text;

-- one row per real event per parent, so a repeated run cannot send twice
create unique index if not exists notification_outbox_ref_uniq
  on notification_outbox (parent_id, ref_key) where ref_key is not null;

-- ------------------------------------------------------------------- wording
create table if not exists notification_templates (
  kind text primary key check (kind in ('session', 'fee')),
  subject text not null,
  body text not null,
  updated_at timestamptz not null default now()
);

alter table notification_templates enable row level security;
drop policy if exists nt_select on notification_templates;
create policy nt_select on notification_templates for select to authenticated using (is_admin());
drop policy if exists nt_write on notification_templates;
create policy nt_write on notification_templates for all to authenticated
  using (is_admin()) with check (is_admin());

insert into notification_templates (kind, subject, body) values
('session', 'تذكير بموعد تمرين {{team}}',
 'أهلاً،

تذكير بموعد تمرين {{player}} مع {{team}}:

التاريخ: {{date}}
الوقت: {{time}}
المكان: {{place}}

لو مش هينفع يحضر، ياريت تعرفنا قبل الموعد.

لو مش عايز تستقبل التذكيرات دي على الإيميل، ارد على الرسالة بكلمة "إلغاء" أو وقّفها من إعدادات حسابك في الموقع.

أكاديمية البشير لكرة القدم'),
('fee', 'تذكير بخصوص اشتراك {{team}}',
 'أهلاً،

بنفكرك إن اشتراك {{player}} ل{{team}} مستحق. للتفاصيل ومعرفة المبلغ، تواصل معنا أو راجع حسابك في الموقع.

شكراً لتعاونك.

لو مش عايز تستقبل التذكيرات دي على الإيميل، ارد على الرسالة بكلمة "إلغاء" أو وقّفها من إعدادات حسابك في الموقع.

أكاديمية البشير لكرة القدم')
on conflict (kind) do nothing;

-- --------------------------------------------------------------- live switch
create table if not exists notification_sender_config (
  id integer primary key default 1 check (id = 1),
  live boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into notification_sender_config (id, live) values (1, false) on conflict (id) do nothing;

alter table notification_sender_config enable row level security;
drop policy if exists nsc_select on notification_sender_config;
create policy nsc_select on notification_sender_config for select to authenticated using (is_admin());
drop policy if exists nsc_update on notification_sender_config;
create policy nsc_update on notification_sender_config for update to authenticated
  using (is_admin()) with check (is_admin());

-- ------------------------------------------------------------------- helpers
create or replace function notif_ar_when(p_ts timestamptz)
returns table (d text, t text)
language sql stable as $$
  with x as (select p_ts at time zone 'Africa/Cairo' as l)
  select
    translate(
      (array['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'])[extract(dow from l)::int + 1]
      || ' ' || extract(day from l)::int
      || ' ' || (array['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'])[extract(month from l)::int],
      '0123456789', '٠١٢٣٤٥٦٧٨٩'),
    translate(
      ((extract(hour from l)::int + 11) % 12 + 1)::text || ':' || lpad(extract(minute from l)::int::text, 2, '0')
      || ' ' || case when extract(hour from l) < 12 then 'ص' else 'م' end,
      '0123456789', '٠١٢٣٤٥٦٧٨٩')
  from x;
$$;

create or replace function notif_render(
  p_kind text, p_player text default '', p_team text default '',
  p_date text default '', p_time text default '', p_place text default '')
returns table (subject text, body text)
language sql stable as $$
  select
    replace(replace(t.subject, '{{player}}', coalesce(p_player, '')), '{{team}}', coalesce(p_team, '')),
    replace(replace(replace(replace(replace(t.body,
      '{{player}}', coalesce(p_player, '')),
      '{{team}}', coalesce(p_team, '')),
      '{{date}}', coalesce(p_date, '')),
      '{{time}}', coalesce(p_time, '')),
      '{{place}}', coalesce(p_place, ''))
  from notification_templates t
  where t.kind = p_kind;
$$;

-- ------------------------------------------------------------------- enqueue
create or replace function notif_enqueue_sessions(p_hours integer default 24)
returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  with cand as (
    select p.id as player_id, pp.parent_id, p.full_name, tm.name as team_name,
           s.starts_at, s.pitch, ns.email, 'session:' || s.id as ref_key
    from sessions s
    join teams tm on tm.id = s.team_id
    join players p on p.team_id = s.team_id
    join parent_players pp on pp.player_id = p.id
    join notification_settings ns on ns.parent_id = pp.parent_id
    where s.starts_at > now()
      and s.starts_at <= now() + make_interval(hours => greatest(p_hours, 1))
      and ns.email_ok and ns.sessions_ok and coalesce(ns.email, '') <> ''
  ), ins as (
    insert into notification_outbox (parent_id, player_id, kind, to_email, subject, body, status, ref_key)
    select c.parent_id, c.player_id, 'session', c.email, r.subject, r.body, 'approved', c.ref_key
    from cand c
    cross join lateral notif_ar_when(c.starts_at) w
    cross join lateral notif_render(
      'session', c.full_name, c.team_name, w.d, w.t, nullif(c.pitch, '')) r
    on conflict (parent_id, ref_key) where ref_key is not null do nothing
    returning 1
  )
  select count(*) into n from ins;
  return n;
end $$;

create or replace function notif_enqueue_fees(p_period date default null)
returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  with cand as (
    select p.id as player_id, pp.parent_id, p.full_name, coalesce(tm.name, '') as team_name,
           ns.email, 'fee:' || f.id as ref_key
    from fees f
    join players p on p.id = f.player_id
    left join teams tm on tm.id = p.team_id
    join parent_players pp on pp.player_id = p.id
    join notification_settings ns on ns.parent_id = pp.parent_id
    where f.status = 'late'
      and f.period = coalesce(p_period, date_trunc('month', now() at time zone 'Africa/Cairo')::date)
      and ns.email_ok and ns.fees_ok and coalesce(ns.email, '') <> ''
  ), ins as (
    insert into notification_outbox (parent_id, player_id, kind, to_email, subject, body, status, ref_key)
    select c.parent_id, c.player_id, 'fee', c.email, r.subject, r.body, 'approved', c.ref_key
    from cand c
    cross join lateral notif_render('fee', c.full_name, c.team_name) r
    on conflict (parent_id, ref_key) where ref_key is not null do nothing
    returning 1
  )
  select count(*) into n from ins;
  return n;
end $$;

-- --------------------------------------------------------------------- claim
create or replace function notif_claim(p_limit integer default 25)
returns setof notification_outbox
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce((select live from notification_sender_config where id = 1), false) then
    return;
  end if;

  -- a run that died mid-send leaves rows in 'sending'; give them back, not forever
  update notification_outbox
     set status = 'approved'
   where status = 'sending'
     and coalesce(last_attempt_at, created_at) < now() - interval '20 minutes'
     and attempts < 3;

  return query
    update notification_outbox o
       set status = 'sending', attempts = o.attempts + 1, last_attempt_at = now()
     where o.id in (
       select x.id
         from notification_outbox x
         join notification_settings ns on ns.parent_id = x.parent_id
        where x.status = 'approved'
          and x.attempts < 3
          and ns.email_ok
          and coalesce(ns.email, '') <> ''
          and ((x.kind = 'session' and ns.sessions_ok) or (x.kind = 'fee' and ns.fees_ok))
        order by x.created_at
        limit greatest(p_limit, 1)
        for update of x skip locked
     )
    returning o.*;
end $$;

create or replace function notif_mark_sent(p_id uuid, p_resend_id text)
returns void
language sql security definer set search_path = public as $$
  update notification_outbox
     set status = 'sent', sent_at = now(), resend_id = p_resend_id, error = null
   where id = p_id and status = 'sending';
$$;

create or replace function notif_mark_failed(p_id uuid, p_error text)
returns void
language sql security definer set search_path = public as $$
  update notification_outbox
     set status = case when attempts >= 3 then 'failed' else 'approved' end,
         error = left(coalesce(p_error, ''), 500)
   where id = p_id and status = 'sending';
$$;

-- -------------------------------------------------------------------- access
revoke all on function notif_enqueue_sessions(integer) from public, anon, authenticated;
revoke all on function notif_enqueue_fees(date) from public, anon, authenticated;
revoke all on function notif_claim(integer) from public, anon, authenticated;
revoke all on function notif_mark_sent(uuid, text) from public, anon, authenticated;
revoke all on function notif_mark_failed(uuid, text) from public, anon, authenticated;

grant execute on function notif_enqueue_sessions(integer) to service_role;
grant execute on function notif_enqueue_fees(date) to service_role;
grant execute on function notif_claim(integer) to service_role;
grant execute on function notif_mark_sent(uuid, text) to service_role;
grant execute on function notif_mark_failed(uuid, text) to service_role;

commit;
