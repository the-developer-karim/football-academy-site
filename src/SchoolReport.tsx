import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { supabase } from './supabase';
import type { Lang } from './i18n';
import logo from './brand/logo.png';

type TeamRow = { team: string; players: number; sessions: number; present: number; absent: number };
type Totals = {
    players: number;
    sessions: number;
    present: number;
    absent: number;
    fees_count: number;
    fees_paid: number;
    fees_late: number;
    paid_amount: number;
    late_amount: number;
};
type Data = { school: string; month: string; teams: TeamRow[]; totals: Totals };

const T = (lang: Lang, ar: string, en: string) => (lang === 'ar' ? ar : en);
const pad = (n: number) => String(n).padStart(2, '0');

function shiftMonth(key: string, delta: number) {
    const [y, m] = key.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

const pct = (present: number, absent: number) => {
    const total = present + absent;
    return total ? Math.round((present / total) * 100) : 0;
};

/** One school, one month: who played, who came, and the fees of that month, laid out to print. */
export function SchoolReportView({ lang }: { lang: Lang }) {
    const { schoolId = '' } = useParams();
    const [params, setParams] = useSearchParams();
    const now = new Date();
    const current = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
    const month = /^\d{4}-\d{2}$/.test(params.get('m') ?? '') ? (params.get('m') as string) : current;

    const [data, setData] = useState<Data | null>(null);
    const [state, setState] = useState<'loading' | 'ready' | 'denied'>('loading');
    const [error, setError] = useState('');

    const monthLabel = useMemo(
        () => new Date(`${month}-01T12:00:00`).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric' }),
        [month, lang],
    );
    const money = (n: number) =>
        `${new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { maximumFractionDigits: 0 }).format(Number(n) || 0)} ${T(lang, 'جنيه', 'EGP')}`;

    useEffect(() => {
        let live = true;
        setState('loading');
        (async () => {
            const { data: row, error: er } = await supabase.rpc('school_month_report', { p_school: schoolId, p_month: `${month}-01` });
            if (!live) return;
            if (er) {
                setError(er.message);
                setState('denied');
                return;
            }
            setData(row as Data);
            setState('ready');
        })();
        return () => {
            live = false;
        };
    }, [schoolId, month]);

    if (state === 'loading') return <section className="wrap dash"><p className="muted">{T(lang, 'بنحمل التقرير...', 'Loading the report...')}</p></section>;
    if (state === 'denied' || !data) {
        return (
            <section className="wrap empty">
                <h1>{T(lang, 'التقرير ده للإدارة بس.', 'This report is for the admin only.')}</h1>
                <p><Link className="link-btn gold" to="/dashboard">{T(lang, 'رجوع', 'Back')}</Link></p>
                {error && <p className="muted small">{error}</p>}
            </section>
        );
    }

    const tot = data.totals;
    const overall = pct(tot.present, tot.absent);

    return (
        <section className="wrap report">
            <div className="rep-tools no-print">
                <Link className="link-btn gold" to="/dashboard">{T(lang, 'رجوع', 'Back')}</Link>
                <div className="rep-month">
                    <button type="button" className="btn btn-ghost sm dark" onClick={() => setParams({ m: shiftMonth(month, -1) })} aria-label={T(lang, 'الشهر اللي فات', 'Previous month')}>›</button>
                    <strong>{monthLabel}</strong>
                    <button type="button" className="btn btn-ghost sm dark" disabled={month >= current} onClick={() => setParams({ m: shiftMonth(month, 1) })} aria-label={T(lang, 'الشهر الجاي', 'Next month')}>‹</button>
                </div>
                <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                    {T(lang, 'طباعة / حفظ PDF', 'Print / save PDF')}
                </button>
            </div>

            <article className="rep-sheet">
                <header className="rep-head">
                    <img src={logo} alt="" width={52} height={52} />
                    <div className="grow">
                        <strong>{T(lang, 'أكاديمية البشير لكرة القدم', 'Al-Basheer Football Academy')}</strong>
                        <small>{T(lang, 'تقرير شهري للمدرسة', 'Monthly school report')}</small>
                    </div>
                    <div className="rep-title">
                        <strong>{monthLabel}</strong>
                        <small>{T(lang, 'المدرسة', 'School')}</small>
                    </div>
                </header>

                <div className="rep-player">
                    <div>
                        <h1>{data.school}</h1>
                        <p className="muted small">
                            {T(
                                lang,
                                `${tot.players} لاعب · ${tot.sessions} حصة · ${tot.fees_count} قسط`,
                                `${tot.players} players · ${tot.sessions} sessions · ${tot.fees_count} fees`,
                            )}
                        </p>
                    </div>
                </div>

                <div className="rep-kpis">
                    <div><small>{T(lang, 'اللاعيبة', 'Players')}</small><strong>{tot.players}</strong></div>
                    <div><small>{T(lang, 'الحصص', 'Sessions')}</small><strong>{tot.sessions}</strong></div>
                    <div><small>{T(lang, 'متوسط الحضور', 'Attendance')}</small><strong>{overall}%</strong></div>
                    <div><small>{T(lang, 'مدفوع', 'Paid')}</small><strong>{money(tot.paid_amount)}</strong></div>
                    <div><small>{T(lang, 'متأخر', 'Overdue')}</small><strong>{money(tot.late_amount)}</strong></div>
                </div>

                <table className="rep-table">
                    <thead>
                        <tr>
                            <th>{T(lang, 'الفريق', 'Team')}</th>
                            <th>{T(lang, 'لاعيبة', 'Players')}</th>
                            <th>{T(lang, 'حصص', 'Sessions')}</th>
                            <th>{T(lang, 'حضر', 'Present')}</th>
                            <th>{T(lang, 'غاب', 'Absent')}</th>
                            <th>{T(lang, 'الحضور', 'Attendance')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.teams.map((row) => (
                            <tr key={row.team}>
                                <td>{row.team}</td>
                                <td>{row.players}</td>
                                <td>{row.sessions}</td>
                                <td>{row.present}</td>
                                <td>{row.absent}</td>
                                <td>{pct(row.present, row.absent)}%</td>
                            </tr>
                        ))}
                        {data.teams.length === 0 && (
                            <tr>
                                <td colSpan={6} className="muted">
                                    {T(lang, 'مفيش فرق مربوطة بالمدرسة دي.', 'No teams are attached to this school yet.')}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>

                <p className="muted small rep-foot">
                    {T(
                        lang,
                        `الأقساط: ${tot.fees_paid} مدفوع من ${tot.fees_count}، و${tot.fees_late} متأخر. الحضور محسوب من تسجيل الحصص.`,
                        `Fees: ${tot.fees_paid} paid of ${tot.fees_count}, ${tot.fees_late} overdue. Attendance comes from the session sheets.`,
                    )}
                </p>
            </article>
        </section>
    );
}
