import React, { useCallback, useEffect, useState } from 'react';
import type { Lang } from './i18n';
import { supabase } from './supabase';
import { ProgressView } from './Progress';
import { CodeChip } from './Code';
import { Schools, type School, type SchoolStat, type Teacher } from './Schools';
import { PaymentsAdmin } from './Payments';
import { Renewals } from './Renewals';

type Team = { id: string; name: string; coach_id: string | null; school_id: string | null };
type Player = { id: string; team_id: string | null; school_id: string | null; full_name: string; position: string; birth_year: number | null; jersey_no: number | null; code: string; code_used_at: string | null };
type Sess = { id: string; team_id: string; starts_at: string; pitch: string; teacher_id: string | null };
type Fee = { id: string; player_id: string; period: string; amount: number; status: 'paid' | 'late' };
type Coach = { id: string; full_name: string; contact: string; approved: boolean };
type Stat = { player_id: string; attended: number; total: number; percent: number };
type Att = { session_id: string; player_id: string; status: 'present' | 'absent' | 'late' };

const D: Record<string, { ar: string; en: string }> = {
    title: { ar: 'لوحة الأدمن', en: 'Admin panel' },
    overview: { ar: 'نظرة عامة', en: 'Overview' },
    teams: { ar: 'الفرق', en: 'Teams' },
    players: { ar: 'اللاعيبة', en: 'Players' },
    sessions: { ar: 'الحصص', en: 'Sessions' },
    fees: { ar: 'الاشتراكات', en: 'Fees' },
    coaches: { ar: 'المدربين', en: 'Coaches' },
    progress: { ar: 'التقدم', en: 'Progress' },
    schools: { ar: 'المدارس', en: 'Schools' },
    payments: { ar: 'المدفوعات', en: 'Payments' },
    contact: { ar: 'التواصل', en: 'Contact' },
    schoolPays: { ar: 'المدرسة تدفع', en: 'School pays' },
    parentsPay: { ar: 'أولياء الأمور يدفعون', en: 'Parents pay' },
    both: { ar: 'الاثنين', en: 'Both' },
    active: { ar: 'مفعّلة', en: 'Active' },
    inactive: { ar: 'موقوفة', en: 'Paused' },
    activate: { ar: 'تفعيل', en: 'Activate' },
    deactivate: { ar: 'إيقاف', en: 'Pause' },
    manage: { ar: 'إدارة', en: 'Manage' },
    attachTeam: { ar: 'أضف فريق للمدرسة', en: 'Attach a team' },
    attachPlayer: { ar: 'أضف لاعب للمدرسة', en: 'Attach a player' },
    detach: { ar: 'اضغط للفصل', en: 'Click to detach' },
    viaTeam: { ar: 'داخل المدرسة عن طريق فريقه', en: 'In this school through their team' },
    monthReport: { ar: 'تقرير الشهر', en: 'Month report' },
    renewals: { ar: 'التجديدات', en: 'Renewals' },
    renewAll: { ar: 'الكل', en: 'All' },
    renewPaid: { ar: 'متجدد', en: 'Renewed' },
    renewDue: { ar: 'مستحق', en: 'Due' },
    renewLate: { ar: 'متأخر', en: 'Overdue' },
    renewNone: { ar: 'مفيش أقساط', en: 'No fees' },
    renewCollected: { ar: 'محصّل الشهر', en: 'Collected this month' },
    renewEmpty: { ar: 'مفيش لاعيبة في الحالة دي.', en: 'No players in this state.' },
    lastPaid: { ar: 'آخر شهر مدفوع', en: 'Last paid' },
    monthsPaid: { ar: 'شهور مدفوعة', en: 'Months paid' },
    noSchools: { ar: 'مفيش مدارس لسه. أضف أول مدرسة من الفورم فوق.', en: 'No schools yet. Add the first one above.' },
    add: { ar: 'إضافة', en: 'Add' },
    save: { ar: 'حفظ', en: 'Save' },
    edit: { ar: 'تعديل', en: 'Edit' },
    del: { ar: 'حذف', en: 'Delete' },
    cancel: { ar: 'إلغاء', en: 'Cancel' },
    sure: { ar: 'متأكد من الحذف؟', en: 'Delete this?' },
    name: { ar: 'الاسم', en: 'Name' },
    team: { ar: 'الفريق', en: 'Team' },
    noTeam: { ar: 'بدون فريق', en: 'No team' },
    coach: { ar: 'المدرب', en: 'Coach' },
    noCoach: { ar: 'بدون مدرب', en: 'No coach' },
    position: { ar: 'المركز', en: 'Position' },
    year: { ar: 'سنة الميلاد', en: 'Birth year' },
    jersey: { ar: 'رقم القميص', en: 'Jersey' },
    newCode: { ar: 'كود جديد', en: 'New code' },
    newCodeSure: { ar: 'تجديد الكود؟ الكود القديم هيبقى مش صالح.', en: 'Issue a new code? The old one stops working.' },
    addPlayer: { ar: 'إضافة لاعب جديد', en: 'Add a new player' },
    search: { ar: 'ابحث بالاسم أو الرقم', en: 'Search name or number' },
    allTeams: { ar: 'كل الفرق', en: 'All teams' },
    allPositions: { ar: 'كل المراكز', en: 'All positions' },
    allYears: { ar: 'كل السنوات', en: 'All years' },
    allFees: { ar: 'كل حالات الاشتراك', en: 'All fee statuses' },
    noFee: { ar: 'بدون اشتراك', en: 'No fee' },
    clear: { ar: 'مسح الفلاتر', en: 'Clear filters' },
    playersLabel: { ar: 'لاعب', en: 'players' },
    noMatch: { ar: 'مفيش لاعب مطابق للفلتر ده.', en: 'No player matches these filters.' },
    newPlayer: { ar: 'لاعب جديد', en: 'New player' },
    editPlayer: { ar: 'تعديل بيانات اللاعب', en: 'Edit player' },
    when: { ar: 'الموعد', en: 'Date and time' },
    pitch: { ar: 'الملعب', en: 'Pitch' },
    attendance: { ar: 'الحضور', en: 'Attendance' },
    present: { ar: 'حاضر', en: 'Present' },
    absent: { ar: 'غايب', en: 'Absent' },
    late: { ar: 'متأخر', en: 'Late' },
    month: { ar: 'الشهر', en: 'Month' },
    amount: { ar: 'المبلغ', en: 'Amount' },
    paid: { ar: 'مدفوع', en: 'Paid' },
    overdue: { ar: 'متأخر', en: 'Overdue' },
    notSet: { ar: 'لسه', en: 'Not set' },
    approved: { ar: 'معتمد', en: 'Approved' },
    pending: { ar: 'في الانتظار', en: 'Pending' },
    approve: { ar: 'اعتماد', en: 'Approve' },
    revoke: { ar: 'إيقاف', en: 'Revoke' },
    player: { ar: 'اللاعب', en: 'Player' },
    parentCode: { ar: 'ولي أمر', en: 'Parent' },
    playerCode: { ar: 'لاعب', en: 'Player' },
    generate: { ar: 'إنشاء كود', en: 'Generate code' },
    used: { ar: 'مستخدم', en: 'Used' },
    free: { ar: 'متاح', en: 'Available' },
    expired: { ar: 'منتهي', en: 'Expired' },
    none: { ar: 'مفيش بيانات لسه.', en: 'Nothing here yet.' },
    avg: { ar: 'متوسط الحضور', en: 'Average attendance' },
    upcoming: { ar: 'حصص جاية', en: 'Upcoming sessions' },
    lateFees: { ar: 'اشتراكات متأخرة', en: 'Overdue fees' },
    pendingCoaches: { ar: 'مدربين منتظرين', en: 'Coaches waiting' },
    saved: { ar: 'اتحفظ', en: 'Saved' },
    loading: { ar: 'بنحمل...', en: 'Loading...' },
    markAtt: { ar: 'سجل الحضور', en: 'Mark attendance' },
    close: { ar: 'قفل', en: 'Close' },
    needTeam: { ar: 'اعمل فريق الأول.', en: 'Create a team first.' },
    coachHint: { ar: 'المدرب بيبقى معتمد ومعيّن على فريق عشان يشوف اللاعيبة.', en: 'A coach must be approved and assigned to a team to see players.' },
    teacher: { ar: 'المدرس', en: 'Teacher' },
    teachers: { ar: 'المدرسين', en: 'Teachers' },
    noTeacher: { ar: 'بدون مدرس', en: 'No teacher' },
    teacherName: { ar: 'اسم المدرس', en: 'Teacher name' },
    payType: { ar: 'طريقة الأجر', en: 'Pay type' },
    perSession: { ar: 'بالحصة', en: 'Per session' },
    contract: { ar: 'عقد', en: 'Contract' },
    sessionsWorked: { ar: 'حصة اتعملت', en: 'sessions worked' },
    sessionsOf: { ar: 'من', en: 'of' },
    sessionsWord: { ar: 'حصص', en: 'sessions' },
    noTeachers: { ar: 'مفيش مدرسين على المدرسة دي لسه.', en: 'No teachers on this school yet.' },
    teacherHint: { ar: 'المدرس تابع للمدرسة، مش مدرب أكاديمية. الحصة بتتحسب للمدرس لما الحضور يتسجل فيها، وبتتسجل على الحصة نفسها فمش بتتحرك لو الفريق اتغيّر.', en: 'A teacher belongs to the school, not the academy. A session counts for a teacher once attendance is marked on it, and the teacher is recorded on the session itself so a team change does not move it.' },
};

const dayStr = (d: Date) => d.toISOString().slice(0, 10);
const monthStart = (m: string) => `${m}-01`;

export function AdminPanel({ lang }: { lang: Lang }) {
    const L = (k: string) => D[k]?.[lang] ?? k;
    const [tab, setTab] = useState('overview');
    const [teams, setTeams] = useState<Team[]>([]);
    const [players, setPlayers] = useState<Player[]>([]);
    const [sessions, setSessions] = useState<Sess[]>([]);
    const [fees, setFees] = useState<Fee[]>([]);
    const [coaches, setCoaches] = useState<Coach[]>([]);
    const [stats, setStats] = useState<Stat[]>([]);
    const [schools, setSchools] = useState<School[]>([]);
    const [schoolStats, setSchoolStats] = useState<SchoolStat[]>([]);
    const [teachers, setTeachers] = useState<Teacher[]>([]);
    const [ready, setReady] = useState(false);
    const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);

    const load = useCallback(async () => {
        const [a, b, c, d, e, f, g, h, i] = await Promise.all([
            supabase.from('teams').select('*').order('name'),
            supabase.from('players').select('*').order('full_name'),
            supabase.from('sessions').select('*').order('starts_at', { ascending: false }),
            supabase.from('fees').select('*'),
            supabase.from('profiles').select('id,full_name,contact,approved').eq('role', 'coach').order('created_at'),
            supabase.from('player_attendance_stats').select('*'),
            supabase.from('schools').select('*').order('created_at'),
            supabase.from('school_overview').select('*'),
            supabase.rpc('school_teachers_report', { p_school: null }),
        ]);
        const err = [a, b, c, d, e, f, g, h, i].find((r) => r.error);
        if (err?.error) setMsg({ text: err.error.message, bad: true });
        setTeams((a.data ?? []) as Team[]);
        setPlayers((b.data ?? []) as Player[]);
        setSessions((c.data ?? []) as Sess[]);
        setFees((d.data ?? []) as Fee[]);
        setCoaches((e.data ?? []) as Coach[]);
        setStats((f.data ?? []) as Stat[]);
        setSchools((g.data ?? []) as School[]);
        setSchoolStats((h.data ?? []) as SchoolStat[]);
        setTeachers((i.data ?? []) as Teacher[]);
        setReady(true);
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    // run a write, show the result, reload
    const run = async (p: PromiseLike<{ error: { message: string } | null }>, ok = true) => {
        const r = await p;
        if (r.error) setMsg({ text: r.error.message, bad: true });
        else if (ok) setMsg({ text: L('saved'), bad: false });
        await load();
        return !r.error;
    };

    const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? L('noTeam');
    const tabs = ['overview', 'teams', 'players', 'sessions', 'fees', 'renewals', 'payments', 'progress', 'coaches', 'schools'];
    const pendingCoaches = coaches.filter((c) => !c.approved).length;

    return (
        <section className="wrap dash admin">
            <h1 className="admin-h">{L('title')}</h1>
            <div className="tabs" role="tablist">
                {tabs.map((k) => (
                    <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'tab on' : 'tab'} onClick={() => { setTab(k); setMsg(null); }}>
                        {L(k)}
                        {k === 'coaches' && pendingCoaches > 0 && <span className="dot">{pendingCoaches}</span>}
                    </button>
                ))}
            </div>
            {msg && <p className={msg.bad ? 'error' : 'notice'} role="status">{msg.text}</p>}
            {!ready ? (
                <p className="muted">{L('loading')}</p>
            ) : (
                <>
                    {tab === 'overview' && <Overview L={L} teams={teams} players={players} sessions={sessions} fees={fees} stats={stats} pending={pendingCoaches} teamName={teamName} />}
                    {tab === 'teams' && <Teams L={L} teams={teams} coaches={coaches} run={run} />}
                    {tab === 'players' && <Players L={L} lang={lang} teams={teams} players={players} fees={fees} run={run} teamName={teamName} />}
                    {tab === 'sessions' && <Sessions L={L} lang={lang} teams={teams} players={players} sessions={sessions} teachers={teachers} run={run} teamName={teamName} />}
                    {tab === 'fees' && <Fees L={L} players={players} fees={fees} run={run} />}
                    {tab === 'progress' && <AdminProgress lang={lang} players={players} />}
                    {tab === 'coaches' && <Coaches L={L} coaches={coaches} teams={teams} run={run} />}
                    {tab === 'renewals' && <Renewals L={L} players={players} fees={fees} teamName={teamName} />}
                    {tab === 'payments' && <PaymentsAdmin lang={lang} />}
                    {tab === 'schools' && <Schools L={L} schools={schools} stats={schoolStats} teams={teams} players={players} teachers={teachers} run={run} />}
                </>
            )}
        </section>
    );
}

type Run = (p: PromiseLike<{ error: { message: string } | null }>, ok?: boolean) => Promise<boolean>;
type LFn = (k: string) => string;

function TeamSelect({ L, teams, value, onChange, none }: { L: LFn; teams: Team[]; value: string; onChange: (v: string) => void; none?: boolean }) {
    return (
        <select value={value} onChange={(e) => onChange(e.target.value)}>
            {none && <option value="">{L('noTeam')}</option>}
            {teams.map((t) => (
                <option key={t.id} value={t.id}>
                    {t.name}
                </option>
            ))}
        </select>
    );
}

function Pct({ v }: { v: number }) {
    return (
        <div className="roster-att">
            <div className="meter"><span style={{ width: `${v}%` }} /></div>
            <strong>{v}%</strong>
        </div>
    );
}

/* ---------- overview ---------- */
function Overview({ L, teams, players, sessions, fees, stats, pending, teamName }: { L: LFn; teams: Team[]; players: Player[]; sessions: Sess[]; fees: Fee[]; stats: Stat[]; pending: number; teamName: (id: string | null) => string }) {
    const pct = (id: string) => Number(stats.find((s) => s.player_id === id)?.percent ?? 0);
    const avg = players.length ? Math.round(players.reduce((a, p) => a + pct(p.id), 0) / players.length) : 0;
    const now = new Date().toISOString();
    const upcoming = sessions.filter((s) => s.starts_at >= now).length;
    const latest: Record<string, Fee> = {};
    [...fees].sort((a, b) => (a.period < b.period ? 1 : -1)).forEach((f) => { if (!latest[f.player_id]) latest[f.player_id] = f; });
    const late = Object.values(latest).filter((f) => f.status === 'late').length;
    const cards: [string, string][] = [
        [L('players'), String(players.length)],
        [L('teams'), String(teams.length)],
        [L('avg'), `${avg}%`],
        [L('upcoming'), String(upcoming)],
        [L('lateFees'), String(late)],
        [L('pendingCoaches'), String(pending)],
    ];
    return (
        <>
            <div className="stats-grid stats-6">
                {cards.map(([k, v]) => (
                    <div className="stat" key={k}><small>{k}</small><strong>{v}</strong></div>
                ))}
            </div>
            <h2 className="dash-h">{L('attendance')}</h2>
            {players.length === 0 ? <p className="muted">{L('none')}</p> : (
                <div className="roster">
                    {players.map((p) => (
                        <div className="roster-row" key={p.id}>
                            <span className="avatar">{p.jersey_no ?? p.full_name.charAt(0)}</span>
                            <div className="roster-name"><strong>{p.full_name}</strong><small>{teamName(p.team_id)}</small></div>
                            <Pct v={pct(p.id)} />
                            {latest[p.id] && <span className={`badge badge-${latest[p.id].status === 'paid' ? 'ok' : 'late'}`}>{latest[p.id].status === 'paid' ? L('paid') : L('overdue')}</span>}
                        </div>
                    ))}
                </div>
            )}
        </>
    );
}

/* ---------- teams ---------- */
function Teams({ L, teams, coaches, run }: { L: LFn; teams: Team[]; coaches: Coach[]; run: Run }) {
    const [name, setName] = useState('');
    const [coach, setCoach] = useState('');
    const [edit, setEdit] = useState<string | null>(null);
    const [draft, setDraft] = useState({ name: '', coach: '' });
    const approved = coaches.filter((c) => c.approved);
    const coachSel = (v: string, on: (s: string) => void) => (
        <select value={v} onChange={(e) => on(e.target.value)}>
            <option value="">{L('noCoach')}</option>
            {approved.map((c) => <option key={c.id} value={c.id}>{c.full_name || c.contact}</option>)}
        </select>
    );
    return (
        <>
            <form className="form-row" onSubmit={async (e) => { e.preventDefault(); if (!name.trim()) return; if (await run(supabase.from('teams').insert({ name: name.trim(), coach_id: coach || null }))) { setName(''); setCoach(''); } }}>
                <input placeholder={L('name')} value={name} onChange={(e) => setName(e.target.value)} />
                {coachSel(coach, setCoach)}
                <button className="btn btn-primary" type="submit">{L('add')}</button>
            </form>
            {teams.length === 0 && <p className="muted">{L('none')}</p>}
            <div className="list">
                {teams.map((t) => (
                    <div className="item" key={t.id}>
                        {edit === t.id ? (
                            <>
                                <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                                {coachSel(draft.coach, (v) => setDraft({ ...draft, coach: v }))}
                                <button className="btn btn-primary sm" type="button" onClick={async () => { if (await run(supabase.from('teams').update({ name: draft.name.trim(), coach_id: draft.coach || null }).eq('id', t.id))) setEdit(null); }}>{L('save')}</button>
                                <button className="btn btn-ghost sm dark" type="button" onClick={() => setEdit(null)}>{L('cancel')}</button>
                            </>
                        ) : (
                            <>
                                <div className="grow"><strong>{t.name}</strong><small>{L('coach')}: {coaches.find((c) => c.id === t.coach_id)?.full_name || L('noCoach')}</small></div>
                                <button className="btn btn-ghost sm dark" type="button" onClick={() => { setEdit(t.id); setDraft({ name: t.name, coach: t.coach_id ?? '' }); }}>{L('edit')}</button>
                                <button className="btn btn-ghost sm danger" type="button" onClick={() => { if (window.confirm(L('sure'))) void run(supabase.from('teams').delete().eq('id', t.id)); }}>{L('del')}</button>
                            </>
                        )}
                    </div>
                ))}
            </div>
        </>
    );
}

/* ---------- players ---------- */
const emptyP = { full_name: '', position: '', birth_year: '', jersey_no: '', team_id: '' };

function Players({ L, lang, teams, players, fees, run, teamName }: { L: LFn; lang: Lang; teams: Team[]; players: Player[]; fees: Fee[]; run: Run; teamName: (id: string | null) => string }) {
    const [q, setQ] = useState('');
    const [ft, setFt] = useState('');
    const [fp, setFp] = useState('');
    const [fy, setFy] = useState('');
    const [ff, setFf] = useState('');
    const [form, setForm] = useState<typeof emptyP | null>(null);
    const [editing, setEditing] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const close = () => {
        setForm(null);
        setEditing(null);
    };

    useEffect(() => {
        if (!form) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setForm(null);
                setEditing(null);
            }
        };
        document.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = prev;
        };
    }, [form]);

    // newest fee row per player, for the status badge and the fee filter
    const newest: Record<string, Fee> = {};
    for (const f of fees) if (!newest[f.player_id] || f.period > newest[f.player_id].period) newest[f.player_id] = f;

    const positions = Array.from(new Set(players.map((p) => p.position.trim()).filter(Boolean))).sort();
    const years = Array.from(new Set(players.map((p) => p.birth_year).filter((y): y is number => y !== null))).sort((a, b) => b - a);

    const s = q.trim().toLowerCase();
    const shown = players.filter((p) => {
        const fee = newest[p.id];
        const byText = !s || p.full_name.toLowerCase().includes(s) || String(p.jersey_no ?? '').includes(s);
        return (
            byText &&
            (!ft || p.team_id === ft) &&
            (!fp || p.position.trim() === fp) &&
            (!fy || String(p.birth_year ?? '') === fy) &&
            (!ff || (ff === 'none' ? !fee : fee?.status === ff))
        );
    });
    const filtered = !!(s || ft || fp || fy || ff);
    const clearAll = () => {
        setQ('');
        setFt('');
        setFp('');
        setFy('');
        setFf('');
    };

    const body = (x: typeof emptyP) => ({
        full_name: x.full_name.trim(),
        position: x.position.trim(),
        birth_year: x.birth_year ? Number(x.birth_year) : null,
        jersey_no: x.jersey_no ? Number(x.jersey_no) : null,
        team_id: x.team_id || null,
    });

    const save = async () => {
        if (!form || !form.full_name.trim()) return;
        setBusy(true);
        const ok = editing
            ? await run(supabase.from('players').update(body(form)).eq('id', editing))
            : await run(supabase.from('players').insert(body(form)));
        setBusy(false);
        if (ok) close();
    };

    const openAdd = () => {
        setEditing(null);
        setForm({ ...emptyP });
    };
    const openEdit = (p: Player) => {
        setEditing(p.id);
        setForm({
            full_name: p.full_name,
            position: p.position,
            birth_year: p.birth_year?.toString() ?? '',
            jersey_no: p.jersey_no?.toString() ?? '',
            team_id: p.team_id ?? '',
        });
    };

    return (
        <>
            <div className="ptoolbar">
                <button className="btn btn-primary" type="button" onClick={openAdd}>
                    {L('addPlayer')}
                </button>
                <div className="psearch">
                    <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('search')} aria-label={L('search')} />
                </div>
            </div>
            <div className="pfilters">
                <select value={ft} onChange={(e) => setFt(e.target.value)} aria-label={L('allTeams')}>
                    <option value="">{L('allTeams')}</option>
                    {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                            {t.name}
                        </option>
                    ))}
                </select>
                <select value={fp} onChange={(e) => setFp(e.target.value)} aria-label={L('allPositions')}>
                    <option value="">{L('allPositions')}</option>
                    {positions.map((p) => (
                        <option key={p} value={p}>
                            {p}
                        </option>
                    ))}
                </select>
                <select value={fy} onChange={(e) => setFy(e.target.value)} aria-label={L('allYears')}>
                    <option value="">{L('allYears')}</option>
                    {years.map((y) => (
                        <option key={y} value={String(y)}>
                            {y}
                        </option>
                    ))}
                </select>
                <select value={ff} onChange={(e) => setFf(e.target.value)} aria-label={L('allFees')}>
                    <option value="">{L('allFees')}</option>
                    <option value="paid">{L('paid')}</option>
                    <option value="late">{L('late')}</option>
                    <option value="none">{L('noFee')}</option>
                </select>
                {filtered && (
                    <button className="clear-btn" type="button" onClick={clearAll}>
                        {L('clear')}
                    </button>
                )}
            </div>
            <p className="pcount muted small">
                {shown.length} / {players.length} {L('playersLabel')}
            </p>
            {shown.length === 0 ? (
                <p className="muted">{players.length === 0 ? L('none') : L('noMatch')}</p>
            ) : (
                <div className="plist">
                    {shown.map((p) => {
                        const fee = newest[p.id];
                        return (
                            <article className="pcard" key={p.id}>
                                <div className="pcard-top">
                                    <span className="avatar">{p.jersey_no ?? p.full_name.charAt(0)}</span>
                                    <div className="grow">
                                        <strong>{p.full_name}</strong>
                                        <small>{[p.position, p.birth_year, teamName(p.team_id)].filter(Boolean).join(' · ')}</small>
                                    </div>
                                    {fee && <span className={`badge badge-${fee.status === 'paid' ? 'ok' : 'late'}`}>{L(fee.status)}</span>}
                                </div>
                                <div className="pcard-foot">
                                    <CodeChip lang={lang} code={p.code} used={!!p.code_used_at} />
                                    {!!p.code_used_at && (
                                        <button className="btn btn-ghost sm dark" type="button" onClick={() => { if (window.confirm(L('newCodeSure'))) void run(supabase.rpc('reset_player_code', { p_player: p.id })); }}>
                                            {L('newCode')}
                                        </button>
                                    )}
                                    <div className="pcard-acts">
                                        <button className="btn btn-ghost sm dark" type="button" onClick={() => openEdit(p)}>
                                            {L('edit')}
                                        </button>
                                        <button className="btn btn-ghost sm danger" type="button" onClick={() => { if (window.confirm(L('sure'))) void run(supabase.from('players').delete().eq('id', p.id)); }}>
                                            {L('del')}
                                        </button>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
            {form && (
                <div className="sheet-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
                    <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
                        <div className="sheet-head">
                            <h3 id="sheet-title">{editing ? L('editPlayer') : L('newPlayer')}</h3>
                            <button className="sheet-x" type="button" onClick={close} aria-label={L('cancel')}>
                                ×
                            </button>
                        </div>
                        <form className="sheet-body" onSubmit={(e) => { e.preventDefault(); void save(); }}>
                            <label className="field">
                                <span>{L('name')}</span>
                                <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} autoFocus required />
                            </label>
                            <label className="field">
                                <span>{L('position')}</span>
                                <input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
                            </label>
                            <label className="field">
                                <span>{L('year')}</span>
                                <input value={form.birth_year} onChange={(e) => setForm({ ...form, birth_year: e.target.value })} inputMode="numeric" />
                            </label>
                            <label className="field">
                                <span>{L('jersey')}</span>
                                <input value={form.jersey_no} onChange={(e) => setForm({ ...form, jersey_no: e.target.value })} inputMode="numeric" />
                            </label>
                            <label className="field">
                                <span>{L('team')}</span>
                                <TeamSelect L={L} teams={teams} none value={form.team_id} onChange={(v) => setForm({ ...form, team_id: v })} />
                            </label>
                            <div className="sheet-foot">
                                <button className="btn btn-primary" type="submit" disabled={busy}>
                                    {L('save')}
                                </button>
                                <button className="btn btn-ghost dark" type="button" onClick={close}>
                                    {L('cancel')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}

/* ---------- sessions + attendance ---------- */
function Sessions({ L, lang, teams, players, sessions, teachers, run, teamName }: { L: LFn; lang: Lang; teams: Team[]; players: Player[]; sessions: Sess[]; teachers: Teacher[]; run: Run; teamName: (id: string | null) => string }) {
    const [team, setTeam] = useState('');
    const [when, setWhen] = useState('');
    const [pitch, setPitch] = useState('');
    const [open, setOpen] = useState<string | null>(null);
    const [att, setAtt] = useState<Att[]>([]);
    const [teacher, setTeacher] = useState('');
    const tid = team || teams[0]?.id || '';
    const schoolOf = (teamId: string) => teams.find((t) => t.id === teamId)?.school_id ?? null;
    const teachersFor = (teamId: string) => teachers.filter((t) => t.school_id === schoolOf(teamId));
    const loadAtt = async (sid: string) => {
        const r = await supabase.from('attendance').select('*').eq('session_id', sid);
        setAtt((r.data ?? []) as Att[]);
    };
    const fmt = (iso: string) => new Date(iso).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo' });
    if (teams.length === 0) return <p className="muted">{L('needTeam')}</p>;
    return (
        <>
            <form className="form-row wrap-row" onSubmit={async (e) => { e.preventDefault(); if (!when) return; if (await run(supabase.from('sessions').insert({ team_id: tid, starts_at: new Date(when).toISOString(), pitch: pitch.trim(), teacher_id: teacher || null }))) { setWhen(''); setPitch(''); setTeacher(''); } }}>
                <TeamSelect L={L} teams={teams} value={tid} onChange={setTeam} />
                <input type="datetime-local" aria-label={L('when')} value={when} onChange={(e) => setWhen(e.target.value)} />
                <input placeholder={L('pitch')} value={pitch} onChange={(e) => setPitch(e.target.value)} />
                {teachersFor(tid).length > 0 && (
                    <select aria-label={L('teacher')} value={teacher} onChange={(e) => setTeacher(e.target.value)}>
                        <option value="">{L('noTeacher')}</option>
                        {teachersFor(tid).map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
                    </select>
                )}
                <button className="btn btn-primary" type="submit">{L('add')}</button>
            </form>
            {sessions.length === 0 && <p className="muted">{L('none')}</p>}
            <div className="list">
                {sessions.map((s) => (
                    <div className="item col" key={s.id}>
                        <div className="item-top">
                            <div className="grow"><strong>{fmt(s.starts_at)}</strong><small>{teamName(s.team_id)} · {s.pitch}{s.teacher_id ? ` · ${teachers.find((t) => t.id === s.teacher_id)?.full_name ?? ''}` : ''}</small></div>
                            {teachersFor(s.team_id).length > 0 && (
                                <select aria-label={L('teacher')} value={s.teacher_id ?? ''} onChange={(e) => void run(supabase.from('sessions').update({ teacher_id: e.target.value || null }).eq('id', s.id))}>
                                    <option value="">{L('noTeacher')}</option>
                                    {teachersFor(s.team_id).map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
                                </select>
                            )}
                            <button className="btn btn-ghost sm dark" type="button" onClick={async () => { if (open === s.id) setOpen(null); else { setOpen(s.id); await loadAtt(s.id); } }}>{open === s.id ? L('close') : L('markAtt')}</button>
                            <button className="btn btn-ghost sm danger" type="button" onClick={() => { if (window.confirm(L('sure'))) void run(supabase.from('sessions').delete().eq('id', s.id)); }}>{L('del')}</button>
                        </div>
                        {open === s.id && (
                            <div className="att">
                                {players.filter((p) => p.team_id === s.team_id).map((p) => {
                                    const cur = att.find((a) => a.player_id === p.id)?.status;
                                    return (
                                        <div className="att-row" key={p.id}>
                                            <span className="grow">{p.full_name}</span>
                                            {(['present', 'late', 'absent'] as const).map((st) => (
                                                <button key={st} type="button" className={cur === st ? `pill on ${st}` : 'pill'} onClick={async () => { if (await run(supabase.from('attendance').upsert({ session_id: s.id, player_id: p.id, status: st }), false)) await loadAtt(s.id); }}>{L(st)}</button>
                                            ))}
                                        </div>
                                    );
                                })}
                                {players.filter((p) => p.team_id === s.team_id).length === 0 && <p className="muted small">{L('none')}</p>}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </>
    );
}

/* ---------- fees ---------- */
function Fees({ L, players, fees, run }: { L: LFn; players: Player[]; fees: Fee[]; run: Run }) {
    const [month, setMonth] = useState(dayStr(new Date()).slice(0, 7));
    const [edits, setEdits] = useState<Record<string, { amount: string; status: 'paid' | 'late' }>>({});
    const period = monthStart(month);
    const cur = (pid: string) => {
        const f = fees.find((x) => x.player_id === pid && x.period === period);
        return edits[pid] ?? (f ? { amount: String(f.amount), status: f.status } : { amount: '', status: 'late' as const });
    };
    const has = (pid: string) => fees.some((x) => x.player_id === pid && x.period === period);
    return (
        <>
            <div className="form-row">
                <label className="inline">{L('month')} <input type="month" value={month} onChange={(e) => { setMonth(e.target.value); setEdits({}); }} /></label>
            </div>
            {players.length === 0 && <p className="muted">{L('none')}</p>}
            <div className="list">
                {players.map((p) => {
                    const c = cur(p.id);
                    return (
                        <div className="item wrap-row" key={p.id}>
                            <div className="grow"><strong>{p.full_name}</strong><small>{has(p.id) ? '' : L('notSet')}</small></div>
                            <input className="amt" inputMode="decimal" placeholder={L('amount')} value={c.amount} onChange={(e) => setEdits({ ...edits, [p.id]: { ...c, amount: e.target.value.replace(/[^0-9.]/g, '').slice(0, 8) } })} />
                            <button type="button" className={c.status === 'paid' ? 'pill on present' : 'pill'} onClick={() => setEdits({ ...edits, [p.id]: { ...c, status: 'paid' } })}>{L('paid')}</button>
                            <button type="button" className={c.status === 'late' ? 'pill on absent' : 'pill'} onClick={() => setEdits({ ...edits, [p.id]: { ...c, status: 'late' } })}>{L('overdue')}</button>
                            <button className="btn btn-primary sm" type="button" disabled={!c.amount} onClick={async () => { if (await run(supabase.from('fees').upsert({ player_id: p.id, period, amount: Number(c.amount), status: c.status, paid_at: c.status === 'paid' ? new Date().toISOString() : null }, { onConflict: 'player_id,period' }))) { const n = { ...edits }; delete n[p.id]; setEdits(n); } }}>{L('save')}</button>
                        </div>
                    );
                })}
            </div>
        </>
    );
}

/* ---------- coaches ---------- */
function Coaches({ L, coaches, teams, run }: { L: LFn; coaches: Coach[]; teams: Team[]; run: Run }) {
    return (
        <>
            <p className="muted small">{L('coachHint')}</p>
            {coaches.length === 0 && <p className="muted">{L('none')}</p>}
            <div className="list">
                {coaches.map((c) => {
                    const mine = teams.find((t) => t.coach_id === c.id);
                    return (
                        <div className="item wrap-row" key={c.id}>
                            <span className="avatar">{(c.full_name || c.contact).charAt(0)}</span>
                            <div className="grow"><strong>{c.full_name || c.contact}</strong><small>{c.contact}</small></div>
                            <span className={`badge badge-${c.approved ? 'ok' : 'late'}`}>{c.approved ? L('approved') : L('pending')}</span>
                            {c.approved ? (
                                <button className="btn btn-ghost sm danger" type="button" onClick={() => void run(supabase.rpc('admin_set_approval', { p_id: c.id, p_approved: false }))}>{L('revoke')}</button>
                            ) : (
                                <button className="btn btn-primary sm" type="button" onClick={() => void run(supabase.rpc('admin_set_approval', { p_id: c.id, p_approved: true }))}>{L('approve')}</button>
                            )}
                            <select aria-label={L('team')} value={mine?.id ?? ''} disabled={!c.approved} onChange={async (e) => {
                                if (mine) await run(supabase.from('teams').update({ coach_id: null }).eq('id', mine.id), false);
                                if (e.target.value) await run(supabase.from('teams').update({ coach_id: c.id }).eq('id', e.target.value));
                            }}>
                                <option value="">{L('noTeam')}</option>
                                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                            </select>
                        </div>
                    );
                })}
            </div>
        </>
    );
}

function AdminProgress({ lang, players }: { lang: Lang; players: Player[] }) {
    const [pid, setPid] = useState('');
    const [uid, setUid] = useState('');
    useEffect(() => {
        void supabase.auth.getUser().then((u) => setUid(u.data.user?.id ?? ''));
    }, []);
    const sel = pid || players[0]?.id || '';
    if (players.length === 0) return <p className="muted">{D.none[lang]}</p>;
    return (
        <>
            <div className="form-row">
                <select value={sel} onChange={(e) => setPid(e.target.value)}>
                    {players.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                </select>
            </div>
            <ProgressView lang={lang} playerId={sel} canEdit userId={uid} isAdmin />
        </>
    );
}
