import React, { useState } from 'react';

type Fee = { id: string; player_id: string; period: string; amount: number; status: 'paid' | 'late' };
type PlayerRef = { id: string; full_name: string; team_id: string | null; jersey_no: number | null };
type LFn = (k: string) => string;

type State = 'paid' | 'late' | 'due' | 'none';
type Row = { player: PlayerRef; state: State; lastPaid: string; monthsPaid: number; amount: number };

const pad = (n: number) => String(n).padStart(2, '0');
const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

function monthLabel(key: string) {
    if (!key) return '-';
    return new Date(`${key.slice(0, 7)}-01T12:00:00`).toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
}

/**
 * Renewal tracking: for every player, whether this month's subscription is paid,
 * overdue, or still due, and when the last payment landed. Read-only.
 */
export function Renewals({ L, players, fees, teamName }: { L: LFn; players: PlayerRef[]; fees: Fee[]; teamName: (id: string | null) => string }) {
    const [filter, setFilter] = useState<'all' | 'paid' | 'due' | 'late'>('all');
    const thisMonth = monthKey(new Date());

    const rows: Row[] = players.map((player) => {
        const mine = fees
            .filter((f) => f.player_id === player.id)
            .sort((a, b) => (a.period < b.period ? 1 : -1));
        const current = mine.find((f) => f.period.slice(0, 7) === thisMonth);
        const paid = mine.filter((f) => f.status === 'paid');
        const state: State = current ? (current.status === 'paid' ? 'paid' : 'late') : mine.length ? 'due' : 'none';
        return {
            player,
            state,
            lastPaid: paid[0]?.period?.slice(0, 7) ?? '',
            monthsPaid: paid.length,
            amount: Number(current?.amount ?? mine[0]?.amount ?? 0),
        };
    });

    const count = (s: State) => rows.filter((r) => r.state === s).length;
    const shown = filter === 'all' ? rows : rows.filter((r) => r.state === filter);
    const collected = rows.filter((r) => r.state === 'paid').reduce((a, r) => a + r.amount, 0);

    const badge = (s: State) =>
        s === 'paid' ? L('paid') : s === 'late' ? L('overdue') : s === 'due' ? L('renewDue') : L('renewNone');

    return (
        <>
            <div className="stats-grid stats-4">
                <div className="stat"><small>{L('renewPaid')}</small><strong>{count('paid')}</strong></div>
                <div className="stat"><small>{L('renewDue')}</small><strong>{count('due')}</strong></div>
                <div className="stat"><small>{L('renewLate')}</small><strong>{count('late')}</strong></div>
                <div className="stat"><small>{L('renewCollected')}</small><strong>{new Intl.NumberFormat('en-EG', { maximumFractionDigits: 0 }).format(collected)}</strong></div>
            </div>

            <div className="chips renew-filters">
                {(['all', 'paid', 'due', 'late'] as const).map((k) => (
                    <button key={k} type="button" className={`chip${filter === k ? ' on' : ''}`} onClick={() => setFilter(k)}>
                        {k === 'all' ? L('renewAll') : k === 'paid' ? L('renewPaid') : k === 'due' ? L('renewDue') : L('renewLate')}
                        <span className="chip-n">{k === 'all' ? rows.length : count(k)}</span>
                    </button>
                ))}
            </div>

            <div className="list">
                {shown.map((r) => (
                    <div className="item" key={r.player.id}>
                        <span className="avatar">{r.player.jersey_no ?? r.player.full_name.slice(0, 1)}</span>
                        <div className="roster-name grow">
                            <strong>{r.player.full_name}</strong>
                            <small>
                                {teamName(r.player.team_id)} · {L('lastPaid')}: {monthLabel(r.lastPaid)} · {L('monthsPaid')}: {r.monthsPaid}
                            </small>
                        </div>
                        <span className={`badge badge-${r.state === 'paid' ? 'ok' : r.state === 'late' ? 'late' : 'muted'}`}>{badge(r.state)}</span>
                    </div>
                ))}
                {shown.length === 0 && <p className="muted">{L('renewEmpty')}</p>}
            </div>
        </>
    );
}
