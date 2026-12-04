import type { MouseEvent } from 'react';
import { useState } from 'react';
import type { Lang } from './i18n';
import { t } from './i18n';

/** A player's personal invite code: tap to copy it. */
export function CodeChip({ lang, code, used }: { lang: Lang; code: string; used?: boolean }) {
    const [done, setDone] = useState(false);
    const copy = async (e: MouseEvent) => {
        e.stopPropagation();
        try {
            await navigator.clipboard.writeText(code);
        } catch {
            const el = document.createElement('textarea');
            el.value = code;
            document.body.appendChild(el);
            el.select();
            document.execCommand('copy');
            el.remove();
        }
        setDone(true);
        window.setTimeout(() => setDone(false), 1600);
    };
    return (
        <button type="button" className={`code-chip${used ? ' is-used' : ''}`} onClick={copy} title={t(lang, 'code.copy')}>
            <span dir="ltr">{code}</span>
            <em>{done ? t(lang, 'code.copied') : used ? t(lang, 'code.used') : t(lang, 'code.copy')}</em>
        </button>
    );
}
