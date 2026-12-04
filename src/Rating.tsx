import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import type { Lang } from './i18n';

const METRICS = ['technique', 'passing', 'shooting', 'fitness', 'tactics', 'teamwork', 'attitude'] as const;
type Metric = (typeof METRICS)[number];
type Evaluation = { id: string; eval_date: string; note: string } & Record<Metric, number>;

const L: Record<string, { ar: string; en: string }> = {
    title: { ar: 'التقييم الشهري', en: 'Monthly rating' },
    none: { ar: 'المدرب لسه ما سجّلش تقييم. أول تقييم هيظهر هنا.', en: 'No review yet. The first one shows up here.' },
    outOf: { ar: 'من ١٠', en: 'out of 10' },
    vsLast: { ar: 'عن التقييم اللي قبله', en: 'vs the previous review' },
    trend: { ar: 'المستوى عبر التقييمات', en: 'Level across reviews' },
    note: { ar: 'ملاحظة المدرب', en: 'Coach note' },
    technique: { ar: 'التحكم بالكرة', en: 'Ball control' },
    passing: { ar: 'التمرير', en: 'Passing' },
    shooting: { ar: 'التسديد', en: 'Shooting' },
    fitness: { ar: 'اللياقة والسرعة', en: 'Fitness and speed' },
    tactics: { ar: 'الفهم التكتيكي', en: 'Game understanding' },
    teamwork: { ar: 'اللعب الجماعي', en: 'Teamwork' },
    attitude: { ar: 'الالتزام والمجهود', en: 'Effort and discipline' },
};

const T = (lang: Lang, k: string) => L[k]?.[lang] ?? k;
const avg = (e: Evaluation) => METRICS.reduce((a, m) => a + Number(e[m] ?? 0), 0) / METRICS.length;
const r1 = (n: number) => Math.round(n * 10) / 10;
const dateFmt = (lang: Lang, d: string) =>
    new Date(`${d}T12:00:00`).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long' });

/** A compact rating card: overall score, change, a small trend line and the skills. */
export function MonthlyRating({ lang, playerId, name }: { lang: Lang; playerId: string; name: string }) {
    const [rows, setRows] = useState<Evaluation[] | null>(null);
    const [err, setErr] = useState('');

    useEffect(() => {
        let live = true;
        setRows(null);
        supabase
            .from('evaluations')
            .select('*')
            .eq('player_id', playerId)
            .order('eval_date', { ascending: false })
            .limit(6)
            .then(({ data, error }) => {
                if (!live) return;
                if (error) setErr(error.message);
                setRows((data ?? []) as Evaluation[]);
            });
        return () => {
            live = false;
        };
    }, [playerId]);

    if (!rows) return null;
    if (!rows.length) {
        return (
            <section className="panel rating">
                <h3>{T(lang, 'title')}{name ? ` · ${name}` : ''}</h3>
                <p className="muted small">{err || T(lang, 'none')}</p>
            </section>
        );
    }

    const latest = rows[0];
    const prev = rows[1];
    const overall = r1(avg(latest));
    const delta = prev ? r1(avg(latest) - avg(prev)) : 0;
    const series = [...rows].reverse().map((e) => avg(e));
    const W = 240;
    const H = 56;
    const step = series.length > 1 ? W / (series.length - 1) : W;
    const y = (v: number) => H - ((v / 10) * (H - 8) + 4);
    const points = series.map((v, i) => `${Math.round(i * step)},${Math.round(y(v))}`).join(' ');

    return (
        <section className="panel rating">
            <h3>{T(lang, 'title')}{name ? ` · ${name}` : ''}</h3>
            <div className="rating-top">
                <div className="rating-score">
                    <strong>{overall}</strong>
                    <small>{T(lang, 'outOf')}</small>
                </div>
                <div className="rating-meta">
                    <span className="muted small">{dateFmt(lang, latest.eval_date)}</span>
                    {prev && (
                        <span className={`delta ${delta > 0.05 ? 'up' : delta < -0.05 ? 'down' : 'flat'}`}>
                            {delta > 0.05 ? '▲' : delta < -0.05 ? '▼' : '■'} {Math.abs(delta)} {T(lang, 'vsLast')}
                        </span>
                    )}
                    <svg viewBox={`0 0 ${W} ${H}`} className="rating-line" role="img" aria-label={T(lang, 'trend')}>
                        <polyline points={points} fill="none" stroke="#e0a82e" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                        {series.map((v, i) => (
                            <circle key={i} cx={Math.round(i * step)} cy={Math.round(y(v))} r="3" fill="#13274a" />
                        ))}
                    </svg>
                </div>
            </div>
            <div className="rating-bars">
                {METRICS.map((m) => (
                    <div className="rating-row" key={m}>
                        <small>{T(lang, m)}</small>
                        <span className="rating-bar">
                            <span style={{ width: `${Number(latest[m] ?? 0) * 10}%` }} />
                        </span>
                        <strong>{Number(latest[m] ?? 0)}</strong>
                    </div>
                ))}
            </div>
            {latest.note && (
                <p className="muted small rating-note">
                    <strong>{T(lang, 'note')}: </strong>
                    {latest.note}
                </p>
            )}
        </section>
    );
}
