import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { supabase } from './supabase';
import { t, type Lang } from './i18n';
import logo from './brand/logo.png';

type Player = { id: string; team_id: string | null; full_name: string; position: string; birth_year: number | null; jersey_no: number | null };
type Sess = { id: string; starts_at: string; pitch: string };
type Att = { session_id: string; status: 'present' | 'late' | 'absent' };
type Eval = { id: string; eval_date: string; note: string } & Record<Metric, number>;
type Metric = 'technique' | 'passing' | 'shooting' | 'fitness' | 'tactics' | 'teamwork' | 'attitude';

const METRICS: Metric[] = ['technique', 'passing', 'shooting', 'fitness', 'tactics', 'teamwork', 'attitude'];
const TZ = 'Africa/Cairo';
const pad = (n: number) => String(n).padStart(2, '0');

function monthBounds(key: string) {
    const [y, m] = key.split('-').map(Number);
    const start = new Date(y, m - 1, 1, 0, 0, 0);
    const end = new Date(y, m, 1, 0, 0, 0);
    return { start, end };
}

function shiftMonth(key: string, delta: number) {
    const [y, m] = key.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/** A month of one player: attendance and coach reviews, laid out to print or save as a PDF. */
export function ReportView({ lang }: { lang: Lang }) {
    const { playerId = '' } = useParams();
    const [params, setParams] = useSearchParams();
    const now = new Date();
    const current = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
    const month = /^\d{4}-\d{2}$/.test(params.get('m') ?? '') ? (params.get('m') as string) : current;

    const [player, setPlayer] = useState<Player | null>(null);
    const [team, setTeam] = useState('');
    const [sessions, setSessions] = useState<Sess[]>([]);
    const [att, setAtt] = useState<Att[]>([]);
    const [evals, setEvals] = useState<Eval[]>([]);
    const [state, setState] = useState<'loading' | 'ready' | 'denied' | 'missing'>('loading');
    const [error, setError] = useState('');

    const monthLabel = useMemo(
        () => new Date(`${month}-01T12:00:00`).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric' }),
        [month, lang],
    );

    useEffect(() => {
        let live = true;
        setState('loading');
        const { start, end } = monthBounds(month);
        (async () => {
            const pr = await supabase.from('players').select('*').eq('id', playerId).maybeSingle();
            if (!live) return;
            if (pr.error) {
                setError(pr.error.message);
                setState('denied');
                return;
            }
            if (!pr.data) {
                setState('missing');
                return;
            }
            const p = pr.data as Player;
            setPlayer(p);
            const [tr, sr, er] = await Promise.all([
                p.team_id ? supabase.from('teams').select('name').eq('id', p.team_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
                supabase
                    .from('sessions')
                    .select('id,starts_at,pitch')
                    .gte('starts_at', start.toISOString())
                    .lt('starts_at', end.toISOString())
                    .order('starts_at'),
                supabase
                    .from('evaluations')
                    .select('*')
                    .eq('player_id', p.id)
                    .gte('eval_date', `${month}-01`)
                    .lte('eval_date', `${month}-31`)
                    .order('eval_date'),
            ]);
            if (!live) return;
            const bad = [tr, sr, er].find((r) => r.error);
            if (bad?.error) setError(bad.error.message);
            setTeam(((tr.data as { name: string } | null)?.name ?? '') as string);
            const rows = (sr.data ?? []) as Sess[];
            setSessions(rows);
            setEvals((er.data ?? []) as Eval[]);
            if (rows.length) {
                const ar = await supabase
                    .from('attendance')
                    .select('session_id,status')
                    .eq('player_id', p.id)
                    .in('session_id', rows.map((s) => s.id));
                if (!live) return;
                setAtt((ar.data ?? []) as Att[]);
            } else {
                setAtt([]);
            }
            setState('ready');
        })().catch((e: Error) => {
            if (!live) return;
            setError(e.message);
            setState('denied');
        });
        return () => {
            live = false;
        };
    }, [playerId, month]);

    // a sensible file name when the page is saved as a PDF
    useEffect(() => {
        if (!player) return;
        const before = document.title;
        document.title = `${player.full_name} - ${monthLabel}`;
        return () => {
            document.title = before;
        };
    }, [player, monthLabel]);

    const counts = useMemo(() => {
        const c = { present: 0, late: 0, absent: 0, none: 0 };
        sessions.forEach((s) => {
            const st = att.find((a) => a.session_id === s.id)?.status;
            if (st) c[st] += 1;
            else c.none += 1;
        });
        return c;
    }, [sessions, att]);

    const attended = counts.present + counts.late;
    const marked = sessions.length - counts.none;
    const percent = marked ? Math.round((attended / marked) * 100) : 0;

    const avgOf = (e: Eval) => METRICS.reduce((a, m) => a + Number(e[m]), 0) / METRICS.length;
    const overall = evals.length ? Math.round((evals.reduce((a, e) => a + avgOf(e), 0) / evals.length) * 10) / 10 : 0;
    const skillAvg = (m: Metric) =>
        evals.length ? Math.round((evals.reduce((a, e) => a + Number(e[m]), 0) / evals.length) * 10) / 10 : 0;

    const fmtDate = (iso: string, withTime = false) =>
        new Date(iso).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
            timeZone: TZ,
        });

    if (state === 'loading') return <section className="wrap dash"><p className="muted">{t(lang, 'dash.loading')}</p></section>;
    if (state === 'denied' || state === 'missing') {
        return (
            <section className="wrap empty">
                <h1>{t(lang, 'rep.noAccess')}</h1>
                <p className="muted">{t(lang, 'rep.noAccessBody')}</p>
                <p><Link className="link-btn gold" to="/dashboard">{t(lang, 'rep.back')}</Link></p>
                {error && <p className="muted small">{error}</p>}
            </section>
        );
    }
    if (!player) return null;

    return (
        <section className="wrap report">
            <div className="rep-tools no-print">
                <Link className="link-btn gold" to="/dashboard">{t(lang, 'rep.back')}</Link>
                <div className="rep-month">
                    <button type="button" className="btn btn-ghost sm dark" onClick={() => setParams({ m: shiftMonth(month, -1) })} aria-label={t(lang, 'rep.prev')}>›</button>
                    <strong>{monthLabel}</strong>
                    <button type="button" className="btn btn-ghost sm dark" disabled={month >= current} onClick={() => setParams({ m: shiftMonth(month, 1) })} aria-label={t(lang, 'rep.next')}>‹</button>
                </div>
                <button type="button" className="btn btn-primary" onClick={() => window.print()}>{t(lang, 'rep.pdf')}</button>
            </div>

            <article className="rep-sheet">
                <header className="rep-head">
                    <img src={logo} alt="" width={52} height={52} />
                    <div className="grow">
                        <strong>{t(lang, 'brand')}</strong>
                        <small>{t(lang, 'brandSub')}</small>
                    </div>
                    <div className="rep-title">
                        <strong>{t(lang, 'rep.title')}</strong>
                        <small>{monthLabel}</small>
                    </div>
                </header>

                <div className="rep-player">
                    <div>
                        <h1>{player.full_name}</h1>
                        <p className="muted small">
                            {[team, player.position, player.birth_year ? `${t(lang, 'dash.year')} ${player.birth_year}` : ''].filter(Boolean).join(' · ')}
                        </p>
                    </div>
                    {player.jersey_no != null && <span className="rep-jersey">{player.jersey_no}</span>}
                </div>

                <div className="rep-kpis">
                    <div className="kpi"><small>{t(lang, 'rep.attendance')}</small><strong>{percent}%</strong><em>{attended} / {marked || 0}</em></div>
                    <div className="kpi"><small>{t(lang, 'att.present')}</small><strong>{counts.present}</strong></div>
                    <div className="kpi"><small>{t(lang, 'att.late')}</small><strong>{counts.late}</strong></div>
                    <div className="kpi"><small>{t(lang, 'att.absent')}</small><strong>{counts.absent}</strong></div>
                    <div className="kpi"><small>{t(lang, 'rep.reviews')}</small><strong>{evals.length}</strong></div>
                    <div className="kpi"><small>{t(lang, 'rep.overall')}</small><strong>{overall || '-'}</strong><em>{t(lang, 'rep.outOf10')}</em></div>
                </div>

                <h2 className="rep-h">{t(lang, 'rep.attendanceTitle')}</h2>
                {!sessions.length ? (
                    <p className="muted">{t(lang, 'rep.noSessions')}</p>
                ) : (
                    <table className="rep-table">
                        <thead>
                            <tr><th>{t(lang, 'rep.session')}</th><th>{t(lang, 'att.pitch')}</th><th>{t(lang, 'rep.status')}</th></tr>
                        </thead>
                        <tbody>
                            {sessions.map((s) => {
                                const st = att.find((a) => a.session_id === s.id)?.status;
                                return (
                                    <tr key={s.id}>
                                        <td>{fmtDate(s.starts_at, true)}</td>
                                        <td>{s.pitch || '-'}</td>
                                        <td><span className={`rep-pill ${st ?? 'none'}`}>{t(lang, st ? `att.${st}` : 'att.none')}</span></td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}

                <h2 className="rep-h">{t(lang, 'rep.reviewsTitle')}</h2>
                {!evals.length ? (
                    <p className="muted">{t(lang, 'rep.noReviews')}</p>
                ) : (
                    <>
                        <div className="rep-skills">
                            {METRICS.map((m) => (
                                <div className="rep-skill" key={m}>
                                    <span>{t(lang, `skill.${m}`)}</span>
                                    <div className="meter"><span style={{ width: `${skillAvg(m) * 10}%` }} /></div>
                                    <strong>{skillAvg(m)}</strong>
                                </div>
                            ))}
                        </div>
                        <div className="rep-notes">
                            {evals.map((e) => (
                                <div className="rep-note" key={e.id}>
                                    <div className="rep-note-top">
                                        <strong>{fmtDate(`${e.eval_date}T12:00:00`)}</strong>
                                        <span className="muted small">{t(lang, 'rep.average')}: {Math.round(avgOf(e) * 10) / 10}/10</span>
                                    </div>
                                    {e.note && <p>{e.note}</p>}
                                </div>
                            ))}
                        </div>
                    </>
                )}

                <footer className="rep-foot muted small">{t(lang, 'rep.footer')}</footer>
            </article>
        </section>
    );
}
