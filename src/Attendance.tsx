import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import { t, type Lang } from './i18n';
import type { Profile } from './api';
import { QrCard, QrScanner } from './Qr';

type Team = { id: string; name: string; coach_id: string | null };
type Sess = { id: string; team_id: string; starts_at: string; pitch: string };
type Pl = { id: string; team_id: string | null; full_name: string; position: string; jersey_no: number | null; code: string };
type Status = 'present' | 'late' | 'absent';

const TZ = 'Africa/Cairo';
const LOC = (lang: Lang) => (lang === 'ar' ? 'ar-EG' : 'en-GB');
const dayKey = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ });
const fmtDay = (lang: Lang, iso: string) =>
    new Date(iso).toLocaleDateString(LOC(lang), { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ });
const fmtTime = (lang: Lang, iso: string) =>
    new Date(iso).toLocaleTimeString(LOC(lang), { hour: 'numeric', minute: '2-digit', timeZone: TZ });

/** local datetime-input value for "now", rounded down to the nearest quarter hour */
function nowLocal() {
    const d = new Date();
    d.setMinutes(d.getMinutes() - (d.getMinutes() % 15), 0, 0);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const STATUSES: Status[] = ['present', 'late', 'absent'];

/**
 * One-tap attendance for coaches (and admins). Every tap writes straight to the
 * database, so a coach can mark a whole squad on a phone while standing on the pitch.
 */
export function AttendanceView({ lang, session }: { lang: Lang; session: Profile | null }) {
    const [teams, setTeams] = useState<Team[]>([]);
    const [sessions, setSessions] = useState<Sess[]>([]);
    const [players, setPlayers] = useState<Pl[]>([]);
    const [teamId, setTeamId] = useState('');
    const [sessId, setSessId] = useState('');
    const [att, setAtt] = useState<Record<string, Status>>({});
    const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
    const [ready, setReady] = useState(false);
    const [busy, setBusy] = useState(false);
    const [sheet, setSheet] = useState(false);
    const [when, setWhen] = useState(nowLocal());
    const [pitch, setPitch] = useState('');
    const [scan, setScan] = useState(false);
    const [qr, setQr] = useState<Pl | null>(null);

    const staff = !!session && (session.role === 'coach' || session.role === 'admin');
    const isAdmin = session?.role === 'admin';

    const load = useCallback(async () => {
        if (!session || !staff) return;
        const [a, b, c] = await Promise.all([
            supabase.from('teams').select('id,name,coach_id').order('name'),
            supabase.from('sessions').select('*').order('starts_at', { ascending: false }).limit(80),
            supabase.from('players').select('id,team_id,full_name,position,jersey_no,code').order('full_name'),
        ]);
        const bad = [a, b, c].find((r) => r.error);
        if (bad?.error) setMsg({ text: bad.error.message, bad: true });
        const tm = ((a.data ?? []) as Team[]).filter((x) => isAdmin || x.coach_id === session.id);
        setTeams(tm);
        setSessions((b.data ?? []) as Sess[]);
        setPlayers((c.data ?? []) as Pl[]);
        setTeamId((cur) => cur || tm[0]?.id || '');
        setReady(true);
    }, [session, staff, isAdmin]);

    useEffect(() => {
        void load();
    }, [load]);

    const teamSessions = useMemo(
        () => sessions.filter((s) => s.team_id === teamId).sort((x, y) => x.starts_at.localeCompare(y.starts_at)),
        [sessions, teamId],
    );

    // pick a sensible session: today's first, then the next one, then the latest past
    useEffect(() => {
        if (!teamSessions.length) {
            setSessId('');
            return;
        }
        if (teamSessions.some((s) => s.id === sessId)) return;
        const today = dayKey(new Date().toISOString());
        const now = Date.now();
        const pick =
            teamSessions.find((s) => dayKey(s.starts_at) === today) ??
            teamSessions.find((s) => new Date(s.starts_at).getTime() >= now) ??
            teamSessions[teamSessions.length - 1];
        setSessId(pick.id);
    }, [teamSessions, sessId]);

    useEffect(() => {
        if (!sessId) {
            setAtt({});
            return;
        }
        let live = true;
        supabase
            .from('attendance')
            .select('player_id,status')
            .eq('session_id', sessId)
            .then((r) => {
                if (!live) return;
                if (r.error) {
                    setMsg({ text: r.error.message, bad: true });
                    return;
                }
                const next: Record<string, Status> = {};
                (r.data ?? []).forEach((row) => (next[(row as { player_id: string }).player_id] = (row as { status: Status }).status));
                setAtt(next);
            });
        return () => {
            live = false;
        };
    }, [sessId]);

    const sess = teamSessions.find((s) => s.id === sessId);
    const squad = useMemo(
        () => players.filter((p) => p.team_id === teamId).sort((a, b) => (a.jersey_no ?? 99) - (b.jersey_no ?? 99)),
        [players, teamId],
    );

    const counts = useMemo(() => {
        const c = { present: 0, late: 0, absent: 0, none: 0 };
        squad.forEach((p) => {
            const st = att[p.id];
            if (st) c[st] += 1;
            else c.none += 1;
        });
        return c;
    }, [squad, att]);

    const mark = async (playerId: string, status: Status) => {
        if (!sess) return;
        const prev = att[playerId];
        setAtt((cur) => ({ ...cur, [playerId]: status }));
        setMsg(null);
        const r = await supabase.from('attendance').upsert({ session_id: sess.id, player_id: playerId, status });
        if (r.error) {
            setAtt((cur) => {
                const next = { ...cur };
                if (prev) next[playerId] = prev;
                else delete next[playerId];
                return next;
            });
            setMsg({ text: r.error.message, bad: true });
        }
    };

    const onScan = useCallback(
        (code: string) => {
            // A rotating code is signed by the server: it is checked there, and only
            // for the session open now, so an old screenshot is refused.
            if (code.startsWith('qr1.')) {
                if (!sessId) return;
                void (async () => {
                    const { data, error } = await supabase.rpc('mark_present_by_token', { p_token: code, p_session: sessId });
                    if (error) {
                        const expired = /expired/i.test(error.message);
                        setMsg({
                            text: expired
                                ? t(lang, 'att.scanExpired')
                                : /bad code/i.test(error.message)
                                  ? t(lang, 'att.scanNo')
                                  : error.message,
                            bad: true,
                        });
                        return;
                    }
                    setMsg({ text: `${t(lang, 'att.scanOk')} ${String(data)}`, bad: false });
                    void load();
                })();
                return;
            }
            const found = squad.find((p) => p.code === code);
            if (!found) {
                setMsg({ text: t(lang, 'att.scanNo'), bad: true });
                return;
            }
            void mark(found.id, 'present');
            setMsg({ text: `${t(lang, 'att.scanOk')} ${found.full_name}`, bad: false });
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [squad, sessId, lang],
    );

    const allPresent = async () => {
        if (!sess) return;
        const missing = squad.filter((p) => att[p.id] !== 'present');
        if (!missing.length) return;
        setBusy(true);
        const next = { ...att };
        missing.forEach((p) => (next[p.id] = 'present'));
        setAtt(next);
        const r = await supabase
            .from('attendance')
            .upsert(missing.map((p) => ({ session_id: sess.id, player_id: p.id, status: 'present' as Status })));
        setBusy(false);
        setMsg(r.error ? { text: r.error.message, bad: true } : { text: t(lang, 'att.allDone'), bad: false });
    };

    const addSession = async () => {
        if (!when || !teamId) return;
        setBusy(true);
        const r = await supabase
            .from('sessions')
            .insert({ team_id: teamId, starts_at: new Date(when).toISOString(), pitch: pitch.trim() })
            .select('id')
            .single();
        setBusy(false);
        if (r.error) {
            setMsg({ text: r.error.message, bad: true });
            return;
        }
        const id = (r.data as { id: string }).id;
        setSheet(false);
        setPitch('');
        await load();
        setSessId(id);
    };

    if (!session) {
        return (
            <section className="wrap empty">
                <h1>{t(lang, 'dash.noSession')}</h1>
                <p className="muted">{t(lang, 'dash.noSessionBody')}</p>
            </section>
        );
    }
    if (!staff) {
        return (
            <section className="wrap empty">
                <h1>{t(lang, 'att.title')}</h1>
                <p className="muted">{t(lang, 'att.staffOnly')}</p>
            </section>
        );
    }
    if (!ready) return <section className="wrap dash"><p className="muted">{t(lang, 'dash.loading')}</p></section>;
    if (!teams.length) return <section className="wrap dash"><h1 className="admin-h">{t(lang, 'att.title')}</h1><p className="muted">{t(lang, 'att.needTeam')}</p></section>;

    return (
        <section className="wrap dash attpage">
            <div className="att-head">
                <div>
                    <h1 className="admin-h">{t(lang, 'att.title')}</h1>
                    <p className="muted small">{t(lang, 'att.sub')}</p>
                </div>
                <button className="btn btn-primary" type="button" onClick={() => { setWhen(nowLocal()); setSheet(true); }}>
                    + {t(lang, 'att.new')}
                </button>
            </div>

            {teams.length > 1 && (
                <div className="pfilters">
                    <select aria-label={t(lang, 'att.team')} value={teamId} onChange={(e) => { setTeamId(e.target.value); setSessId(''); }}>
                        {teams.map((x) => (
                            <option key={x.id} value={x.id}>{x.name}</option>
                        ))}
                    </select>
                </div>
            )}

            {msg && <p className={msg.bad ? 'error' : 'notice'} role="status">{msg.text}</p>}

            {!teamSessions.length ? (
                <p className="panel">{t(lang, 'att.noSessions')}</p>
            ) : (
                <>
                    <div className="sess-strip" role="tablist" aria-label={t(lang, 'att.pick')}>
                        {teamSessions.slice(-8).reverse().map((s) => (
                            <button
                                key={s.id}
                                type="button"
                                role="tab"
                                aria-selected={s.id === sessId}
                                className={s.id === sessId ? 'sess-chip on' : 'sess-chip'}
                                onClick={() => setSessId(s.id)}
                            >
                                <strong>{fmtDay(lang, s.starts_at)}</strong>
                                <small>{fmtTime(lang, s.starts_at)}{s.pitch ? ` · ${s.pitch}` : ''}</small>
                            </button>
                        ))}
                    </div>

                    {sess && (
                        <div className="att-sum">
                            <span className="cnt ok">{counts.present} {t(lang, 'att.present')}</span>
                            <span className="cnt late">{counts.late} {t(lang, 'att.late')}</span>
                            <span className="cnt bad">{counts.absent} {t(lang, 'att.absent')}</span>
                            <span className="cnt none">{counts.none} {t(lang, 'att.none')}</span>
                            <button className="btn btn-dark sm" type="button" disabled={busy || counts.none === 0} onClick={() => void allPresent()}>
                                {t(lang, 'att.all')}
                            </button>
                            <button className="btn btn-ghost sm" type="button" onClick={() => setScan(true)}>
                                {t(lang, 'att.scan')}
                            </button>
                        </div>
                    )}

                    {sess && (
                        <div className="att-list">
                            {squad.map((p) => (
                                <div className={att[p.id] ? `att-card ${att[p.id]}` : 'att-card'} key={p.id}>
                                    <div className="att-card-top">
                                        <span className="avatar">{p.jersey_no ?? p.full_name.charAt(0)}</span>
                                        <div className="grow">
                                            <strong>{p.full_name}</strong>
                                            <small>{p.position || '-'}</small>
                                        </div>
                                        <button type="button" className="qr-mini" aria-label={t(lang, 'att.qr')} onClick={() => setQr(p)}>
                                            QR
                                        </button>
                                    </div>
                                    <div className="att-taps" role="group" aria-label={p.full_name}>
                                        {STATUSES.map((st) => (
                                            <button
                                                key={st}
                                                type="button"
                                                aria-pressed={att[p.id] === st}
                                                className={att[p.id] === st ? `att-tap ${st} on` : `att-tap ${st}`}
                                                onClick={() => void mark(p.id, st)}
                                            >
                                                {t(lang, `att.${st}`)}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                            {!squad.length && <p className="muted">{t(lang, 'att.noPlayers')}</p>}
                        </div>
                    )}

                    {scan && <QrScanner lang={lang} onCode={onScan} onClose={() => setScan(false)} />}
                    {qr && <QrCard lang={lang} name={qr.full_name} code={qr.code} onClose={() => setQr(null)} />}
                </>
            )}

            {sheet && (
                <div className="sheet-scrim" onClick={() => setSheet(false)}>
                    <div className="sheet" role="dialog" aria-modal="true" aria-label={t(lang, 'att.new')} onClick={(e) => e.stopPropagation()}>
                        <div className="sheet-head">
                            <h3>{t(lang, 'att.new')}</h3>
                            <button className="sheet-x" type="button" aria-label={t(lang, 'att.close')} onClick={() => setSheet(false)}>×</button>
                        </div>
                        <div className="sheet-body">
                            <label className="field"><span>{t(lang, 'att.when')}</span>
                                <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
                            </label>
                            <label className="field"><span>{t(lang, 'att.pitch')}</span>
                                <input value={pitch} onChange={(e) => setPitch(e.target.value)} placeholder={t(lang, 'att.pitchPh')} />
                            </label>
                            <div className="sheet-foot">
                                <button className="btn btn-ghost dark" type="button" onClick={() => setSheet(false)}>{t(lang, 'att.cancel')}</button>
                                <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void addSession()}>{t(lang, 'att.save')}</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
