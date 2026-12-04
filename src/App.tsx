import React, { useState } from 'react';
import {
    Callout,
    Closing,
    Facts,
    FileButton,
    FileCard,
    Group,
    Header,
    Link,
    NavLink,
    NumberedList,
    Route,
    Routes,
    Row,
    Rows,
    TextField,
    useNavigate,
} from './kit';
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

type Role = 'player' | 'parent' | 'coach';
type Session = { role: Role; name: LText } | null;

const roleKeys: Role[] = ['player', 'parent', 'coach'];

function say(value: LText, lang: Lang): string {
    return value[lang];
}

function initial(name: string): string {
    return name.trim().charAt(0);
}

function Meter({ value, label }: { value: number; label: string }) {
    return (
        <div className="acad-meter" role="img" aria-label={label}>
            <span className="acad-meter-fill" style={{ width: `${value}%` }} />
        </div>
    );
}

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
    return (
        <header className="acad-bar">
            <Link to="/" className="acad-brand">
                <span className="acad-mark" aria-hidden="true">
                    {lang === 'ar' ? 'ب' : 'B'}
                </span>
                <span className="acad-brand-text">
                    <strong>{t(lang, 'brand')}</strong>
                    <span>{t(lang, 'brandSub')}</span>
                </span>
            </Link>
            <nav className="acad-nav" aria-label={t(lang, 'nav.label')}>
                <NavLink to="/" end>
                    {t(lang, 'nav.home')}
                </NavLink>
                {session ? (
                    <NavLink to="/dashboard">{t(lang, 'nav.dashboard')}</NavLink>
                ) : (
                    <>
                        <NavLink to="/login">{t(lang, 'nav.login')}</NavLink>
                        <NavLink to="/signup">{t(lang, 'nav.signup')}</NavLink>
                    </>
                )}
            </nav>
            <div className="acad-tools">
                <button type="button" className="acad-chip" onClick={onToggleLang} aria-label={t(lang, 'nav.lang')}>
                    {lang === 'ar' ? 'English' : 'عربي'}
                </button>
                {session && (
                    <button type="button" className="acad-chip" onClick={onSignOut}>
                        {t(lang, 'nav.logout')}
                    </button>
                )}
            </div>
        </header>
    );
}

function Home({ lang }: { lang: Lang }) {
    const navigate = useNavigate();
    return (
        <>
            <section className="acad-hero">
                <div className="acad-hero-media">
                    <img src={pitchPhoto} alt={t(lang, 'home.imageAlt')} />
                </div>
                <div className="acad-hero-text">
                    <Header title={t(lang, 'home.title')} intro={t(lang, 'home.intro')} />
                    <div className="acad-actions">
                        <FileButton variant="primary" onClick={() => navigate('/signup')}>
                            {t(lang, 'home.ctaPrimary')}
                        </FileButton>
                        <FileButton variant="secondary" onClick={() => navigate('/login')}>
                            {t(lang, 'home.ctaSecondary')}
                        </FileButton>
                    </div>
                </div>
            </section>

            <Group label={t(lang, 'roles.label')} heading>
                <div className="acad-roles">
                    {roleKeys.map((role) => (
                        <div className="acad-role" key={role}>
                            <h3>{t(lang, `role.${role}`)}</h3>
                            <p>{t(lang, `role.${role}.desc`)}</p>
                            <p className="acad-role-sees">{t(lang, `role.${role}.sees`)}</p>
                        </div>
                    ))}
                </div>
            </Group>

            <Group label={t(lang, 'steps.label')} heading>
                <NumberedList items={[t(lang, 'steps.1'), t(lang, 'steps.2'), t(lang, 'steps.3')]} />
            </Group>

            <Callout title={t(lang, 'note.title')} tone="note">
                {t(lang, 'note.body')}
            </Callout>
        </>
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
        <>
            <Header title={t(lang, 'login.title')} intro={t(lang, 'login.intro')} />
            {stage === 'form' ? (
                <div className="acad-panel">
                    <div className="acad-form">
                        <TextField label={t(lang, 'login.contact')} value={contact} onChange={setContact} />
                        <TextField label={t(lang, 'login.password')} value={password} onChange={setPassword} />
                    </div>
                    {error && (
                        <p className="acad-error" role="alert">
                            {error}
                        </p>
                    )}
                    <div className="acad-actions">
                        <FileButton variant="primary" onClick={submit}>
                            {t(lang, 'login.submit')}
                        </FileButton>
                    </div>
                </div>
            ) : (
                <div className="acad-panel">
                    <h3 className="acad-panel-title">{t(lang, 'login.chooseRole')}</h3>
                    <p className="acad-hint">{t(lang, 'login.chooseRoleIntro')}</p>
                    <div className="acad-roles">
                        {roleKeys.map((role) => (
                            <button
                                type="button"
                                className="acad-type"
                                key={role}
                                onClick={() => onSignIn(role, demoName[role])}
                            >
                                <strong>{t(lang, `role.${role}`)}</strong>
                                <span>{t(lang, `role.${role}.sees`)}</span>
                            </button>
                        ))}
                    </div>
                    <div className="acad-actions">
                        <button type="button" className="acad-text-button" onClick={() => setStage('form')}>
                            {t(lang, 'login.back')}
                        </button>
                    </div>
                </div>
            )}
            <Callout title={t(lang, 'note.title')} tone="note">
                {t(lang, 'auth.demoNote')}
            </Callout>
        </>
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
        <>
            <Header title={t(lang, 'signup.title')} intro={t(lang, 'signup.intro')} />
            <div className="acad-panel">
                <h3 className="acad-panel-title">{t(lang, 'signup.type')}</h3>
                <div className="acad-roles">
                    {roleKeys.map((value) => (
                        <button
                            type="button"
                            className="acad-type"
                            key={value}
                            aria-pressed={role === value}
                            onClick={() => {
                                setRole(value);
                                setExtra('');
                                setError('');
                            }}
                        >
                            <strong>{t(lang, `role.${value}`)}</strong>
                            <span>{t(lang, `role.${value}.desc`)}</span>
                        </button>
                    ))}
                </div>

                <div className="acad-form acad-form-spaced">
                    <TextField label={t(lang, 'signup.name')} value={name} onChange={setName} />
                    <TextField label={t(lang, 'signup.contact')} value={contact} onChange={setContact} />
                    <TextField label={t(lang, 'signup.password')} value={password} onChange={setPassword} />
                    {role === 'player' && <TextField label={t(lang, 'signup.year')} value={extra} onChange={setExtra} />}
                    {role === 'coach' && <TextField label={t(lang, 'signup.team')} value={extra} onChange={setExtra} />}
                    {role === 'parent' && <TextField label={t(lang, 'signup.invite')} value={extra} onChange={setExtra} />}
                </div>
                {role === 'parent' && <p className="acad-hint">{t(lang, 'signup.inviteHint')}</p>}
                {error && (
                    <p className="acad-error" role="alert">
                        {error}
                    </p>
                )}
                <div className="acad-actions">
                    <FileButton variant="primary" onClick={submit}>
                        {t(lang, 'signup.submit')}
                    </FileButton>
                </div>
            </div>
            <Callout title={t(lang, 'note.title')} tone="note">
                {t(lang, 'auth.demoNote')}
            </Callout>
        </>
    );
}

function PlayerView({ lang }: { lang: Lang }) {
    const player = playerAccount;
    const share = percent(player);
    return (
        <>
            <Group label={t(lang, 'dash.profile')} heading>
                <Facts
                    items={[
                        { label: t(lang, 'dash.team'), value: say(team, lang) },
                        { label: t(lang, 'dash.position'), value: say(player.position, lang) },
                        { label: t(lang, 'dash.year'), value: String(player.year) },
                        { label: t(lang, 'dash.jersey'), value: String(player.jersey) },
                        { label: t(lang, 'dash.coachName'), value: say(coachName, lang) },
                    ]}
                />
            </Group>
            <Group label={t(lang, 'dash.follow')} heading>
                <Rows>
                    <Row
                        name={t(lang, 'dash.attendance')}
                        detail={lang === 'ar' ? `${player.attended} من ${player.total} حصة` : `${player.attended} of ${player.total} sessions`}
                        value={`${share}%`}
                        valueKnown
                    />
                    <Row name={t(lang, 'dash.next')} detail={say(pitchName, lang)} value={say(nextSession, lang)} />
                </Rows>
                <Meter value={share} label={`${t(lang, 'dash.attendance')} ${share}%`} />
            </Group>
        </>
    );
}

function PlayerCard({ lang, player }: { lang: Lang; player: Player }) {
    const share = percent(player);
    return (
        <div className="acad-card">
            <div className="acad-card-head">
                <span className="acad-avatar" aria-hidden="true">
                    {initial(say(player.name, lang))}
                </span>
                <div>
                    <strong>{say(player.name, lang)}</strong>
                    <span>
                        {say(player.position, lang)} · {say(team, lang)}
                    </span>
                </div>
            </div>
            <Rows>
                <Row
                    name={t(lang, 'dash.attendance')}
                    detail={lang === 'ar' ? `${player.attended} من ${player.total} حصة` : `${player.attended} of ${player.total} sessions`}
                    value={`${share}%`}
                    valueKnown
                />
                <Row name={t(lang, 'dash.next')} detail={say(pitchName, lang)} value={say(nextSession, lang)} />
                <Row name={t(lang, 'dash.fee')} value={t(lang, player.fee === 'ok' ? 'dash.fee.ok' : 'dash.fee.late')} />
            </Rows>
        </div>
    );
}

function ParentView({ lang }: { lang: Lang }) {
    return (
        <Group label={t(lang, 'dash.children')} heading>
            <div className="acad-cards">
                {parentChildren.map((player) => (
                    <PlayerCard key={player.id} lang={lang} player={player} />
                ))}
            </div>
        </Group>
    );
}

function CoachView({ lang }: { lang: Lang }) {
    return (
        <>
            <Group label={t(lang, 'dash.squad')} heading>
                <Facts
                    items={[
                        { label: t(lang, 'dash.team'), value: say(team, lang) },
                        { label: t(lang, 'dash.count'), value: String(players.length) },
                        { label: t(lang, 'dash.avg'), value: `${averageAttendance()}%` },
                        { label: t(lang, 'dash.next'), value: say(nextSession, lang) },
                    ]}
                />
            </Group>
            <Group label={t(lang, 'dash.roster')} heading>
                <Rows>
                    {players.map((player) => (
                        <Row
                            key={player.id}
                            name={say(player.name, lang)}
                            detail={`${say(player.position, lang)} · ${player.year}`}
                            value={`${percent(player)}%`}
                            valueKnown
                        />
                    ))}
                </Rows>
            </Group>
        </>
    );
}

function Dashboard({ lang, session }: { lang: Lang; session: Session }) {
    const navigate = useNavigate();

    if (!session) {
        return (
            <>
                <Header title={t(lang, 'dash.noSession')} intro={t(lang, 'dash.noSessionBody')} />
                <div className="acad-actions">
                    <FileButton variant="primary" onClick={() => navigate('/login')}>
                        {t(lang, 'nav.login')}
                    </FileButton>
                    <FileButton variant="secondary" onClick={() => navigate('/signup')}>
                        {t(lang, 'nav.signup')}
                    </FileButton>
                </div>
            </>
        );
    }

    const displayName = say(session.name, lang);
    const greeting = lang === 'ar' ? `${t(lang, 'dash.welcome')}، ${displayName}` : `${t(lang, 'dash.welcome')}, ${displayName}`;

    return (
        <div className="acad-dash">
            <div className="acad-dash-head">
                <span className="acad-avatar" aria-hidden="true">
                    {initial(displayName)}
                </span>
                <div className="acad-dash-name">
                    <strong>{greeting}</strong>
                    <span className="acad-role-chip">{t(lang, `dash.account.${session.role}`)}</span>
                </div>
            </div>
            <Callout title={t(lang, 'dash.permissions')} tone="note">
                {t(lang, `dash.scope.${session.role}`)}
            </Callout>
            {session.role === 'player' && <PlayerView lang={lang} />}
            {session.role === 'parent' && <ParentView lang={lang} />}
            {session.role === 'coach' && <CoachView lang={lang} />}
        </div>
    );
}

export function App() {
    const [lang, setLang] = useState<Lang>('ar');
    const [session, setSession] = useState<Session>(null);
    const navigate = useNavigate();

    const signIn = (role: Role, name: LText) => {
        setSession({ role, name });
        navigate('/dashboard');
    };

    const signOut = () => {
        setSession(null);
        navigate('/');
    };

    return (
        <FileCard lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            <TopBar
                lang={lang}
                session={session}
                onToggleLang={() => setLang(lang === 'ar' ? 'en' : 'ar')}
                onSignOut={signOut}
            />
            <Routes>
                <Route path="/" element={<Home lang={lang} />} />
                <Route path="/login" element={<Login lang={lang} onSignIn={signIn} />} />
                <Route path="/signup" element={<Signup lang={lang} onSignUp={signIn} />} />
                <Route path="/dashboard" element={<Dashboard lang={lang} session={session} />} />
                <Route path="*" element={<Home lang={lang} />} />
            </Routes>
            <Closing>{t(lang, 'closing')}</Closing>
        </FileCard>
    );
}
