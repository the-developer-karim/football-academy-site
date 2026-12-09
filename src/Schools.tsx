import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from './supabase';

export type School = {
    id: string;
    name: string;
    contact: string;
    billing_mode: 'school' | 'parents' | 'both';
    active: boolean;
    created_at: string;
};

export type SchoolStat = {
    school_id: string;
    teams: number;
    players: number;
    sessions: number;
    upcoming: number;
    attendance_rows: number;
    present_rows: number;
    fees_paid: number;
    fees_late: number;
};

export type Teacher = {
    id: string;
    school_id: string;
    full_name: string;
    contact: string;
    pay_type: 'per_session' | 'contract';
    active: boolean;
    sessions_total: number;
    sessions_worked: number;
    sessions_upcoming: number;
};

type TeamRef = { id: string; name: string; school_id: string | null };
type PlayerRef = { id: string; full_name: string; team_id: string | null; school_id: string | null };

type Run = (p: PromiseLike<{ error: { message: string } | null }>, ok?: boolean) => Promise<boolean>;
type LFn = (k: string) => string;

const money = (v: number) => new Intl.NumberFormat('en-EG', { maximumFractionDigits: 0 }).format(v);

export function Schools({ L, schools, stats, teams, players, teachers, run }: {
    L: LFn;
    schools: School[];
    stats: SchoolStat[];
    teams: TeamRef[];
    players: PlayerRef[];
    teachers: Teacher[];
    run: Run;
}) {
    const [name, setName] = useState('');
    const [contact, setContact] = useState('');
    const [mode, setMode] = useState<School['billing_mode']>('parents');
    const [edit, setEdit] = useState<string | null>(null);
    const [draft, setDraft] = useState({ name: '', contact: '', billing_mode: 'parents' as School['billing_mode'] });
    const [open, setOpen] = useState<string | null>(null);

    const stat = (id: string) => stats.find((s) => s.school_id === id);
    const pct = (s?: SchoolStat) => {
        if (!s || !s.attendance_rows) return 0;
        return Math.round((Number(s.present_rows) / Number(s.attendance_rows)) * 100);
    };
    const modeLabel = (m: School['billing_mode']) =>
        m === 'school' ? L('schoolPays') : m === 'parents' ? L('parentsPay') : L('both');

    return (
        <>
            <form
                className="form-row"
                onSubmit={async (e) => {
                    e.preventDefault();
                    if (!name.trim()) return;
                    if (await run(supabase.from('schools').insert({ name: name.trim(), contact: contact.trim(), billing_mode: mode }))) {
                        setName('');
                        setContact('');
                        setMode('parents');
                    }
                }}
            >
                <input placeholder={L('name')} value={name} onChange={(e) => setName(e.target.value)} />
                <input placeholder={L('contact')} value={contact} onChange={(e) => setContact(e.target.value)} />
                <select value={mode} onChange={(e) => setMode(e.target.value as School['billing_mode'])}>
                    <option value="parents">{L('parentsPay')}</option>
                    <option value="school">{L('schoolPays')}</option>
                    <option value="both">{L('both')}</option>
                </select>
                <button className="btn btn-primary" type="submit">{L('add')}</button>
            </form>

            {schools.length === 0 && <p className="muted">{L('noSchools')}</p>}

            <div className="list">
                {schools.map((s) => {
                    const st = stat(s.id);
                    const schoolTeams = teams.filter((t) => t.school_id === s.id);
                    const freeTeams = teams.filter((t) => t.school_id !== s.id);
                    // a player's own school wins; otherwise they belong to their team's school
                    const inTeam = (p: PlayerRef) => !!p.team_id && schoolTeams.some((t) => t.id === p.team_id);
                    const schoolPlayers = players.filter((p) => p.school_id === s.id || (!p.school_id && inTeam(p)));
                    const schoolTeachers = teachers.filter((t) => t.school_id === s.id);
                    const freePlayers = players.filter((p) => p.school_id !== s.id && (p.school_id !== null || !inTeam(p)));
                    return (
                        <div className="item school" key={s.id}>
                            {edit === s.id ? (
                                <>
                                    <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                                    <input value={draft.contact} onChange={(e) => setDraft({ ...draft, contact: e.target.value })} />
                                    <select
                                        value={draft.billing_mode}
                                        onChange={(e) => setDraft({ ...draft, billing_mode: e.target.value as School['billing_mode'] })}
                                    >
                                        <option value="parents">{L('parentsPay')}</option>
                                        <option value="school">{L('schoolPays')}</option>
                                        <option value="both">{L('both')}</option>
                                    </select>
                                    <button
                                        className="btn btn-primary"
                                        type="button"
                                        onClick={async () => {
                                            if (
                                                await run(
                                                    supabase
                                                        .from('schools')
                                                        .update({ name: draft.name.trim(), contact: draft.contact.trim(), billing_mode: draft.billing_mode })
                                                        .eq('id', s.id),
                                                )
                                            ) {
                                                setEdit(null);
                                            }
                                        }}
                                    >
                                        {L('save')}
                                    </button>
                                    <button className="btn btn-ghost" type="button" onClick={() => setEdit(null)}>{L('cancel')}</button>
                                </>
                            ) : (
                                <>
                                    <div className="school-head">
                                        <strong>{s.name}</strong>
                                        <span className={`badge badge-${s.active ? 'ok' : 'late'}`}>{s.active ? L('active') : L('inactive')}</span>
                                        <span className="badge">{modeLabel(s.billing_mode)}</span>
                                        {schoolTeachers.length > 0 && <span className="badge">{schoolTeachers.length} {L('teachers')}</span>}
                                        {s.contact && <small className="muted">{s.contact}</small>}
                                    </div>
                                    <div className="stats-grid stats-6 school-stats">
                                        <div className="stat"><small>{L('teams')}</small><strong>{st?.teams ?? 0}</strong></div>
                                        <div className="stat"><small>{L('players')}</small><strong>{st?.players ?? 0}</strong></div>
                                        <div className="stat"><small>{L('sessions')}</small><strong>{st?.sessions ?? 0}</strong></div>
                                        <div className="stat"><small>{L('upcoming')}</small><strong>{st?.upcoming ?? 0}</strong></div>
                                        <div className="stat"><small>{L('attendance')}</small><strong>{pct(st)}%</strong></div>
                                        <div className="stat">
                                            <small>{L('fees')}</small>
                                            <strong className="fees-split">
                                                <span>{L('paid')} {money(Number(st?.fees_paid ?? 0))}</span>
                                                <span>{L('overdue')} {money(Number(st?.fees_late ?? 0))}</span>
                                            </strong>
                                        </div>
                                    </div>
                                    <div className="school-actions">
                                        <Link className="btn btn-ghost" to={`/school-report/${s.id}`}>{L('monthReport')}</Link>
                                        <button className="btn btn-ghost" type="button" onClick={() => setOpen(open === s.id ? null : s.id)}>
                                            {open === s.id ? L('cancel') : L('manage')}
                                        </button>
                                        <button
                                            className="btn btn-ghost"
                                            type="button"
                                            onClick={() => {
                                                setEdit(s.id);
                                                setDraft({ name: s.name, contact: s.contact, billing_mode: s.billing_mode });
                                            }}
                                        >
                                            {L('edit')}
                                        </button>
                                        <button
                                            className="btn btn-ghost"
                                            type="button"
                                            onClick={() => {
                                                if (!window.confirm(L('sure'))) return;
                                                void run(supabase.from('schools').delete().eq('id', s.id));
                                            }}
                                        >
                                            {L('del')}
                                        </button>
                                        <button
                                            className="btn btn-ghost"
                                            type="button"
                                            onClick={() => void run(supabase.from('schools').update({ active: !s.active }).eq('id', s.id))}
                                        >
                                            {s.active ? L('deactivate') : L('activate')}
                                        </button>
                                    </div>
                                </>
                            )}

                            {open === s.id && (
                                <div className="school-attach three">
                                    <div className="attach-col">
                                        <h3>{L('teams')} ({schoolTeams.length})</h3>
                                        <select
                                            value=""
                                            onChange={(e) => {
                                                if (!e.target.value) return;
                                                void run(supabase.from('teams').update({ school_id: s.id }).eq('id', e.target.value));
                                            }}
                                        >
                                            <option value="">{L('attachTeam')}</option>
                                            {freeTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                                        </select>
                                        <div className="schips">
                                            {schoolTeams.map((t) => (
                                                <button
                                                    key={t.id}
                                                    type="button"
                                                    className="schip"
                                                    title={L('detach')}
                                                    onClick={() => void run(supabase.from('teams').update({ school_id: null }).eq('id', t.id))}
                                                >
                                                    {t.name} ×
                                                </button>
                                            ))}
                                            {schoolTeams.length === 0 && <small className="muted">{L('none')}</small>}
                                        </div>
                                    </div>
                                    <div className="attach-col">
                                        <h3>{L('players')} ({schoolPlayers.length})</h3>
                                        <select
                                            value=""
                                            onChange={(e) => {
                                                if (!e.target.value) return;
                                                void run(supabase.from('players').update({ school_id: s.id }).eq('id', e.target.value));
                                            }}
                                        >
                                            <option value="">{L('attachPlayer')}</option>
                                            {freePlayers.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                                        </select>
                                        <div className="schips">
                                            {schoolPlayers.map((p) => (
                                                <button
                                                    key={p.id}
                                                    type="button"
                                                    className="schip"
                                                    title={p.school_id === s.id ? L('detach') : L('viaTeam')}
                                                    onClick={() => {
                                                        if (p.school_id === s.id) void run(supabase.from('players').update({ school_id: null }).eq('id', p.id));
                                                    }}
                                                >
                                                    {p.full_name}
                                                    {p.school_id === s.id ? ' ×' : ''}
                                                </button>
                                            ))}
                                            {schoolPlayers.length === 0 && <small className="muted">{L('none')}</small>}
                                        </div>
                                    </div>
                                    <TeachersPanel L={L} school={s} teachers={schoolTeachers} run={run} />
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </>
    );
}

/* ---------- school teachers ---------- */
function TeachersPanel({ L, school, teachers, run }: { L: LFn; school: School; teachers: Teacher[]; run: Run }) {
    const [name, setName] = useState('');
    const [contact, setContact] = useState('');
    const [pay, setPay] = useState<Teacher['pay_type']>('per_session');
    return (
        <div className="attach-col">
            <h3>{L('teachers')} ({teachers.length})</h3>
            <p className="muted small">{L('teacherHint')}</p>
            <form
                className="form-row"
                onSubmit={async (e) => {
                    e.preventDefault();
                    if (!name.trim()) return;
                    if (
                        await run(
                            supabase.from('school_teachers').insert({
                                school_id: school.id,
                                full_name: name.trim(),
                                contact: contact.trim(),
                                pay_type: pay,
                            }),
                        )
                    ) {
                        setName('');
                        setContact('');
                        setPay('per_session');
                    }
                }}
            >
                <input placeholder={L('teacherName')} value={name} onChange={(e) => setName(e.target.value)} />
                <input placeholder={L('contact')} value={contact} onChange={(e) => setContact(e.target.value)} />
                <select aria-label={L('payType')} value={pay} onChange={(e) => setPay(e.target.value as Teacher['pay_type'])}>
                    <option value="per_session">{L('perSession')}</option>
                    <option value="contract">{L('contract')}</option>
                </select>
                <button className="btn btn-primary sm" type="submit">{L('add')}</button>
            </form>
            <div className="list">
                {teachers.map((t) => (
                    <div className="item wrap-row" key={t.id}>
                        <div className="grow">
                            <strong>{t.full_name}</strong>
                            <small>{t.contact || L('none')}</small>
                        </div>
                        <select
                            aria-label={L('payType')}
                            value={t.pay_type}
                            onChange={(e) => void run(supabase.from('school_teachers').update({ pay_type: e.target.value }).eq('id', t.id))}
                        >
                            <option value="per_session">{L('perSession')}</option>
                            <option value="contract">{L('contract')}</option>
                        </select>
                        {t.pay_type === 'per_session' && (
                            <span className="badge badge-ok">
                                {t.sessions_worked} {L('sessionsOf')} {t.sessions_total} {L('sessionsWord')}
                            </span>
                        )}
                        {!t.active && <span className="badge badge-late">{L('inactive')}</span>}
                        <button
                            className="btn btn-ghost sm"
                            type="button"
                            onClick={() => void run(supabase.from('school_teachers').update({ active: !t.active }).eq('id', t.id))}
                        >
                            {t.active ? L('deactivate') : L('activate')}
                        </button>
                        {/* a teacher who already has sessions is never deleted: the sessions carry the pay history */}
                        {t.sessions_total === 0 && (
                            <button
                                className="btn btn-ghost sm danger"
                                type="button"
                                onClick={() => {
                                    if (!window.confirm(L('sure'))) return;
                                    void run(supabase.from('school_teachers').delete().eq('id', t.id));
                                }}
                            >
                                {L('del')}
                            </button>
                        )}
                    </div>
                ))}
                {teachers.length === 0 && <small className="muted">{L('noTeachers')}</small>}
            </div>
        </div>
    );
}
