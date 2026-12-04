-- 010_auto_reminders.sql
-- Two more reminders on the same rails: absence after a session, and the monthly fee a few days
-- before it is due instead of after it is overdue.
-- Additive: two new kinds, two new enqueue functions. The sender, the consent rules and the
-- approval switch are untouched.

begin;

alter table public.notification_templates drop constraint notification_templates_kind_check;
alter table public.notification_templates
  add constraint notification_templates_kind_check check (kind in ('session', 'fee', 'absence', 'fee_due'));

alter table public.notification_outbox drop constraint notification_outbox_kind_check;
alter table public.notification_outbox
  add constraint notification_outbox_kind_check check (kind in ('session', 'fee', 'absence', 'fee_due'));

insert into public.notification_templates (kind, subject, body) values
('absence', 'غياب {{player}} عن حصة {{date}}',
 'أهلاً،

{{player}} كان غايب عن حصة {{date}}.

لو كان في عذر، ياريت تعرفنا قبل الحصة الجاية.

لو مش عايز تستقبل التذكيرات دي على الإيميل، ارد على الرسالة بكلمة "إلغاء" أو وقّفها من إعدادات حسابك في الموقع.

أكاديمية البشير لكرة القدم'),
('fee_due', 'اشتراك {{team}} هيستحق {{date}}',
 'أهلاً،

اشتراك {{player}} ل{{team}} هيستحق {{date}}.

تقدر تحوّل على InstaPay أو فودافون كاش، وتبعت إثبات التحويل من صفحتك في الموقع.

لو مش عايز تستقبل التذكيرات دي على الإيميل، ارد على الرسالة بكلمة "إلغاء" أو وقّفها من إعدادات حسابك في الموقع.

أكاديمية البشير لكرة القدم')
on conflict (kind) do nothing;

-- the subject can carry the date too, now that two kinds put it there
create or replace function notif_render(
  p_kind text, p_player text default '', p_team text default '',
  p_date text default '', p_time text default '', p_place text default '')
returns table (subject text, body text)
language sql stable as $$
  select
    replace(replace(replace(replace(replace(t.subject,
      '{{player}}', coalesce(p_player, '')),
      '{{team}}', coalesce(p_team, '')),
      '{{date}}', coalesce(p_date, '')),
      '{{time}}', coalesce(p_time, '')),
      '{{place}}', coalesce(p_place, '')),
    replace(replace(replace(replace(replace(t.body,
      '{{player}}', coalesce(p_player, '')),
      '{{team}}', coalesce(p_team, '')),
      '{{date}}', coalesce(p_date, '')),
      '{{time}}', coalesce(p_time, '')),
      '{{place}}', coalesce(p_place, ''))
  from notification_templates t
  where t.kind = p_kind;
$$;

-- an absence is only worth telling a parent about once, for a session that just happened
create or replace function public.notif_enqueue_absences(p_hours integer default 24)
returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  with cand as (
    select p.id as player_id, pp.parent_id, p.full_name, tm.name as team_name, s.starts_at,
           ns.email, 'absence:' || s.id || ':' || p.id as ref_key
    from attendance a
    join sessions s on s.id = a.session_id
    join teams tm on tm.id = s.team_id
    join players p on p.id = a.player_id
    join parent_players pp on pp.player_id = p.id
    join notification_settings ns on ns.parent_id = pp.parent_id
    where a.status = 'absent'
      and s.starts_at <= now()
      and s.starts_at > now() - make_interval(hours => greatest(p_hours, 1))
      and ns.email_ok and ns.sessions_ok and coalesce(ns.email, '') <> ''
  ), ins as (
    insert into notification_outbox (parent_id, player_id, kind, to_email, subject, body, status, ref_key)
    select c.parent_id, c.player_id, 'absence', c.email, r.subject, r.body, 'approved', c.ref_key
    from cand c
    cross join lateral notif_ar_when(c.starts_at) w
    cross join lateral notif_render('absence', c.full_name, c.team_name, w.d, w.t, '') r
    on conflict (parent_id, ref_key) where ref_key is not null do nothing
    returning 1
  )
  select count(*) into n from ins;
  return n;
end $$;

-- the month is due in p_days: tell the parents before, not after it turns overdue
create or replace function public.notif_enqueue_fee_due(p_days integer default 5)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  n integer;
  next_period date := (date_trunc('month', (now() at time zone 'Africa/Cairo')) + interval '1 month')::date;
  days_left integer := next_period - (now() at time zone 'Africa/Cairo')::date;
begin
  if days_left > greatest(p_days, 0) then
    return 0;
  end if;

  with cand as (
    select p.id as player_id, pp.parent_id, p.full_name, coalesce(tm.name, '') as team_name,
           next_period as period, ns.email,
           'feedue:' || next_period || ':' || p.id as ref_key
    from players p
    left join teams tm on tm.id = p.team_id
    join parent_players pp on pp.player_id = p.id
    join notification_settings ns on ns.parent_id = pp.parent_id
    where ns.email_ok and ns.fees_ok and coalesce(ns.email, '') <> ''
      -- already paid for the coming month: nothing to remind
      and not exists (
        select 1 from fees f
        where f.player_id = p.id and f.period = next_period and f.status = 'paid'
      )
  ), ins as (
    insert into notification_outbox (parent_id, player_id, kind, to_email, subject, body, status, ref_key)
    select c.parent_id, c.player_id, 'fee_due', c.email, r.subject, r.body, 'approved', c.ref_key
    from cand c
    cross join lateral notif_render('fee_due', c.full_name, c.team_name,
      (array['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'])[extract(month from c.period)::int]
      || ' ' || extract(year from c.period)::int, '', '') r
    on conflict (parent_id, ref_key) where ref_key is not null do nothing
    returning 1
  )
  select count(*) into n from ins;
  return n;
end $$;

revoke all on function public.notif_enqueue_absences(integer) from public, anon, authenticated;
revoke all on function public.notif_enqueue_fee_due(integer) from public, anon, authenticated;
grant execute on function public.notif_enqueue_absences(integer) to service_role;
grant execute on function public.notif_enqueue_fee_due(integer) to service_role;

commit;
