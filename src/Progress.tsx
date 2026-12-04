import React, { useCallback, useEffect, useState } from 'react';
import type { Lang } from './i18n';
import { supabase } from './supabase';

export const METRICS = ['technique', 'passing', 'shooting', 'fitness', 'tactics', 'teamwork', 'attitude'] as const;
type Metric = (typeof METRICS)[number];
type Evaluation = { id: string; coach_id: string; eval_date: string; note: string } & Record<Metric, number>;
type AttRow = { status: 'present' | 'absent' | 'late'; sessions: { starts_at: string } | { starts_at: string }[] | null };

const T: Record<string, { ar: string; en: string }> = {
    technique: { ar: 'التحكم بالكرة', en: 'Ball control' },
    passing: { ar: 'التمرير', en: 'Passing' },
    shooting: { ar: 'التسديد', en: 'Shooting' },
    fitness: { ar: 'اللياقة والسرعة', en: 'Fitness and speed' },
    tactics: { ar: 'الفهم التكتيكي', en: 'Game understanding' },
    teamwork: { ar: 'اللعب الجماعي', en: 'Teamwork' },
    attitude: { ar: 'الالتزام والمجهود', en: 'Effort and discipline' },
    title: { ar: 'التقدم والمستوى', en: 'Progress and level' },
    overall: { ar: 'المستوى العام', en: 'Overall level' },
    change: { ar: 'التغيير عن آخر تقييم', en: 'Change since last review' },
    sinceFirst: { ar: 'من أول تقييم', en: 'Since first review' },
    attMonth: { ar: 'حضور الشهر', en: 'Attendance this month' },
    improving: { ar: 'بيتحسن', en: 'Improving' },
    steady: { ar: 'ثابت', en: 'Steady' },
    declining: { ar: 'محتاج متابعة', en: 'Needs attention' },
    first: { ar: 'تقييم أول', en: 'First review' },
    lineTitle: { ar: 'المستوى العام عبر الوقت', en: 'Overall level over time' },
    radarTitle: { ar: 'المهارات: آخر تقييم مقابل اللي قبله', en: 'Skills: latest vs previous review' },
    skillsTitle: { ar: 'كل مهارة وتغيرها', en: 'Each skill and its change' },
    attTitle: { ar: 'الحضور شهر بشهر', en: 'Attendance by month' },
    latest: { ar: 'آخر تقييم', en: 'Latest' },
    previous: { ar: 'اللي قبله', en: 'Previous' },
    none: { ar: 'مفيش تقييمات لسه. المدرب هيضيف أول تقييم قريب.', en: 'No reviews yet. The coach will add the first one soon.' },
    newEval: { ar: 'تقييم جديد', en: 'New review' },
    date: { ar: 'التاريخ', en: 'Date' },
    note: { ar: 'ملاحظة للاعب وولي الأمر (اختياري)', en: 'Note for the player and parent (optional)' },
    save: { ar: 'حفظ التقييم', en: 'Save review' },
    saved: { ar: 'اتحفظ.', en: 'Saved.' },
    history: { ar: 'التقييمات السابقة', en: 'Previous reviews' },
    del: { ar: 'حذف', en: 'Delete' },
    sure: { ar: 'متأكد من الحذف؟', en: 'Delete this?' },
    loading: { ar: 'بنحمل التقدم...', en: 'Loading progress...' },
    scale: { ar: 'من 1 لـ 10', en: '1 to 10' },
    noAtt: { ar: 'مفيش بيانات حضور', en: 'No attendance data' },
};

const GOLD = '#e0a82e';
const NAVY = '#13274a';

const avg = (e: Evaluation) => METRICS.reduce((a, m) => a + e[m], 0) / METRICS.length;
const r1 = (n: number) => Math.round(n * 10) / 10;
const dateFmt = (lang: Lang, d: string, opt: Intl.DateTimeFormatOptions) =>
    new Date(d + 'T12:00:00').toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', opt);

function Delta({ v }: { v: number }) {
    const cls = v > 0.05 ? 'up' : v < -0.05 ? 'down' : 'flat';
    return <span className={`delta ${cls}`}>{v > 0.05 ? '▲' : v < -0.05 ? '▼' : '■'} {Math.abs(r1(v))}</span>;
}

/* ---------- charts (plain SVG) ---------- */
function LineChart({ points }: { points: { label: string; v: number }[] }) {
    const W = 320, H = 150, pl = 28, pr = 12, pt = 12, pb = 26;
    const x = (i: number) => (points.length === 1 ? W / 2 : pl + (i * (W - pl - pr)) / (points.length - 1));
    const y = (v: number) => pt + ((10 - v) * (H - pt - pb)) / 9;
    const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.v)}`).join(' ');
    return (
        <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="line chart">
            {[1, 4, 7, 10].map((g) => (
                <g key={g}>
                    <line x1={pl} x2={W - pr} y1={y(g)} y2={y(g)} stroke="#e4e8f0" />
                    <text x={pl - 6} y={y(g) + 4} fontSize="10" textAnchor="end" fill="#5b6679">{g}</text>
                </g>
            ))}
            <path d={d} fill="none" stroke={GOLD} strokeWidth="3" strokeLinejoin="round" />
            {points.map((p, i) => (
                <g key={i}>
                    <circle cx={x(i)} cy={y(p.v)} r="5" fill={NAVY} stroke="#fff" strokeWidth="2" />
                    <text x={x(i)} y={y(p.v) - 10} fontSize="11" fontWeight="700" textAnchor="middle" fill={NAVY}>{r1(p.v)}</text>
                    <text x={x(i)} y={H - 8} fontSize="10" textAnchor="middle" fill="#5b6679">{p.label}</text>
                </g>
            ))}
        </svg>
    );
}

function Radar({ lang, latest, prev }: { lang: Lang; latest: Evaluation; prev?: Evaluation }) {
    const S = 260, c = S / 2, R = 78;
    const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / METRICS.length;
    const pt = (i: number, v: number) => [c + Math.cos(ang(i)) * R * (v / 10), c + Math.sin(ang(i)) * R * (v / 10)];
    const poly = (e: Evaluation) => METRICS.map((m, i) => pt(i, e[m]).join(',')).join(' ');
    return (
        <svg viewBox={`0 0 ${S} ${S}`} className="chart radar" role="img" aria-label="radar chart">
            {[2.5, 5, 7.5, 10].map((g) => (
                <polygon key={g} points={METRICS.map((_, i) => pt(i, g).join(',')).join(' ')} fill="none" stroke="#e4e8f0" />
            ))}
            {METRICS.map((m, i) => {
                const [lx, ly] = [c + Math.cos(ang(i)) * (R + 28), c + Math.sin(ang(i)) * (R + 20)];
                return (
                    <g key={m}>
                        <line x1={c} y1={c} x2={pt(i, 10)[0]} y2={pt(i, 10)[1]} stroke="#e4e8f0" />
                        <text x={lx} y={ly} fontSize="9.5" textAnchor="middle" fill="#13274a">{T[m][lang]}</text>
                    </g>
                );
            })}
            {prev && <polygon points={poly(prev)} fill="rgba(19,39,74,.08)" stroke="#8fa3c4" strokeWidth="2" strokeDasharray="4 3" />}
            <polygon points={poly(latest)} fill="rgba(242,193,78,.35)" stroke={GOLD} strokeWidth="2.5" />
        </svg>
    );
}

function AttChart({ lang, data }: { lang: Lang; data: { label: string; v: number }[] }) {
    const W = 320, H = 140, pl = 28, pb = 24, pt = 14;
    const bw = Math.min(46, (W - pl) / data.length - 10);
    return (
        <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={T.attTitle[lang]}>
            {[0, 50, 100].map((g) => (
                <g key={g}>
                    <line x1={pl} x2={W} y1={pt + ((100 - g) * (H - pt - pb)) / 100} y2={pt + ((100 - g) * (H - pt - pb)) / 100} stroke="#e4e8f0" />
                    <text x={pl - 5} y={pt + ((100 - g) * (H - pt - pb)) / 100 + 4} fontSize="10" textAnchor="end" fill="#5b6679">{g}</text>
                </g>
            ))}
            {data.map((d, i) => {
                const slot = (W - pl) / data.length;
                const x = pl + i * slot + (slot - bw) / 2;
                const h = ((H - pt - pb) * d.v) / 100;
                return (
                    <g key={i}>
                        <rect x={x} y={H - pb - h} width={bw} height={h} rx="5" fill={d.v >= 75 ? GOLD : d.v >= 50 ? '#f2c14e' : '#e57373'} />
                        <text x={x + bw / 2} y={H - pb - h - 4} fontSize="11" fontWeight="700" textAnchor="middle" fill={NAVY}>{d.v}%</text>
                        <text x={x + bw / 2} y={H - 8} fontSize="10" textAnchor="middle" fill="#5b6679">{d.label}</text>
                    </g>
                );
            })}
        </svg>
    );
}

/* ---------- entry form ---------- */
function EvalForm({ lang, playerId, onSaved }: { lang: Lang; playerId: string; onSaved: () => void }) {
    const init = () => Object.fromEntries(METRICS.map((m) => [m, 5])) as Record<Metric, number>;
    const [v, setV] = useState(init());
    const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
    const [note, setNote] = useState('');
    const [msg, setMsg] = useState<{ t: string; bad: boolean } | null>(null);
    const [busy, setBusy] = useState(false);
    return (
        <form
            className="panel evalform"
            onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                const u = await supabase.auth.getUser();
                const r = await supabase.from('evaluations').insert({ player_id: playerId, coach_id: u.data.user?.id, eval_date: date, note: note.trim(), ...v });
                setBusy(false);
                if (r.error) setMsg({ t: r.error.message, bad: true });
                else {
                    setMsg({ t: T.saved[lang], bad: false });
                    setNote('');
                    setV(init());
                    onSaved();
                }
            }}
        >
            <h3>{T.newEval[lang]} <small className="muted">({T.scale[lang]})</small></h3>
            <label className="inline">{T.date[lang]} <input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
            {METRICS.map((m) => (
                <label className="slider" key={m}>
                    <span>{T[m][lang]}</span>
                    <input type="range" min={1} max={10} value={v[m]} onChange={(e) => setV({ ...v, [m]: Number(e.target.value) })} />
                    <strong>{v[m]}</strong>
                </label>
            ))}
            <textarea rows={2} placeholder={T.note[lang]} value={note} onChange={(e) => setNote(e.target.value)} />
            {msg && <p className={msg.bad ? 'error' : 'notice'}>{msg.t}</p>}
            <button className="btn btn-primary" type="submit" disabled={busy}>{T.save[lang]}</button>
        </form>
    );
}

/* ---------- main view ---------- */
export function ProgressView({ lang, playerId, canEdit, userId, isAdmin }: { lang: Lang; playerId: string; canEdit?: boolean; userId?: string; isAdmin?: boolean }) {
    const [evals, setEvals] = useState<Evaluation[] | null>(null);
    const [att, setAtt] = useState<AttRow[]>([]);
    const [err, setErr] = useState('');

    const load = useCallback(async () => {
        const [a, b] = await Promise.all([
            supabase.from('evaluations').select('*').eq('player_id', playerId).order('eval_date').order('created_at'),
            supabase.from('attendance').select('status, sessions(starts_at)').eq('player_id', playerId),
        ]);
        if (a.error) setErr(a.error.message);
        setEvals((a.data ?? []) as Evaluation[]);
        setAtt((b.data ?? []) as unknown as AttRow[]);
    }, [playerId]);

    useEffect(() => {
        setEvals(null);
        void load();
    }, [load]);

    if (!evals) return <p className="muted">{err || T.loading[lang]}</p>;

    const latest = evals[evals.length - 1];
    const prev = evals.length > 1 ? evals[evals.length - 2] : undefined;
    const first = evals[0];
    const change = latest && prev ? avg(latest) - avg(prev) : 0;
    const trend = !prev ? 'first' : change >= 0.3 ? 'improving' : change <= -0.3 ? 'declining' : 'steady';

    // attendance by month
    const months: Record<string, { p: number; n: number }> = {};
    att.forEach((r) => {
        const s = Array.isArray(r.sessions) ? r.sessions[0] : r.sessions;
        if (!s) return;
        const k = s.starts_at.slice(0, 7);
        months[k] = months[k] ?? { p: 0, n: 0 };
        months[k].n += 1;
        if (r.status !== 'absent') months[k].p += 1;
    });
    const attData = Object.keys(months).sort().slice(-6).map((k) => ({
        label: dateFmt(lang, k + '-01', { month: 'short' }),
        v: Math.round((100 * months[k].p) / months[k].n),
    }));
    const thisMonth = new Date().toISOString().slice(0, 7);
    const attNow = months[thisMonth] ? Math.round((100 * months[thisMonth].p) / months[thisMonth].n) : attData.length ? attData[attData.length - 1].v : null;

    return (
        <div className="progress">
            <h3 className="prog-h">{T.title[lang]}</h3>
            {!latest ? (
                <p className="muted">{T.none[lang]}</p>
            ) : (
                <>
                    <div className="kpis">
                        <div className="kpi"><small>{T.overall[lang]}</small><strong>{r1(avg(latest))}<em>/10</em></strong></div>
                        <div className="kpi"><small>{T.change[lang]}</small><strong>{prev ? <Delta v={change} /> : '-'}</strong></div>
                        <div className="kpi"><small>{T.sinceFirst[lang]}</small><strong>{evals.length > 1 ? <Delta v={avg(latest) - avg(first)} /> : '-'}</strong></div>
                        <div className="kpi"><small>{T.attMonth[lang]}</small><strong>{attNow === null ? '-' : `${attNow}%`}</strong></div>
                    </div>
                    <p className={`trend ${trend}`}>{T[trend].ar && T[trend][lang]}</p>
                    <div className="charts" dir="ltr">
                        <div className="panel">
                            <h4>{T.lineTitle[lang]}</h4>
                            <LineChart points={evals.map((e) => ({ label: dateFmt(lang, e.eval_date, { month: 'short', day: 'numeric' }), v: avg(e) }))} />
                        </div>
                        <div className="panel">
                            <h4>{T.radarTitle[lang]}</h4>
                            <Radar lang={lang} latest={latest} prev={prev} />
                            <p className="legend"><span className="lg-item"><i className="lg gold" />{T.latest[lang]}</span>{prev && <span className="lg-item"><i className="lg grey" />{T.previous[lang]}</span>}</p>
                        </div>
                        <div className="panel">
                            <h4>{T.attTitle[lang]}</h4>
                            {attData.length ? <AttChart lang={lang} data={attData} /> : <p className="muted small">{T.noAtt[lang]}</p>}
                        </div>
                    </div>
                    <div className="panel skills">
                        <h4>{T.skillsTitle[lang]}</h4>
                        {METRICS.map((m) => (
                            <div className="skill" key={m}>
                                <span>{T[m][lang]}</span>
                                <div className="meter"><span style={{ width: `${latest[m] * 10}%` }} /></div>
                                <strong>{latest[m]}</strong>
                                {prev ? <Delta v={latest[m] - prev[m]} /> : <span />}
                            </div>
                        ))}
                    </div>
                </>
            )}
            {canEdit && <EvalForm lang={lang} playerId={playerId} onSaved={load} />}
            {evals.length > 0 && (
                <div className="panel">
                    <h4>{T.history[lang]}</h4>
                    {[...evals].reverse().map((e) => (
                        <div className="hist" key={e.id}>
                            <div className="hist-top">
                                <strong>{dateFmt(lang, e.eval_date, { day: 'numeric', month: 'long', year: 'numeric' })}</strong>
                                <span className="badge badge-ok">{r1(avg(e))}/10</span>
                                {canEdit && (isAdmin || e.coach_id === userId) && (
                                    <button type="button" className="btn btn-ghost sm danger" onClick={async () => { if (window.confirm(T.sure[lang])) { await supabase.from('evaluations').delete().eq('id', e.id); await load(); } }}>{T.del[lang]}</button>
                                )}
                            </div>
                            {e.note && <p className="muted small">{e.note}</p>}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
