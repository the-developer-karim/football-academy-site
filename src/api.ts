import { supabase } from './supabase';

export type Role = 'player' | 'parent' | 'coach' | 'admin';
export type Profile = { id: string; role: Role; full_name: string; contact: string; approved: boolean };
export type PlayerRow = {
    id: string;
    team_id: string | null;
    full_name: string;
    position: string;
    birth_year: number | null;
    jersey_no: number | null;
};
export type Stat = { player_id: string; attended: number; total: number; percent: number };
export type Fee = { player_id: string; period: string; amount: number; status: 'paid' | 'late' };
export type Team = { id: string; name: string };
export type SessionRow = { id: string; team_id: string; starts_at: string; pitch: string };

export type DashData = {
    players: PlayerRow[];
    stats: Record<string, Stat>;
    fees: Record<string, Fee>;
    teams: Record<string, Team>;
    nextSession: Record<string, SessionRow>; // by team id
};

const must = <T,>(res: { data: T | null; error: { message: string } | null }): T => {
    if (res.error) throw new Error(res.error.message);
    return (res.data ?? ([] as unknown)) as T;
};

export async function loadProfile(): Promise<Profile | null> {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return null;
    const res = await supabase.from('profiles').select('*').eq('id', u.user.id).maybeSingle();
    if (res.error) throw new Error(res.error.message);
    return res.data as Profile | null;
}

export async function loadDashboard(): Promise<DashData> {
    const players = must<PlayerRow[]>(await supabase.from('players').select('*').order('jersey_no'));
    const stats = must<Stat[]>(await supabase.from('player_attendance_stats').select('*'));
    const fees = must<Fee[]>(await supabase.from('fees').select('*').order('period', { ascending: false }));
    const teams = must<Team[]>(await supabase.from('teams').select('id,name'));
    const sessions = must<SessionRow[]>(
        await supabase.from('sessions').select('*').gte('starts_at', new Date().toISOString()).order('starts_at'),
    );
    const out: DashData = { players, stats: {}, fees: {}, teams: {}, nextSession: {} };
    stats.forEach((s) => (out.stats[s.player_id] = s));
    fees.forEach((f) => {
        if (!out.fees[f.player_id]) out.fees[f.player_id] = f; // newest first
    });
    teams.forEach((t) => (out.teams[t.id] = t));
    sessions.forEach((s) => {
        if (!out.nextSession[s.team_id]) out.nextSession[s.team_id] = s;
    });
    return out;
}

export async function signUp(email: string, password: string, role: Role, fullName: string) {
    const res = await supabase.auth.signUp({ email, password, options: { data: { role, full_name: fullName } } });
    if (res.error) throw new Error(res.error.message);
    return res.data;
}

export async function signIn(email: string, password: string) {
    const res = await supabase.auth.signInWithPassword({ email, password });
    if (res.error) throw new Error(res.error.message);
}

export async function signOut() {
    await supabase.auth.signOut();
}

export async function redeemInvite(code: string) {
    const res = await supabase.rpc('redeem_invite', { p_code: code.trim() });
    if (res.error) throw new Error(res.error.message);
}

export async function createInvite(playerId: string, forRole: 'parent' | 'player'): Promise<string> {
    const code = `${forRole === 'parent' ? 'P' : 'K'}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const res = await supabase.from('invite_codes').insert({ code, player_id: playerId, for_role: forRole });
    if (res.error) throw new Error(res.error.message);
    return code;
}
