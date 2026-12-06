// Demo mode for the How-To player.
//
// The player loads real staff pages in an <iframe name="canyon-howto">. Inside that
// frame (and ONLY there) every /api/ request is answered in the browser from the
// sample data in demo-api.ts, so a demo can record payments, send emails and move
// people out without touching a single real record. Confirm boxes auto-accept and
// new tabs are suppressed so the cursor never stalls.

import { isDemoFrame } from './demo-frame';
export { DEMO_FRAME_NAME, isDemoFrame } from './demo-frame';

let installed = false;

export function installDemoMode() {
  if (installed || !isDemoFrame()) return;
  installed = true;
  // The player checks this flag and refuses to drive a frame without it.
  (window as Window & { __canyonDemo?: boolean }).__canyonDemo = true;

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(href, window.location.origin);
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) return realFetch(input, init);

    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    let body: unknown = init?.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { /* leave as text */ } }

    const { demoApi } = await import('./demo-api');
    await new Promise(r => setTimeout(r, 160)); // feels like a real save
    const res = demoApi(method, url.pathname, url.searchParams, body);
    return new Response(JSON.stringify(res.json ?? {}), { status: res.status, headers: { 'Content-Type': 'application/json' } });
  };

  window.confirm = () => true;
  window.alert = () => {};
  window.open = () => null;

  // A demo never opens the computer's file picker; the script shows a pop-up instead.
  document.addEventListener('click', e => {
    const t = e.target as HTMLElement | null;
    const input = t?.closest('input[type="file"]') ?? (t?.closest('label') as HTMLLabelElement | null)?.control;
    if (input instanceof HTMLInputElement && input.type === 'file') e.preventDefault();
    // Links straight to the API (the tax-ledger download) would hit the real server: block them.
    const link = t?.closest('a[href]') as HTMLAnchorElement | null;
    if (link && new URL(link.href, location.href).pathname.startsWith('/api/')) e.preventDefault();
  }, true);
}
