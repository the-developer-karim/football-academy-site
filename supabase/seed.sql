-- Optional TEST data only (fake names). Run after schema.sql. Delete before real launch.
with t as (insert into teams (name) values ('فريق 2011') returning id),
p as (
  insert into players (team_id, full_name, position, birth_year, jersey_no)
  select t.id, v.n, v.pos, v.y, v.j from t, (values
    ('يوسف عادل','مهاجم',2011,9),('كريم سمير','حارس مرمى',2012,1),('زياد مصطفى','مدافع',2011,4),
    ('عمر خالد','وسط',2012,6),('آدم فتحي','مهاجم',2012,11),('مالك عادل','وسط',2013,8)
  ) as v(n,pos,y,j) returning id, team_id, full_name
),
s as (
  insert into sessions (team_id, starts_at, pitch)
  select distinct team_id, now() - (g || ' days')::interval, 'الملعب الرئيسي' from p, generate_series(1,5) g
  returning id
)
insert into attendance (session_id, player_id, status)
select s.id, p.id, case when random() < 0.85 then 'present' else 'absent' end from s, p;

insert into fees (player_id, period, amount, status)
select id, date_trunc('month', now())::date, 500, case when full_name in ('عمر خالد','مالك عادل') then 'late' else 'paid' end
from players;

-- one parent and one player invite code per player (copy them from: select * from invite_codes;)
insert into invite_codes (code, player_id, for_role)
select 'P-' || substr(md5(id::text), 1, 6), id, 'parent' from players;
insert into invite_codes (code, player_id, for_role)
select 'K-' || substr(md5(id::text || 'k'), 1, 6), id, 'player' from players;

-- one upcoming session so dashboards show a "next session"
insert into sessions (team_id, starts_at, pitch)
select id, date_trunc('day', now()) + interval '3 days 14 hours 30 minutes', 'الملعب الرئيسي' from teams where name = 'فريق 2011';
