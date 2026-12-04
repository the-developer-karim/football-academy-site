// Local stand-in for the `@instinct/files` component kit, so the site builds outside its original environment.
import React from 'react';
import { HashRouter, Link as RLink, NavLink as RNavLink, Route, Routes, useNavigate } from 'react-router-dom';

export { Route, Routes, useNavigate };

export function FileRouter({ children }: { children: React.ReactNode }) {
    return <HashRouter>{children}</HashRouter>;
}

export function FileCard({ lang, dir, children }: { lang: string; dir: 'rtl' | 'ltr'; children: React.ReactNode }) {
    React.useEffect(() => {
        document.documentElement.lang = lang;
        document.documentElement.dir = dir;
    }, [lang, dir]);
    return <main className="kit-card">{children}</main>;
}

export function Header({ title, intro }: { title: string; intro?: string }) {
    return (
        <div className="kit-header">
            <h1>{title}</h1>
            {intro && <p>{intro}</p>}
        </div>
    );
}

export function Group({ label, heading, children }: { label: string; heading?: boolean; children: React.ReactNode }) {
    return (
        <section className="kit-group">
            {heading ? <h2>{label}</h2> : <h3>{label}</h3>}
            {children}
        </section>
    );
}

export function Rows({ children }: { children: React.ReactNode }) {
    return <div className="kit-rows">{children}</div>;
}

export function Row({ name, detail, value }: { name: string; detail?: string; value?: string; valueKnown?: boolean }) {
    return (
        <div className="kit-row">
            <div className="kit-row-main">
                <strong>{name}</strong>
                {detail && <span>{detail}</span>}
            </div>
            {value !== undefined && <div className="kit-row-value">{value}</div>}
        </div>
    );
}

export function Facts({ items }: { items: { label: string; value: string }[] }) {
    return (
        <dl className="kit-facts">
            {items.map((i) => (
                <div key={i.label}>
                    <dt>{i.label}</dt>
                    <dd>{i.value}</dd>
                </div>
            ))}
        </dl>
    );
}

export function Callout({ title, tone, children }: { title: string; tone?: string; children: React.ReactNode }) {
    return (
        <aside className={`kit-callout kit-callout-${tone ?? 'note'}`}>
            <strong>{title}</strong>
            <p>{children}</p>
        </aside>
    );
}

export function NumberedList({ items }: { items: string[] }) {
    return (
        <ol className="kit-list">
            {items.map((i) => (
                <li key={i}>{i}</li>
            ))}
        </ol>
    );
}

export function FileButton({
    variant,
    onClick,
    children,
}: {
    variant?: 'primary' | 'secondary';
    onClick?: () => void;
    children: React.ReactNode;
}) {
    return (
        <button type="button" className={`kit-btn kit-btn-${variant ?? 'primary'}`} onClick={onClick}>
            {children}
        </button>
    );
}

export function TextField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
    const secret = /password|كلمة السر/i.test(label);
    return (
        <label className="kit-field">
            <span>{label}</span>
            <input type={secret ? 'password' : 'text'} value={value} onChange={(e) => onChange(e.target.value)} />
        </label>
    );
}

export function Link({ to, className, children }: { to: string; className?: string; children: React.ReactNode }) {
    return (
        <RLink to={to} className={className}>
            {children}
        </RLink>
    );
}

export function NavLink({ to, end, children }: { to: string; end?: boolean; children: React.ReactNode }) {
    return (
        <RNavLink to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
            {children}
        </RNavLink>
    );
}

export function Closing({ children }: { children: React.ReactNode }) {
    return <footer className="kit-closing">{children}</footer>;
}
