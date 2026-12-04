import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import type { Lang } from './i18n';
import { supabase } from './supabase';

const T = (lang: Lang, ar: string, en: string) => (lang === 'ar' ? ar : en);

/** A player's code as a QR square. It is the same code the invite uses. */
export function PlayerQr({ text, size = 200 }: { text: string; size?: number }) {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        if (ref.current) void QRCode.toCanvas(ref.current, text, { width: size, margin: 1 });
    }, [text, size]);
    return <canvas ref={ref} className="qr-canvas" />;
}

type DetectorLike = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorCtor = new (options?: { formats?: string[] }) => DetectorLike;

/**
 * Camera check-in. Reads a player's QR with the browser's own barcode detector, so there is no
 * extra decoder and nothing leaves the phone. Falls back to a plain message when unsupported.
 */
export function QrScanner({ lang, onCode, onClose }: { lang: Lang; onCode: (code: string) => void; onClose: () => void }) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const seen = useRef<string>('');
    const [error, setError] = useState('');

    useEffect(() => {
        let stream: MediaStream | null = null;
        let timer: number | undefined;
        let cancelled = false;

        const start = async () => {
            const Ctor = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
            if (!Ctor) {
                setError(T(lang, 'المتصفح ده مش بيدعم قراءة QR. استخدم الأزرار العادية.', 'This browser cannot read QR codes. Use the normal buttons instead.'));
                return;
            }
            try {
                stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    await videoRef.current.play();
                }
            } catch {
                setError(T(lang, 'محتاج إذن الكاميرا عشان تمسح الكود.', 'Camera permission is needed to scan.'));
                return;
            }
            const detector = new Ctor({ formats: ['qr_code'] });
            const loop = async () => {
                if (cancelled || !videoRef.current) return;
                try {
                    const codes = await detector.detect(videoRef.current);
                    const value = codes[0]?.rawValue?.trim();
                    if (value && value !== seen.current) {
                        seen.current = value;
                        onCode(value);
                        window.setTimeout(() => (seen.current = ''), 1500);
                    }
                } catch {
                    /* an unreadable frame is not an error */
                }
                timer = window.setTimeout(loop, 400);
            };
            void loop();
        };

        void start();
        return () => {
            cancelled = true;
            if (timer) window.clearTimeout(timer);
            stream?.getTracks().forEach((track) => track.stop());
        };
    }, [lang, onCode]);

    return (
        <div className="qr-sheet" role="dialog" aria-modal="true">
            <div className="qr-card">
                <h3>{T(lang, 'امسح كود اللاعب', 'Scan the player code')}</h3>
                {error ? <p className="error small">{error}</p> : <video ref={videoRef} className="qr-video" playsInline muted />}
                <button type="button" className="btn btn-ghost" onClick={onClose}>
                    {T(lang, 'إغلاق', 'Close')}
                </button>
            </div>
        </div>
    );
}

export function QrCard({ lang, name, code, onClose }: { lang: Lang; name: string; code: string; onClose: () => void }) {
    return (
        <div className="qr-sheet" role="dialog" aria-modal="true" onClick={onClose}>
            <div className="qr-card" onClick={(e) => e.stopPropagation()}>
                <h3>{name}</h3>
                <PlayerQr text={code} />
                <p className="muted small" dir="ltr">{code}</p>
                <button type="button" className="btn btn-ghost" onClick={onClose}>
                    {T(lang, 'إغلاق', 'Close')}
                </button>
            </div>
        </div>
    );
}


/**
 * The player's own check-in code. It is signed on the server for the current minute
 * and fetched again every few seconds, so a screenshot stops working almost at once.
 */
export function RotatingQr({ lang }: { lang: Lang }) {
    const [token, setToken] = useState('');
    const [left, setLeft] = useState(0);
    const [error, setError] = useState('');

    useEffect(() => {
        let live = true;
        const load = async () => {
            const { data, error: er } = await supabase.rpc('player_qr_token');
            if (!live) return;
            if (er) {
                setError(er.message);
                return;
            }
            const d = data as { token: string; seconds_left: number };
            setToken(d.token);
            setLeft(d.seconds_left);
            setError('');
        };
        void load();
        // The code changes on the minute, so the countdown comes from the clock rather
        // than a counter that can drift, and the code is refreshed as it runs out.
        const secsLeft = () => 60 - (Math.floor(Date.now() / 1000) % 60);
        const poll = window.setInterval(() => void load(), 10000);
        const tick = window.setInterval(() => {
            const s = secsLeft();
            setLeft(s);
            if (s <= 2) void load();
        }, 1000);
        return () => {
            live = false;
            window.clearInterval(poll);
            window.clearInterval(tick);
        };
    }, []);

    if (error) {
        return (
            <section className="panel qr-mine">
                <h3>{T(lang, 'كودك لتسجيل الحضور', 'Your check-in code')}</h3>
                <p className="muted small">{T(lang, 'الكود بيظهر بعد ما يتوصل حسابك بلاعب.', 'The code appears once your account is linked to a player.')}</p>
            </section>
        );
    }

    return (
        <section className="panel qr-mine">
            <h3>{T(lang, 'كودك لتسجيل الحضور', 'Your check-in code')}</h3>
            <div className="qr-mine-body">
                {token ? <PlayerQr text={token} size={180} /> : <div className="qr-canvas qr-empty" />}
                <div className="qr-mine-side">
                    <p className="muted small">{T(lang, 'وريه للمدرب لما يحضرك. الكود بيتغير كل دقيقة، فالصورة اللي حد ياخدها مش هتنفع.', 'Show it to the coach when he checks you in. It changes every minute, so a screenshot will not work.')}</p>
                    <p className="qr-timer"><strong>{left}</strong> {T(lang, 'ثانية ويتغير', 'seconds until it changes')}</p>
                </div>
            </div>
        </section>
    );
}
