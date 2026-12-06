'use client';

import { useCallback, useEffect, useState } from 'react';
import { Delete } from 'lucide-react';

// Staff PIN pad (Dec 6 2026). One shared family PIN, entered once per device.
// First visit ever (no PIN stored yet): the pad asks for a new PIN twice.
type Phase = 'loading' | 'setup' | 'confirm' | 'enter' | 'error';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'];

export default function StaffPinPage() {
  const [phase, setPhase] = useState<Phase>('loading');
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);

  useEffect(() => {
    fetch('/api/staff/pin')
      .then(r => r.json())
      .then(d => {
        if (d.error) { setPhase('error'); setMsg(d.error); return; }
        setPhase(d.pinSet ? 'enter' : 'setup');
        if (d.lockedUntil) setMsg(lockMsg(d.lockedUntil));
      })
      .catch(() => { setPhase('error'); setMsg('Could not reach the server.'); });
  }, []);

  const wrong = (text: string) => { setMsg(text); setPin(''); setShake(s => s + 1); };

  const submit = useCallback(async () => {
    if (busy || pin.length < 4) return;
    if (phase === 'setup') { setFirstPin(pin); setPin(''); setMsg(''); setPhase('confirm'); return; }
    if (phase === 'confirm' && pin !== firstPin) {
      setFirstPin(''); setPhase('setup'); wrong('Those didn’t match. Choose the PIN again.'); return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/staff/pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: phase === 'confirm' ? 'setup' : 'enter', pin }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        const next = new URLSearchParams(window.location.search).get('next');
        window.location.replace(next && next.startsWith('/staff') ? next : '/staff');
        return;
      }
      if (d.lockedUntil) wrong(lockMsg(d.lockedUntil));
      else if (res.status === 401) wrong(d.triesLeft ? `Wrong PIN. ${d.triesLeft} ${d.triesLeft === 1 ? 'try' : 'tries'} left.` : 'Wrong PIN.');
      else wrong(d.error ?? 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }, [busy, pin, phase, firstPin]);

  const press = useCallback((k: string) => {
    if (busy) return;
    if (k === 'clear') { setPin(''); return; }
    if (k === 'back') { setPin(p => p.slice(0, -1)); return; }
    setMsg(m => (m.startsWith('Locked') ? m : ''));
    setPin(p => (p.length < 8 ? p + k : p));
  }, [busy]);

  // Keyboard: digits, Backspace, Enter
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('back');
      else if (e.key === 'Escape') press('clear');
      else if (e.key === 'Enter') submit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [press, submit]);

  const title =
    phase === 'setup' ? 'Choose the staff PIN' :
    phase === 'confirm' ? 'Type it once more' :
    'Enter PIN';
  const hint =
    phase === 'setup' ? '4 to 8 digits. Everyone on staff uses this same PIN.' :
    phase === 'confirm' ? 'Just to be sure.' :
    'This device will stay signed in for a year.';

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[320px] text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/Canyon_Logo-removebg-preview.png" alt="Canyon" className="h-12 w-auto mx-auto mb-3" />
        <h1 className="font-display text-xl uppercase tracking-widest text-white">Staff</h1>
        <p className="text-iron-400 text-sm mt-1">Canyon Apartments</p>

        {phase === 'loading' && <div className="mt-10 mx-auto w-8 h-8 border-4 border-white/20 border-t-brand-500 rounded-full animate-spin" />}
        {phase === 'error' && <p className="mt-8 text-red-600 text-sm">{msg}</p>}

        {phase !== 'loading' && phase !== 'error' && (
          <div className="mt-8 bg-white rounded-2xl border border-iron-100 px-6 pt-6 pb-5">
            <p className="font-mono text-sm uppercase text-iron-900">{title}</p>
            <p className="text-iron-500 text-xs mt-1">{hint}</p>

            <div key={shake} className={`mt-5 h-6 flex items-center justify-center gap-3 ${shake ? 'pin-shake' : ''}`}>
              {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
                <span key={i} className={`pin-dot ${i < pin.length ? 'is-on' : ''}`} />
              ))}
            </div>
            <p className={`mt-3 min-h-[20px] text-sm ${msg ? 'text-red-600' : ''}`}>{msg}</p>

            <div className="mt-2 grid grid-cols-3 gap-3">
              {KEYS.map(k => (
                <button key={k} type="button" onClick={() => press(k)}
                  aria-label={k === 'back' ? 'Delete' : k === 'clear' ? 'Clear' : k}
                  className={`pin-key ${k === 'clear' || k === 'back' ? 'is-fn' : ''}`}>
                  {k === 'back' ? <Delete size={20} /> : k === 'clear' ? 'Clear' : k}
                </button>
              ))}
            </div>

            <button type="button" onClick={submit} disabled={busy || pin.length < 4}
              className="mt-5 w-full bg-brand-600 py-3.5 text-base font-semibold text-white disabled:opacity-50">
              {busy ? 'Checking…' : phase === 'setup' ? 'Next' : phase === 'confirm' ? 'Save PIN' : 'Unlock'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function lockMsg(until: string) {
  const t = new Date(until).toLocaleTimeString('en-US', { timeZone: 'America/Phoenix', hour: 'numeric', minute: '2-digit' });
  return `Locked after too many wrong tries. Try again at ${t}.`;
}
