import React, { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import type { Lang } from './i18n';
import { t } from './i18n';
import {
    averageAttendance,
    coachName,
    nextSession,
    parentChildren,
    parentName,
    percent,
    pitchName,
    playerAccount,
    players,
    team,
} from './data';
import type { LText, Player } from './data';
import pitchPhoto from './photos/pitch.jpg';
import logo from './brand/logo.png';

type Role = 'player' | 'parent' | 'coach';
type Session = { role: Role; name: LText } | null;

const roleKeys: Role[] = ['player', 'parent', 'coach'];

const say = (value: LText, lang: Lang) => value[lang];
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

const roleIcon: Record<Role, string> = { player: 'ball', parent: 'shield', coach: 'whistle' };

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

function FeeBadge({ lang, fee }: { lang: Lang; fee: 'ok' | 'late' }) {
    return <span className={`badge badge-${fee}`}>{t(lang, fee === 'ok' ? 'dash.fee.ok' : 'dash.fee.late')}</span>;
}

/* ---------- shell ---------- */

function TopBar({
    lang,
    session,
    onToggleLang,
    onSignOut,
}: {
    lang: Lang;
    session: Session;
    onToggleLang: () => void;
    onSignOut: () => void;
}) {
    const navigate = useNavigate();
    return (
        <header className="bar">
            <div className="wrap bar-in">
                <Link to="/" className="brand">
                    <img src={logo} alt="" width={44} height={44} />
                    <span>
                        <strong>{t(lang, 'brand')}</strong>
                        <small>{t(lang, 'brandSub')}</small>
                    </span>
                </Link>
                <nav className="nav" aria-label={t(lang, 'nav.label')}>
                    <NavLink to="/" end>
                        {t(lang, 'nav.home')}
                    </NavLink>
                    {session && <NavLink to="/dashboard">{t(lang, 'nav.dashboard')}</NavLink>}
                </nav>
                <div className="bar-tools">
                    <button type="button" className="chip" onClick={onToggleLang} aria-label={t(lang, 'nav.lang')}>
                        {lang === 'ar' ? 'EN' : 'ع'}
                    </button>
                    {session ? (
                        <Btn variant="ghost" onClick={onSignOut}>
                            {t(lang, 'nav.logout')}
                        </Btn>
                    ) : (
                        <>
                            <button type="button" className="link-btn" onClick={() => navigate('/login')}>
                                {t(lang, 'nav.login')}
                            </button>
                            <Btn onClick={() => navigate('/signup')}>{t(lang, 'nav.signup')}</Btn>
                        </>
                    )}
                </div>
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

function Home({ lang }: { lang: Lang }) {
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
                            <Btn onClick={() => navigate('/signup')}>{t(lang, 'home.ctaPrimary')}</Btn>
                            <Btn variant="ghost" onClick={() => navigate('/login')}>
                                {t(lang, 'home.ctaSecondary')}
                            </Btn>
                        </div>
                        <dl className="stats">
                            <div>
                                <dt>{players.length}</dt>
                                <dd>{t(lang, 'stats.players')}</dd>
                            </div>
                            <div>
                                <dt>{averageAttendance()}%</dt>
                                <dd>{t(lang, 'stats.attendance')}</dd>
                            </div>
                            <div>
                                <dt>3</dt>
                                <dd>{t(lang, 'stats.roles')}</dd>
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
                                <strong>{say(nextSession, lang)}</strong>
                                <small>{say(pitchName, lang)}</small>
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
                    <Btn variant="dark" onClick={() => navigate('/signup')}>
                        {t(lang, 'home.ctaPrimary')}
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

function Login({ lang, onSignIn }: { lang: Lang; onSignIn: (role: Role, name: LText) => void }) {
    const [contact, setContact] = useState('');
    const [password, setPassword] = useState('');
    const [stage, setStage] = useState<'form' | 'role'>('form');
    const [error, setError] = useState('');

    const submit = () => {
        if (!contact.trim() || !password.trim()) {
            setError(t(lang, 'login.error'));
            return;
        }
        setError('');
        setStage('role');
    };

    const demoName: Record<Role, LText> = { player: playerAccount.name, parent: parentName, coach: coachName };

    return (
        <AuthShell lang={lang} mode="login">
            <h1>{t(lang, 'login.title')}</h1>
            <p className="muted">{t(lang, 'login.intro')}</p>
            {stage === 'form' ? (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        submit();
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
                        {t(lang, 'login.submit')}
                    </Btn>
                </form>
            ) : (
                <div>
                    <h3>{t(lang, 'login.chooseRole')}</h3>
                    <p className="muted">{t(lang, 'login.chooseRoleIntro')}</p>
                    <div className="type-list">
                        {roleKeys.map((role) => (
                            <button type="button" className="type" key={role} onClick={() => onSignIn(role, demoName[role])}>
                                <span className="role-ic">
                                    <Icon name={roleIcon[role]} />
                                </span>
                                <span>
                                    <strong>{t(lang, `role.${role}`)}</strong>
                                    <small>{t(lang, `role.${role}.sees`)}</small>
                                </span>
                            </button>
                        ))}
                    </div>
                    <button type="button" className="link-btn" onClick={() => setStage('form')}>
                        {t(lang, 'login.back')}
                    </button>
                </div>
            )}
            <p className="demo-note">{t(lang, 'auth.demoNote')}</p>
        </AuthShell>
    );
}

function Signup({ lang, onSignUp }: { lang: Lang; onSignUp: (role: Role, name: LText) => void }) {
    const [role, setRole] = useState<Role | null>(null);
    const [name, setName] = useState('');
    const [contact, setContact] = useState('');
    const [password, setPassword] = useState('');
    const [extra, setExtra] = useState('');
    const [error, setError] = useState('');

    const submit = () => {
        if (!role) {
            setError(t(lang, 'signup.error.type'));
            return;
        }
        if (!name.trim() || !contact.trim() || !password.trim()) {
            setError(t(lang, 'signup.error.fields'));
            return;
        }
        setError('');
        onSignUp(role, { ar: name.trim(), en: name.trim() });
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
                            setExtra('');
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
                    submit();
                }}
            >
                <Field label={t(lang, 'signup.name')} value={name} onChange={setName} />
                <Field label={t(lang, 'signup.contact')} value={contact} onChange={setContact} />
                <Field label={t(lang, 'signup.password')} value={password} onChange={setPassword} secret />
                {role === 'player' && <Field label={t(lang, 'signup.year')} value={extra} onChange={setExtra} />}
                {role === 'coach' && <Field label={t(lang, 'signup.team')} value={extra} onChange={setExtra} />}
                {role === 'parent' && <Field label={t(lang, 'signup.invite')} value={extra} onChange={setExtra} />}
                {role === 'parent' && <p className="muted small">{t(lang, 'signup.inviteHint')}</p>}
                {error && (
                    <p className="error" role="alert">
                        {error}
                    </p>
                )}
                <Btn type="submit" block>
                    {t(lang, 'signup.submit')}
                </Btn>
            </form>
            <p className="demo-note">{t(lang, 'auth.demoNote')}</p>
        </AuthShell>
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

function sessionsText(lang: Lang, p: Player) {
    return lang === 'ar' ? `${p.attended} من ${p.total} حصة` : `${p.attended} of ${p.total} sessions`;
}

function PlayerView({ lang }: { lang: Lang }) {
    const player = playerAccount;
    const share = percent(player);
    return (
        <>
            <div className="stats-grid">
                <StatCard label={t(lang, 'dash.team')} value={say(team, lang)} />
                <StatCard label={t(lang, 'dash.position')} value={say(player.position, lang)} />
                <StatCard label={t(lang, 'dash.jersey')} value={`#${player.jersey}`} />
                <StatCard label={t(lang, 'dash.year')} value={String(player.year)} />
            </div>
            <div className="grid grid-2">
                <section className="panel">
                    <h3>{t(lang, 'dash.attendance')}</h3>
                    <div className="big">{share}%</div>
                    <Meter value={share} label={`${t(lang, 'dash.attendance')} ${share}%`} />
                    <p className="muted small">{sessionsText(lang, player)}</p>
                </section>
                <section className="panel">
                    <h3>{t(lang, 'dash.next')}</h3>
                    <div className="big small-big">{say(nextSession, lang)}</div>
                    <p className="muted small">{say(pitchName, lang)}</p>
                    <p className="muted small">
                        {t(lang, 'dash.coachName')}: {say(coachName, lang)}
                    </p>
                </section>
            </div>
        </>
    );
}

function PlayerCard({ lang, player }: { lang: Lang; player: Player }) {
    const share = percent(player);
    return (
        <article className="panel kid">
            <div className="kid-head">
                <span className="avatar">{initial(say(player.name, lang))}</span>
                <div>
                    <strong>{say(player.name, lang)}</strong>
                    <small>
                        {say(player.position, lang)} · {say(team, lang)}
                    </small>
                </div>
                <FeeBadge lang={lang} fee={player.fee} />
            </div>
            <div className="kid-row">
                <span>{t(lang, 'dash.attendance')}</span>
                <strong>{share}%</strong>
            </div>
            <Meter value={share} label={`${t(lang, 'dash.attendance')} ${share}%`} />
            <p className="muted small">{sessionsText(lang, player)}</p>
            <div className="kid-row">
                <span>{t(lang, 'dash.next')}</span>
                <strong>{say(nextSession, lang)}</strong>
            </div>
        </article>
    );
}

function ParentView({ lang }: { lang: Lang }) {
    return (
        <>
            <h2 className="dash-h">{t(lang, 'dash.children')}</h2>
            <div className="grid grid-2">
                {parentChildren.map((player) => (
                    <PlayerCard key={player.id} lang={lang} player={player} />
                ))}
            </div>
        </>
    );
}

function CoachView({ lang }: { lang: Lang }) {
    return (
        <>
            <div className="stats-grid">
                <StatCard label={t(lang, 'dash.team')} value={say(team, lang)} />
                <StatCard label={t(lang, 'dash.count')} value={String(players.length)} />
                <StatCard label={t(lang, 'dash.avg')} value={`${averageAttendance()}%`} />
                <StatCard label={t(lang, 'dash.next')} value={say(nextSession, lang)} />
            </div>
            <h2 className="dash-h">{t(lang, 'dash.roster')}</h2>
            <div className="roster">
                {players.map((player) => (
                    <div className="roster-row" key={player.id}>
                        <span className="avatar">{player.jersey}</span>
                        <div className="roster-name">
                            <strong>{say(player.name, lang)}</strong>
                            <small>
                                {say(player.position, lang)} · {player.year}
                            </small>
                        </div>
                        <div className="roster-att">
                            <Meter value={percent(player)} label={`${percent(player)}%`} />
                            <strong>{percent(player)}%</strong>
                        </div>
                        <FeeBadge lang={lang} fee={player.fee} />
                    </div>
                ))}
            </div>
        </>
    );
}

function Dashboard({ lang, session }: { lang: Lang; session: Session }) {
    const navigate = useNavigate();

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

    const displayName = say(session.name, lang);
    const greeting = lang === 'ar' ? `${t(lang, 'dash.welcome')}، ${displayName}` : `${t(lang, 'dash.welcome')}, ${displayName}`;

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
            {session.role === 'player' && <PlayerView lang={lang} />}
            {session.role === 'parent' && <ParentView lang={lang} />}
            {session.role === 'coach' && <CoachView lang={lang} />}
        </section>
    );
}

/* ---------- app ---------- */

export function App() {
    const [lang, setLang] = useState<Lang>('ar');
    const [session, setSession] = useState<Session>(null);
    const navigate = useNavigate();

    useEffect(() => {
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }, [lang]);

    const signIn = (role: Role, name: LText) => {
        setSession({ role, name });
        navigate('/dashboard');
        window.scrollTo(0, 0);
    };

    const signOut = () => {
        setSession(null);
        navigate('/');
    };

    return (
        <div className="app">
            <TopBar
                lang={lang}
                session={session}
                onToggleLang={() => setLang(lang === 'ar' ? 'en' : 'ar')}
                onSignOut={signOut}
            />
            <main>
                <Routes>
                    <Route path="/" element={<Home lang={lang} />} />
                    <Route path="/login" element={<Login lang={lang} onSignIn={signIn} />} />
                    <Route path="/signup" element={<Signup lang={lang} onSignUp={signIn} />} />
                    <Route path="/dashboard" element={<Dashboard lang={lang} session={session} />} />
                    <Route path="*" element={<Home lang={lang} />} />
                </Routes>
            </main>
            <Footer lang={lang} />
        </div>
    );
}
