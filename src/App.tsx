import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import type { Lang } from './i18n';
import { t } from './i18n';
import type { DashData, PlayerRow, Profile, Role, SessionRow } from './api';
import { TransferBox } from './Payments';
import { loadDashboard, loadProfile, redeemCode, signIn, signOut, signUp } from './api';
import { CodeChip } from './Code';
import { supabase } from './supabase';
import { AdminPanel } from './Admin';
import { AttendanceView } from './Attendance';
import { ReportView } from './Report';
import { SchoolReportView } from './SchoolReport';
import { ProgressView } from './Progress';
import { RotatingQr } from './Qr';
import { MonthlyRating } from './Rating';
import pitchPhoto from './photos/pitch.jpg';
import logo from './brand/logo.png';


const roleKeys: Array<'player' | 'parent' | 'coach'> = ['player', 'parent', 'coach'];
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const initial = (name: string) => name.trim().charAt(0);

/* ---------- small pieces ---------- */

const iconPaths: Record<string, string> = {
    users: 'M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0Zm-12 9c0-3.3 3.6-5 8-5s8 1.7 8 5',
    chart: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
    calendar: 'M7 3v4m10-4v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
    card: 'M3 7h18v10H3zM3 11h18',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    star: 'm12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z',
    whistle: 'M4 12a5 5 0 1 0 10 0 5 5 0 0 0-10 0Zm9-3 7-3m-7 3h7',
    shield: 'M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z',
    ball: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 5 3.5 2.5-1.3 4h-4.4l-1.3-4L12 8Z',
};

function Icon({ name }: { name: string }) {
    return (
        <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={iconPaths[name]} />
        </svg>
    );
}

const roleIcon: Record<string, string> = { player: 'ball', parent: 'shield', coach: 'whistle', admin: 'shield' };

function Btn({
    variant = 'primary',
    onClick,
    children,
    type = 'button',
    block,
}: {
    variant?: 'primary' | 'ghost' | 'dark';
    onClick?: () => void;
    children: React.ReactNode;
    type?: 'button' | 'submit';
    block?: boolean;
}) {
    return (
        <button type={type} className={`btn btn-${variant}${block ? ' btn-block' : ''}`} onClick={onClick}>
            {children}
        </button>
    );
}

function Field({
    label,
    value,
    onChange,
    secret,
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    secret?: boolean;
}) {
    return (
        <label className="field">
            <span>{label}</span>
            <input type={secret ? 'password' : 'text'} value={value} onChange={(e) => onChange(e.target.value)} />
        </label>
    );
}

function Meter({ value, label }: { value: number; label: string }) {
    return (
        <div className="meter" role="img" aria-label={label}>
            <span style={{ width: `${value}%` }} />
        </div>
    );
}

function FeeBadge({ lang, fee }: { lang: Lang; fee: 'paid' | 'late' }) {
    return <span className={`badge badge-${fee === 'paid' ? 'ok' : 'late'}`}>{t(lang, fee === 'paid' ? 'dash.fee.ok' : 'dash.fee.late')}</span>;
}

/* ---------- shell ---------- */

function TopBar({
    lang,
    session,
    onToggleLang,
    onSignOut,
}: {
    lang: Lang;
    session: Profile | null;
    onToggleLang: () => void;
    onSignOut: () => void;
}) {
    const navigate = useNavigate();
    const location = useLocation();
    const [open, setOpen] = useState(false);
    const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);
    const [iosHint, setIosHint] = useState(false);
    const box = useRef<HTMLDivElement | null>(null);
    const close = () => setOpen(false);
    const standalone =
        window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);

    useEffect(() => {
        const onPrompt = (e: Event) => {
            e.preventDefault();
            setInstallEvt(e as InstallEvent);
        };
        const onInstalled = () => setInstallEvt(null);
        window.addEventListener('beforeinstallprompt', onPrompt);
        window.addEventListener('appinstalled', onInstalled);
        return () => {
            window.removeEventListener('beforeinstallprompt', onPrompt);
            window.removeEventListener('appinstalled', onInstalled);
        };
    }, []);

    useEffect(() => {
        setOpen(false);
    }, [location.pathname]);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => {
            if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    return (
        <header className="bar">
            <div className="wrap bar-in" ref={box}>
                <Link to="/" className="brand" onClick={close}>
                    <img src={logo} alt="" width={44} height={44} />
                    <span>
                        <strong>{t(lang, 'brand')}</strong>
                        <small>{t(lang, 'brandSub')}</small>
                    </span>
                </Link>
                <button
                    type="button"
                    className="menu-btn"
                    aria-label={t(lang, 'nav.menu')}
                    aria-expanded={open}
                    aria-controls="main-menu"
                    onClick={() => setOpen((o) => !o)}
                >
                    <span />
                    <span />
                    <span />
                </button>
                {open && (
                    <nav id="main-menu" className="menu" aria-label={t(lang, 'nav.label')}>
                        <NavLink to="/" end onClick={close}>
                            {t(lang, 'nav.home')}
                        </NavLink>
                        {session && (
                            <NavLink to="/dashboard" onClick={close}>
                                {t(lang, 'nav.dashboard')}
                            </NavLink>
                        )}
                        {session && (session.role === 'coach' || session.role === 'admin') && (
                            <NavLink to="/attendance" onClick={close}>
                                {t(lang, 'nav.attendance')}
                            </NavLink>
                        )}
                        <button
                            type="button"
                            className="menu-lang"
                            onClick={() => {
                                onToggleLang();
                                close();
                            }}
                        >
                            {lang === 'ar' ? 'English (EN)' : 'العربية (ع)'}
                        </button>
                        {!standalone && (installEvt || isIos) && (
                            <button
                                type="button"
                                className="menu-install"
                                onClick={async () => {
                                    if (installEvt) {
                                        close();
                                        await installEvt.prompt();
                                        setInstallEvt(null);
                                    } else {
                                        setIosHint((v) => !v);
                                    }
                                }}
                            >
                                {t(lang, 'pwa.install')}
                            </button>
                        )}
                        {iosHint && <p className="menu-note">{t(lang, 'pwa.iosHint')}</p>}
                        <hr />
                        {session ? (
                            <button type="button" className="menu-danger" onClick={() => { close(); onSignOut(); }}>
                                {t(lang, 'nav.logout')}
                            </button>
                        ) : (
                            <>
                                <button type="button" onClick={() => { close(); navigate('/login'); }}>
                                    {t(lang, 'nav.login')}
                                </button>
                                <button type="button" onClick={() => { close(); navigate('/signup'); }}>
                                    {t(lang, 'nav.signup')}
                                </button>
                            </>
                        )}
                    </nav>
                )}
            </div>
        </header>
    );
}

function Footer({ lang }: { lang: Lang }) {
    return (
        <footer className="foot">
            <div className="wrap foot-in">
                <div className="foot-brand">
                    <img src={logo} alt="" width={40} height={40} />
                    <strong>{t(lang, 'footer.rights')}</strong>
                </div>
                <p>
                    {t(lang, 'footer.demo')} {t(lang, 'closing')}
                </p>
            </div>
        </footer>
    );
}

/* ---------- home ---------- */

function Home({ lang, session }: { lang: Lang; session: Profile | null }) {
    const navigate = useNavigate();
    const features = [
        ['users', 'f1'],
        ['chart', 'f2'],
        ['calendar', 'f3'],
        ['card', 'f4'],
        ['link', 'f5'],
        ['star', 'f6'],
    ];
    return (
        <>
            <section className="hero">
                <div className="wrap hero-in">
                    <div className="hero-text">
                        <span className="eyebrow">{t(lang, 'hero.eyebrow')}</span>
                        <h1>{t(lang, 'home.title')}</h1>
                        <p>{t(lang, 'home.intro')}</p>
                        <div className="actions">
                            {session ? (
                                <Btn onClick={() => navigate('/dashboard')}>{t(lang, 'nav.dashboard')}</Btn>
                            ) : (
                                <>
                                    <Btn onClick={() => navigate('/signup')}>{t(lang, 'home.ctaPrimary')}</Btn>
                                    <Btn variant="ghost" onClick={() => navigate('/login')}>
                                        {t(lang, 'home.ctaSecondary')}
                                    </Btn>
                                </>
                            )}
                        </div>
                        <dl className="stats">
                            <div>
                                <dt>{t(lang, 'hero.stat1')}</dt>
                                <dd>{t(lang, 'hero.stat1d')}</dd>
                            </div>
                            <div>
                                <dt>3</dt>
                                <dd>{t(lang, 'stats.roles')}</dd>
                            </div>
                            <div>
                                <dt>{t(lang, 'hero.stat2')}</dt>
                                <dd>{t(lang, 'hero.stat2d')}</dd>
                            </div>
                        </dl>
                    </div>
                    <div className="hero-media">
                        <img src={pitchPhoto} alt={t(lang, 'home.imageAlt')} />
                        <div className="float-card">
                            <span className="float-ic">
                                <Icon name="calendar" />
                            </span>
                            <div>
                                <small>{t(lang, 'hero.next')}</small>
                                <strong>{t(lang, 'hero.sampleTime')}</strong>
                                <small>{t(lang, 'hero.samplePitch')}</small>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="sec">
                <div className="wrap">
                    <div className="sec-head">
                        <span className="eyebrow eyebrow-dark">{t(lang, 'features.label')}</span>
                        <h2>{t(lang, 'features.title')}</h2>
                        <p>{t(lang, 'features.sub')}</p>
                    </div>
                    <div className="grid grid-3">
                        {features.map(([icon, key]) => (
                            <article className="feat" key={key}>
                                <span className="feat-ic">
                                    <Icon name={icon} />
                                </span>
                                <h3>{t(lang, `${key}.title`)}</h3>
                                <p>{t(lang, `${key}.desc`)}</p>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section className="sec sec-alt">
                <div className="wrap">
                    <div className="sec-head">
                        <h2>{t(lang, 'roles.label')}</h2>
                    </div>
                    <div className="grid grid-3">
                        {roleKeys.map((role) => (
                            <article className="role-card" key={role}>
                                <span className="role-ic">
                                    <Icon name={roleIcon[role]} />
                                </span>
                                <h3>{t(lang, `role.${role}`)}</h3>
                                <p>{t(lang, `role.${role}.desc`)}</p>
                                <strong className="role-sees">{t(lang, `role.${role}.sees`)}</strong>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section className="sec">
                <div className="wrap">
                    <div className="sec-head">
                        <h2>{t(lang, 'steps.label')}</h2>
                    </div>
                    <ol className="steps">
                        {[1, 2, 3].map((n) => (
                            <li key={n}>
                                <span className="step-n">{n}</span>
                                <p>{t(lang, `steps.${n}`)}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            <section className="wrap">
                <div className="cta">
                    <div>
                        <h2>{t(lang, 'cta.title')}</h2>
                        <p>{t(lang, 'cta.body')}</p>
                    </div>
                    <Btn variant="dark" onClick={() => navigate(session ? '/dashboard' : '/signup')}>
                        {session ? t(lang, 'nav.dashboard') : t(lang, 'home.ctaPrimary')}
                    </Btn>
                </div>
            </section>
        </>
    );
}

/* ---------- auth ---------- */

function AuthShell({ lang, mode, children }: { lang: Lang; mode: 'login' | 'signup'; children: React.ReactNode }) {
    return (
        <section className="auth wrap">
            <aside className="auth-side">
                <img src={logo} alt="" width={96} height={96} />
                <h2>{t(lang, mode === 'login' ? 'auth.side.login' : 'auth.side.signup')}</h2>
                <p>{t(lang, 'auth.side.body')}</p>
            </aside>
            <div className="auth-card">{children}</div>
        </section>
    );
}

function Login({ lang }: { lang: Lang }) {
    const navigate = useNavigate();
    const [contact, setContact] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const submit = async () => {
        if (!contact.trim() || !password.trim()) {
            setError(t(lang, 'login.error'));
            return;
        }
        setError('');
        setBusy(true);
        try {
            await signIn(contact.trim(), password);
            navigate('/dashboard');
            window.scrollTo(0, 0);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <AuthShell lang={lang} mode="login">
            <h1>{t(lang, 'login.title')}</h1>
            <p className="muted">{t(lang, 'login.intro')}</p>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    void submit();
                }}
            >
                <Field label={t(lang, 'login.contact')} value={contact} onChange={setContact} />
                <Field label={t(lang, 'login.password')} value={password} onChange={setPassword} secret />
                {error && (
                    <p className="error" role="alert">
                        {error}
                    </p>
                )}
                <Btn type="submit" block>
                    {busy ? t(lang, 'auth.wait') : t(lang, 'login.submit')}
                </Btn>
            </form>
            <p className="demo-note">{t(lang, 'auth.demoNote')}</p>
        </AuthShell>
    );
}

function Signup({ lang }: { lang: Lang }) {
    const navigate = useNavigate();
    const [role, setRole] = useState<'player' | 'parent' | 'coach' | null>(null);
    const [name, setName] = useState('');
    const [contact, setContact] = useState('');
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const submit = async () => {
        if (!role) {
            setError(t(lang, 'signup.error.type'));
            return;
        }
        if (!name.trim() || !contact.trim() || !password.trim()) {
            setError(t(lang, 'signup.error.fields'));
            return;
        }
        if (password.length < 6) {
            setError(t(lang, 'auth.pwShort'));
            return;
        }
        setError('');
        setBusy(true);
        try {
            const data = await signUp(contact.trim(), password, role, name.trim());
            if (!data.session) {
                setNotice(t(lang, 'auth.checkEmail'));
                return;
            }
            if (code.trim() && role !== 'coach') {
                try {
                    await redeemCode(code);
                } catch (e) {
                    setError(linkError(lang, (e as Error).message));
                }
            }
            navigate('/dashboard');
            window.scrollTo(0, 0);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <AuthShell lang={lang} mode="signup">
            <h1>{t(lang, 'signup.title')}</h1>
            <p className="muted">{t(lang, 'signup.intro')}</p>
            <h3>{t(lang, 'signup.type')}</h3>
            <div className="type-list">
                {roleKeys.map((value) => (
                    <button
                        type="button"
                        className="type"
                        key={value}
                        aria-pressed={role === value}
                        onClick={() => {
                            setRole(value);
                            setError('');
                        }}
                    >
                        <span className="role-ic">
                            <Icon name={roleIcon[value]} />
                        </span>
                        <span>
                            <strong>{t(lang, `role.${value}`)}</strong>
                            <small>{t(lang, `role.${value}.desc`)}</small>
                        </span>
                    </button>
                ))}
            </div>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    void submit();
                }}
            >
                <Field label={t(lang, 'signup.name')} value={name} onChange={setName} />
                <Field label={t(lang, 'signup.contact')} value={contact} onChange={setContact} />
                <Field label={t(lang, 'signup.password')} value={password} onChange={setPassword} secret />
                {(role === 'parent' || role === 'player') && (
                    <>
                        <Field label={t(lang, 'signup.invite')} value={code} onChange={setCode} />
                        <p className="muted small">{t(lang, 'signup.inviteHint')}</p>
                    </>
                )}
                {role === 'coach' && <p className="muted small">{t(lang, 'dash.pending')}</p>}
                {error && (
                    <p className="error" role="alert">
                        {error}
                    </p>
                )}
                {notice && <p className="notice">{notice}</p>}
                <Btn type="submit" block>
                    {busy ? t(lang, 'auth.wait') : t(lang, 'signup.submit')}
                </Btn>
            </form>
            <p className="demo-note">{t(lang, 'auth.demoNote')}</p>
        </AuthShell>
    );
}

function MyTeam({ lang, teamId, teamName, next }: { lang: Lang; teamId: string; teamName: string; next?: SessionRow }) {
    const [coach, setCoach] = useState('');
    useEffect(() => {
        let live = true;
        supabase.rpc('team_coach_name', { p_team: teamId }).then(({ data }) => {
            if (live && typeof data === 'string') setCoach(data);
        });
        return () => {
            live = false;
        };
    }, [teamId]);
    return (
        <section className="panel myteam">
            <h3>{t(lang, 'dash.myTeam')}</h3>
            <p className="myteam-line">
                <strong>{teamName}</strong>
                {coach ? ` · ${t(lang, 'dash.coach')}: ${coach}` : ''}
            </p>
            {next && (
                <p className="muted small">
                    {t(lang, 'dash.nextSession')}: {fmtDate(lang, next.starts_at)}
                    {next.pitch ? ` · ${next.pitch}` : ''}
                </p>
            )}
        </section>
    );
}

/* ---------- dashboards ---------- */

function StatCard({ label, value }: { label: string; value: string }) {
    return (
        <div className="stat">
            <small>{label}</small>
            <strong>{value}</strong>
        </div>
    );
}

function fmtDate(lang: Lang, iso?: string) {
    if (!iso) return '';
    return new Date(iso).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'Africa/Cairo',
    });
}

function sessionsText(lang: Lang, attended: number, total: number) {
    return lang === 'ar' ? `${attended} من ${total} حصة` : `${attended} of ${total} sessions`;
}

function PlayerCard({ lang, player, data, invite, canEdit, userId, onPaid }: { lang: Lang; player: PlayerRow; data: DashData; invite?: boolean; canEdit?: boolean; userId?: string; onPaid?: () => void }) {
    const [showProg, setShowProg] = useState(false);
    const stat = data.stats[player.id];
    const share = stat ? Number(stat.percent) : 0;
    const fee = data.fees[player.id];
    const team = player.team_id ? data.teams[player.team_id] : undefined;
    const next = player.team_id ? data.nextSession[player.team_id] : undefined;
    return (
        <article className="panel kid">
            <div className="kid-head">
                <span className="avatar">{player.jersey_no ?? initial(player.full_name)}</span>
                <div>
                    <strong>{player.full_name}</strong>
                    <small>{[player.position, team?.name].filter(Boolean).join(' · ')}</small>
                </div>
                {fee && <FeeBadge lang={lang} fee={fee.status} />}
            </div>
            <div className="kid-row">
                <span>{t(lang, 'dash.attendance')}</span>
                <strong>{share}%</strong>
            </div>
            <Meter value={share} label={`${t(lang, 'dash.attendance')} ${share}%`} />
            {stat && <p className="muted small">{sessionsText(lang, stat.attended, stat.total)}</p>}
            {fee && (
                <div className="kid-row">
                    <span>{t(lang, 'dash.fee')}</span>
                    <strong>
                        {t(lang, fee.status === 'paid' ? 'dash.fee.ok' : 'dash.fee.late')} ·{' '}
                        {new Date(fee.period).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'Africa/Cairo' })}
                    </strong>
                </div>
            )}
            <div className="kid-row">
                <span>{t(lang, 'dash.next')}</span>
                <strong>{next ? fmtDate(lang, next.starts_at) : t(lang, 'dash.noNext')}</strong>
            </div>
            {fee && fee.status === 'late' && userId && <TransferBox lang={lang} fee={fee} userId={userId} onDone={() => onPaid?.()} />}
            <button type="button" className="link-btn block" onClick={() => setShowProg(!showProg)}>
                {showProg ? t(lang, 'prog.hide') : t(lang, 'prog.show')}
            </button>
            <Link className="link-btn block" to={`/report/${player.id}`}>
                {t(lang, 'rep.link')}
            </Link>
            {showProg && <ProgressView lang={lang} playerId={player.id} canEdit={canEdit} userId={userId} />}
            {invite && (
                <div className="kid-row code-row">
                    <span>{t(lang, 'dash.code')}</span>
                    <CodeChip lang={lang} code={player.code} used={!!player.code_used_at} />
                </div>
            )}
        </article>
    );
}

function linkError(lang: Lang, raw: string) {
    const m = raw.toLowerCase();
    const key = m.includes('already used')
        ? 'link.errUsed'
        : m.includes('not found')
          ? 'link.errNotFound'
          : m.includes('already linked')
            ? 'link.errPlayerLinked'
            : m.includes('account type')
              ? 'link.errType'
              : m.includes('not signed in')
                ? 'link.errSignIn'
                : '';
    return key ? t(lang, key) : raw;
}

function LinkBox({ lang, onDone }: { lang: Lang; onDone: () => void }) {
    const [code, setCode] = useState('');
    const [msg, setMsg] = useState('');
    const [bad, setBad] = useState(false);
    return (
        <section className="panel linkbox">
            <h3>{t(lang, 'dash.link')}</h3>
            <form
                className="linkform"
                onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                        await redeemCode(code);
                        setBad(false);
                        setMsg(t(lang, 'dash.linked'));
                        setCode('');
                        onDone();
                    } catch (er) {
                        setBad(true);
                        setMsg(linkError(lang, (er as Error).message));
                    }
                }}
            >
                <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} dir="ltr" placeholder="XXXXXX" maxLength={6} />
                <Btn type="submit">{t(lang, 'dash.linkBtn')}</Btn>
            </form>
            {msg && <p className={bad ? 'error' : 'muted small'}>{msg}</p>}
        </section>
    );
}

function Roster({ lang, data, selected, onSelect }: { lang: Lang; data: DashData; selected?: string; onSelect?: (id: string) => void }) {
    return (
        <div className="roster">
            {data.players.map((player) => {
                const stat = data.stats[player.id];
                const share = stat ? Number(stat.percent) : 0;
                const fee = data.fees[player.id];
                return (
                    <div className={`roster-row${onSelect ? ' pick' : ''}${selected === player.id ? ' sel' : ''}`} key={player.id} onClick={() => onSelect?.(player.id)} role={onSelect ? 'button' : undefined}>
                        <span className="avatar">{player.jersey_no ?? initial(player.full_name)}</span>
                        <div className="roster-name">
                            <strong>{player.full_name}</strong>
                            <small>{[player.position, player.birth_year].filter(Boolean).join(' · ')}</small>
                        </div>
                        <div className="roster-code">
                            <CodeChip lang={lang} code={player.code} used={!!player.code_used_at} />
                        </div>
                        <div className="roster-att">
                            <Meter value={share} label={`${share}%`} />
                            <strong>{share}%</strong>
                        </div>
                        {fee && <FeeBadge lang={lang} fee={fee.status} />}
                    </div>
                );
            })}
        </div>
    );
}

/** A parent's email-reminder consent. Nothing is ever sent without it, and the date is kept. */
function NotifyBox({ lang, session }: { lang: Lang; session: Profile }) {
    const [emailOk, setEmailOk] = useState(false);
    const [sessionsOk, setSessionsOk] = useState(true);
    const [feesOk, setFeesOk] = useState(true);
    const [since, setSince] = useState<string | null>(null);
    const [msg, setMsg] = useState('');
    const [busy, setBusy] = useState(false);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        let live = true;
        supabase
            .from('notification_settings')
            .select('*')
            .eq('parent_id', session.id)
            .maybeSingle()
            .then((r) => {
                if (!live) return;
                if (r.error) {
                    setMsg(r.error.message);
                    setReady(true);
                    return;
                }
                const row = r.data as { email_ok: boolean; sessions_ok: boolean; fees_ok: boolean; consented_at: string | null } | null;
                if (row) {
                    setEmailOk(row.email_ok);
                    setSessionsOk(row.sessions_ok);
                    setFeesOk(row.fees_ok);
                    setSince(row.consented_at);
                }
                setReady(true);
            });
        return () => {
            live = false;
        };
    }, [session.id]);

    const save = async () => {
        setBusy(true);
        const now = new Date().toISOString();
        const r = await supabase.from('notification_settings').upsert({
            parent_id: session.id,
            email: session.contact,
            email_ok: emailOk,
            sessions_ok: sessionsOk,
            fees_ok: feesOk,
            consented_at: emailOk ? since ?? now : null,
            source: 'site',
            updated_at: now,
        });
        setBusy(false);
        if (r.error) {
            setMsg(r.error.message);
            return;
        }
        setSince(emailOk ? since ?? now : null);
        setMsg(t(lang, 'notif.saved'));
    };

    return (
        <div className="panel notify">
            <h3>{t(lang, 'notif.title')}</h3>
            <p className="muted small">{t(lang, 'notif.body')}</p>
            {!ready ? (
                <p className="muted small">{t(lang, 'dash.loading')}</p>
            ) : (
                <>
                    <label className="check">
                        <input type="checkbox" checked={emailOk} onChange={(e) => setEmailOk(e.target.checked)} />
                        <span>{t(lang, 'notif.email')}</span>
                    </label>
                    <p className="muted small">{t(lang, 'notif.emailLine')} {session.contact}</p>
                    {emailOk && (
                        <div className="notif-sub">
                            <label className="check">
                                <input type="checkbox" checked={sessionsOk} onChange={(e) => setSessionsOk(e.target.checked)} />
                                <span>{t(lang, 'notif.sessions')}</span>
                            </label>
                            <label className="check">
                                <input type="checkbox" checked={feesOk} onChange={(e) => setFeesOk(e.target.checked)} />
                                <span>{t(lang, 'notif.fees')}</span>
                            </label>
                        </div>
                    )}
                    <div className="notif-foot">
                        <button type="button" className="btn btn-primary sm" disabled={busy} onClick={() => void save()}>
                            {busy ? t(lang, 'auth.wait') : t(lang, 'notif.save')}
                        </button>
                        {since && <span className="muted small">{t(lang, 'notif.since')} {new Date(since).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Cairo' })}</span>}
                        {msg && <span className="muted small">{msg}</span>}
                    </div>
                </>
            )}
        </div>
    );
}

function Dashboard({ lang, session, onReload }: { lang: Lang; session: Profile | null; onReload: () => void }) {
    const navigate = useNavigate();
    const [data, setData] = useState<DashData | null>(null);
    const [error, setError] = useState('');
    const [tick, setTick] = useState(0);
    const [sel, setSel] = useState<string | null>(null);
    const live = session && (session.role !== 'coach' || session.approved) ? session.id : null;

    useEffect(() => {
        if (!live) return;
        setError('');
        loadDashboard()
            .then(setData)
            .catch((e: Error) => setError(e.message));
    }, [live, tick]);

    if (!session) {
        return (
            <section className="wrap empty">
                <h1>{t(lang, 'dash.noSession')}</h1>
                <p className="muted">{t(lang, 'dash.noSessionBody')}</p>
                <div className="actions center">
                    <Btn onClick={() => navigate('/login')}>{t(lang, 'nav.login')}</Btn>
                    <Btn variant="ghost" onClick={() => navigate('/signup')}>
                        {t(lang, 'nav.signup')}
                    </Btn>
                </div>
            </section>
        );
    }

    if (session.role === 'admin') return <AdminPanel lang={lang} />;

    const displayName = session.full_name || session.contact;
    const greeting = lang === 'ar' ? `${t(lang, 'dash.welcome')}، ${displayName}` : `${t(lang, 'dash.welcome')}, ${displayName}`;
    const isStaff = session.role === 'coach';

    let body: React.ReactNode;
    if (session.role === 'coach' && !session.approved) {
        body = <p className="panel">{t(lang, 'dash.pending')}</p>;
    } else if (error) {
        body = <p className="error">{t(lang, 'dash.error')} ({error})</p>;
    } else if (!data) {
        body = <p className="muted">{t(lang, 'dash.loading')}</p>;
    } else {
        const avg = data.players.length
            ? Math.round(data.players.reduce((a, p) => a + Number(data.stats[p.id]?.percent ?? 0), 0) / data.players.length)
            : 0;
        body = (
            <>
                {isStaff && (
                    <div className="dash-cta">
                        <button type="button" className="btn btn-primary btn-block" onClick={() => navigate('/attendance')}>
                            {t(lang, 'att.open')}
                        </button>
                    </div>
                )}
                {isStaff && (
                    <div className="stats-grid">
                        <StatCard label={t(lang, 'dash.team')} value={Object.values(data.teams).map((x) => x.name).join('، ') || '-'} />
                        <StatCard label={t(lang, 'dash.count')} value={String(data.players.length)} />
                        <StatCard label={t(lang, 'dash.avg')} value={`${avg}%`} />
                        <StatCard
                            label={t(lang, 'dash.next')}
                            value={fmtDate(lang, Object.values(data.nextSession)[0]?.starts_at) || t(lang, 'dash.noNext')}
                        />
                    </div>
                )}
                {session.role !== 'coach' && data.players.length === 0 && (
                    <LinkBox
                        lang={lang}
                        onDone={() => {
                            setTick(tick + 1);
                            onReload();
                        }}
                    />
                )}
                {session.role === 'parent' && <NotifyBox lang={lang} session={session} />}
                {data.players.length === 0 ? (
                    <p className="muted">{t(lang, 'dash.noPlayers')}</p>
                ) : isStaff ? (
                    <>
                        <h2 className="dash-h">{t(lang, 'dash.roster')}</h2>
                        <p className="muted small">{t(lang, 'prog.pick')}</p>
                        <Roster lang={lang} data={data} selected={sel ?? undefined} onSelect={setSel} />
                        {sel && (
                            <>
                                <h2 className="dash-h">{data.players.find((p) => p.id === sel)?.full_name}</h2>
                                <ProgressView lang={lang} playerId={sel} canEdit userId={session.id} />
                            </>
                        )}
                        <h2 className="dash-h">{t(lang, 'dash.invite')}</h2>
                        <div className="grid grid-2">
                            {data.players.slice(0, 6).map((p) => (
                                <PlayerCard key={p.id} lang={lang} player={p} data={data} invite />
                            ))}
                        </div>
                    </>
                ) : (
                    <>
                        {session.role === 'player' && data.players[0] && <RotatingQr lang={lang} />}
                        {session.role === 'player' && data.players[0]?.team_id && (
                            <MyTeam
                                lang={lang}
                                teamId={data.players[0].team_id}
                                teamName={data.teams[data.players[0].team_id]?.name ?? ''}
                                next={data.nextSession[data.players[0].team_id]}
                            />
                        )}
                        {(session.role === 'parent' || session.role === 'player') && (
                            <>
                                <h2 className="dash-h">{t(lang, 'dash.upcoming')}</h2>
                                {(() => {
                                    const upcoming = data.players
                                        .map((p) => ({ player: p, sess: p.team_id ? data.nextSession[p.team_id] : undefined }))
                                        .filter((x) => !!x.sess)
                                        .sort((a, b) => (a.sess!.starts_at < b.sess!.starts_at ? -1 : 1));
                                    if (upcoming.length === 0) return <p className="muted small">{t(lang, 'dash.upcomingNone')}</p>;
                                    return (
                                        <div className="list">
                                            {upcoming.map(({ player, sess }) => (
                                                <div className="item" key={`${player.id}-${sess!.id}`}>
                                                    <span className="avatar">{player.jersey_no ?? initial(player.full_name)}</span>
                                                    <div className="roster-name">
                                                        <strong>{player.full_name}</strong>
                                                        <small>{fmtDate(lang, sess!.starts_at)}{sess!.pitch ? ` · ${sess!.pitch}` : ''}</small>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    );
                                })()}
                            </>
                        )}
                        <h2 className="dash-h">{t(lang, session.role === 'parent' ? 'dash.children' : 'dash.profile')}</h2>
                        <div className="grid grid-2">
                            {data.players.map((p) => (
                                <PlayerCard key={p.id} lang={lang} player={p} data={data} userId={session.id} onPaid={() => setTick(tick + 1)} />
                            ))}
                        </div>
                        {data.players.map((p) => (
                            <MonthlyRating key={`rate-${p.id}`} lang={lang} playerId={p.id} name={data.players.length > 1 ? p.full_name : ''} />
                        ))}
                    </>
                )}
            </>
        );
    }

    return (
        <section className="wrap dash">
            <div className="dash-banner">
                <span className="avatar avatar-lg">{initial(displayName)}</span>
                <div>
                    <h1>{greeting}</h1>
                    <span className="role-chip">{t(lang, `dash.account.${session.role}`)}</span>
                </div>
            </div>
            <p className="scope">
                <strong>{t(lang, 'dash.permissions')}:</strong> {t(lang, `dash.scope.${session.role}`)}
            </p>
            {body}
        </section>
    );
}

/* ---------- app ---------- */

export function App() {
    const [lang, setLang] = useState<Lang>('ar');
    const [session, setSession] = useState<Profile | null>(null);
    const [ready, setReady] = useState(false);
    const navigate = useNavigate();

    const refresh = () => {
        loadProfile()
            .then(setSession)
            .catch(() => setSession(null))
            .finally(() => setReady(true));
    };

    useEffect(() => {
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }, [lang]);

    useEffect(() => {
        refresh();
        const { data } = supabase.auth.onAuthStateChange(() => {
            setTimeout(refresh, 0);
        });
        return () => data.subscription.unsubscribe();
    }, []);

    const doSignOut = async () => {
        await signOut();
        setSession(null);
        navigate('/');
    };

    return (
        <div className="app">
            <TopBar lang={lang} session={session} onToggleLang={() => setLang(lang === 'ar' ? 'en' : 'ar')} onSignOut={doSignOut} />
            <main>
                {!ready ? (
                    <p className="wrap muted empty">{t(lang, 'dash.loading')}</p>
                ) : (
                    <Routes>
                        <Route path="/" element={<Home lang={lang} session={session} />} />
                        <Route path="/login" element={<Login lang={lang} />} />
                        <Route path="/signup" element={<Signup lang={lang} />} />
                        <Route path="/dashboard" element={<Dashboard lang={lang} session={session} onReload={refresh} />} />
                        <Route path="/attendance" element={<AttendanceView lang={lang} session={session} />} />
                        <Route path="/report/:playerId" element={<ReportView lang={lang} />} />
                        <Route path="/school-report/:schoolId" element={<SchoolReportView lang={lang} />} />
                        <Route path="*" element={<Home lang={lang} session={session} />} />
                    </Routes>
                )}
            </main>
            <Footer lang={lang} />
        </div>
    );
}
