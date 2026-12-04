import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { App } from './App';
import './style.css';

createRoot(document.getElementById('root')!).render(
    <HashRouter>
        <App />
    </HashRouter>,
);

// Stale-page guard: GitHub Pages serves index.html from a CDN cache for ~10 minutes.
// Fetch it with a unique query (cache miss); if it points to a newer JS bundle, reload once.
const current = document.querySelector('script[type="module"][src*="assets/index-"]')?.getAttribute('src');
if (current && !location.hostname.startsWith('localhost')) {
    fetch(`${location.pathname}?v=${Date.now()}`, { cache: 'no-store' })
        .then((r) => r.text())
        .then((html) => {
            const latest = html.match(/assets\/index-[A-Za-z0-9_-]+\.js/)?.[0];
            if (latest && !current.includes(latest) && !sessionStorage.getItem('reloaded-for-update')) {
                sessionStorage.setItem('reloaded-for-update', '1');
                location.reload();
            }
        })
        .catch(() => undefined);
}

// Installable app: the service worker keeps the shell so it opens from the home screen and offline.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => undefined);
    });
}
