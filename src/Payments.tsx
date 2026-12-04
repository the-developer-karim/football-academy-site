import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import type { Lang } from './i18n';

const BUCKET = 'payment-proofs';

type Fee = { id: string; player_id: string; period: string; amount: number; status: 'paid' | 'late' };

/** A parent transfers to InstaPay or Vodafone Cash and sends proof. Nothing is collected online. */
export function TransferBox({ lang, fee, userId, onDone }: { lang: Lang; fee: Fee; userId: string; onDone: () => void }) {
    const T = (ar: string, en: string) => (lang === 'ar' ? ar : en);
    const [cfg, setCfg] = useState<{ instapay: string; vodafone_cash: string } | null>(null);
    const [open, setOpen] = useState(false);
    const [method, setMethod] = useState<'instapay' | 'vodafone_cash'>('instapay');
    const [ref, setRef] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState('');
    const [sent, setSent] = useState(false);

    useEffect(() => {
        void supabase
            .from('academy_settings')
            .select('instapay,vodafone_cash')
            .eq('id', 1)
            .maybeSingle()
            .then((r) => setCfg((r.data as { instapay: string; vodafone_cash: string } | null) ?? null));
    }, []);

    const target = method === 'instapay' ? cfg?.instapay ?? '' : cfg?.vodafone_cash ?? '';

    const submit = async () => {
        setBusy(true);
        setMsg('');
        let proofPath: string | null = null;
        if (file) {
            const ext = file.name.split('.').pop() || 'jpg';
            const path = `${userId}/${fee.id}-${Date.now()}.${ext}`;
            const up = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false });
            if (up.error) {
                setBusy(false);
                setMsg(up.error.message);
                return;
            }
            proofPath = path;
        }
        const ins = await supabase.from('payments').insert({
            fee_id: fee.id,
            parent_id: userId,
            amount: fee.amount,
            method,
            reference: ref.trim(),
            proof_path: proofPath,
            status: 'pending',
        });
        setBusy(false);
        if (ins.error) {
            setMsg(ins.error.message);
            return;
        }
        setSent(true);
        setOpen(false);
        onDone();
    };

    if (sent) return <p className="muted small">{T('تم إرسال إثبات التحويل، مستني تأكيد الأكاديمية.', 'Proof sent. Waiting for the academy to confirm.')}</p>;

    if (!open) {
        return (
            <button type="button" className="link-btn block" onClick={() => setOpen(true)}>
                {T('دفعت؟ ابعت إثبات التحويل', 'Paid? Send the transfer proof')}
            </button>
        );
    }

    return (
        <div className="pay-box">
            <p className="pay-due">
                {T('المطلوب', 'Due')}: <strong>{fee.amount}</strong> {T('جنيه', 'EGP')}
            </p>
            {!cfg || (!cfg.instapay && !cfg.vodafone_cash) ? (
                <p className="muted small">{T('الأكاديمية لسه مضافتش أرقام التحويل.', 'The academy has not added transfer numbers yet.')}</p>
            ) : (
                <>
                    <label className="pay-line">
                        <span>{T('حوّل على', 'Transfer to')}</span>
                        <select value={method} onChange={(e) => setMethod(e.target.value as 'instapay' | 'vodafone_cash')}>
                            <option value="instapay">InstaPay</option>
                            <option value="vodafone_cash">{T('فودافون كاش', 'Vodafone Cash')}</option>
                        </select>
                    </label>
                    <p className="pay-target" dir="ltr">{target || T('مش متسجل', 'not set')}</p>
                    <label className="pay-line">
                        <span>{T('صورة التحويل', 'Transfer screenshot')}</span>
                        <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                    </label>
                    <label className="pay-line">
                        <span>{T('رقم العملية (اختياري)', 'Reference (optional)')}</span>
                        <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="123456" />
                    </label>
                    <div className="pay-actions">
                        <button type="button" className="btn btn-primary sm" disabled={busy} onClick={() => void submit()}>
                            {busy ? T('بيبعت...', 'Sending...') : T('إرسال', 'Send')}
                        </button>
                        <button type="button" className="btn btn-ghost sm" onClick={() => setOpen(false)}>
                            {T('إلغاء', 'Cancel')}
                        </button>
                    </div>
                </>
            )}
            {msg && <p className="error small">{msg}</p>}
        </div>
    );
}

type Payment = {
    id: string;
    fee_id: string;
    parent_id: string;
    amount: number;
    method: string;
    reference: string;
    proof_path: string | null;
    status: string;
    note: string;
    created_at: string;
};

type FeeRow = { id: string; player_id: string; period: string; status: string };

/** The admin side: the two transfer numbers, and the queue of transfers waiting for a decision. */
export function PaymentsAdmin({ lang }: { lang: Lang }) {
    const T = (ar: string, en: string) => (lang === 'ar' ? ar : en);
    const [instapay, setInstapay] = useState('');
    const [vodafone, setVodafone] = useState('');
    const [rows, setRows] = useState<Payment[]>([]);
    const [fees, setFees] = useState<Record<string, FeeRow>>({});
    const [players, setPlayers] = useState<Record<string, string>>({});
    const [msg, setMsg] = useState('');
    const [ready, setReady] = useState(false);

    const load = useCallback(async () => {
        const [s, p, f, pl] = await Promise.all([
            supabase.from('academy_settings').select('*').eq('id', 1).maybeSingle(),
            supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(100),
            supabase.from('fees').select('id,player_id,period,status'),
            supabase.from('players').select('id,full_name'),
        ]);
        const cfg = s.data as { instapay: string; vodafone_cash: string } | null;
        if (cfg) {
            setInstapay(cfg.instapay);
            setVodafone(cfg.vodafone_cash);
        }
        const feeMap: Record<string, FeeRow> = {};
        ((f.data ?? []) as FeeRow[]).forEach((x) => (feeMap[x.id] = x));
        setFees(feeMap);
        const nameMap: Record<string, string> = {};
        ((pl.data ?? []) as { id: string; full_name: string }[]).forEach((x) => (nameMap[x.id] = x.full_name));
        setPlayers(nameMap);
        setRows((p.data ?? []) as Payment[]);
        setReady(true);
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const saveCfg = async () => {
        const r = await supabase.from('academy_settings').update({ instapay: instapay.trim(), vodafone_cash: vodafone.trim(), updated_at: new Date().toISOString() }).eq('id', 1);
        setMsg(r.error ? r.error.message : T('اتحفظ', 'Saved'));
    };

    const review = async (p: Payment, approve: boolean) => {
        let note = '';
        if (!approve) {
            note = window.prompt(T('سبب الرفض؟', 'Reason for rejecting?')) ?? '';
            if (!note) return;
        }
        const r = await supabase.rpc('payment_review', { p_id: p.id, p_approve: approve, p_note: note });
        setMsg(r.error ? r.error.message : approve ? T('اتقبل والاشتراك بقى مدفوع', 'Approved, the fee is now paid') : T('اترفض', 'Rejected'));
        await load();
    };

    const openProof = async (p: Payment) => {
        if (!p.proof_path) {
            setMsg(T('مفيش صورة مرفوعة', 'No screenshot attached'));
            return;
        }
        const r = await supabase.storage.from(BUCKET).createSignedUrl(p.proof_path, 600);
        if (r.error || !r.data) {
            setMsg(r.error?.message ?? 'error');
            return;
        }
        window.open(r.data.signedUrl, '_blank', 'noopener');
    };

    const pending = rows.filter((r) => r.status === 'pending');
    const done = rows.filter((r) => r.status !== 'pending');

    return (
        <>
            <div className="panel">
                <h3>{T('أرقام التحويل', 'Transfer numbers')}</h3>
                <p className="muted small">{T('الأرقام دي اللي بتظهر لولي الأمر في صفحته.', 'These are the numbers a parent sees on their page.')}</p>
                <div className="form-row">
                    <input placeholder="InstaPay" value={instapay} onChange={(e) => setInstapay(e.target.value)} dir="ltr" />
                    <input placeholder={T('فودافون كاش', 'Vodafone Cash')} value={vodafone} onChange={(e) => setVodafone(e.target.value)} dir="ltr" />
                    <button type="button" className="btn btn-primary" onClick={() => void saveCfg()}>{T('حفظ', 'Save')}</button>
                </div>
                {msg && <p className="muted small">{msg}</p>}
            </div>

            <h2 className="dash-h">{T('تحويلات مستنية المراجعة', 'Transfers waiting for review')} ({pending.length})</h2>
            {!ready && <p className="muted">{T('بيحمل...', 'Loading...')}</p>}
            {ready && pending.length === 0 && <p className="muted small">{T('مفيش حاجة مستنية.', 'Nothing waiting.')}</p>}
            <div className="list">
                {pending.map((p) => {
                    const fee = fees[p.fee_id];
                    return (
                        <div className="item pay-row" key={p.id}>
                            <div className="roster-name">
                                <strong>{fee ? players[fee.player_id] ?? '-' : '-'}</strong>
                                <small>
                                    {p.amount} {T('جنيه', 'EGP')} · {p.method === 'instapay' ? 'InstaPay' : T('فودافون كاش', 'Vodafone Cash')}
                                    {p.reference ? ` · ${p.reference}` : ''}
                                </small>
                            </div>
                            <button type="button" className="btn btn-ghost sm" onClick={() => void openProof(p)}>{T('الصورة', 'Screenshot')}</button>
                            <button type="button" className="btn btn-primary sm" onClick={() => void review(p, true)}>{T('قبول', 'Approve')}</button>
                            <button type="button" className="btn btn-ghost sm" onClick={() => void review(p, false)}>{T('رفض', 'Reject')}</button>
                        </div>
                    );
                })}
            </div>

            {done.length > 0 && (
                <>
                    <h2 className="dash-h">{T('تمت مراجعتها', 'Reviewed')}</h2>
                    <div className="list">
                        {done.slice(0, 20).map((p) => {
                            const fee = fees[p.fee_id];
                            return (
                                <div className="item" key={p.id}>
                                    <div className="roster-name">
                                        <strong>{fee ? players[fee.player_id] ?? '-' : '-'}</strong>
                                        <small>{p.amount} {T('جنيه', 'EGP')}{p.note ? ` · ${p.note}` : ''}</small>
                                    </div>
                                    <span className={`badge badge-${p.status === 'approved' ? 'ok' : 'late'}`}>
                                        {p.status === 'approved' ? T('مقبول', 'Approved') : T('مرفوض', 'Rejected')}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}
        </>
    );
}
