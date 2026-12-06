'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check } from 'lucide-react';

// Change the shared staff PIN. Devices already signed in stay signed in.
export default function ChangePinPage() {
  const [cur, setCur] = useState('');
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);

  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 8);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!/^\d{4,8}$/.test(p1)) { setErr('The new PIN must be 4 to 8 digits.'); return; }
    if (p1 !== p2) { setErr('The two new PINs don’t match.'); return; }
    setBusy(true);
    const res = await fetch('/api/staff/pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'change', pin: cur, newPin: p1 }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setErr(d.error ?? 'Something went wrong.'); return; }
    setDone(true);
  };

  const field = 'w-full rounded-xl border border-iron-200 px-4 py-3 text-base tracking-[0.4em] text-iron-900 focus:outline-none focus:ring-2 focus:ring-brand-500';

  return (
    <div className="space-y-5">
      <Link href="/staff" className="inline-flex items-center gap-1.5 text-sm text-iron-800 hover:text-iron-900">
        <ArrowLeft size={15} /> Back
      </Link>
      <div>
        <h1 className="font-display text-xl font-bold uppercase tracking-wide text-iron-900">Change PIN</h1>
        <p className="text-iron-800 text-xs mt-0.5">Everyone on staff uses the same PIN. Phones already signed in stay signed in.</p>
      </div>

      {done ? (
        <div className="bg-white rounded-2xl border border-iron-100 px-5 py-6 text-center">
          <Check className="mx-auto text-green-600" size={28} />
          <p className="mt-2 font-semibold text-iron-900">PIN changed</p>
          <p className="text-iron-800 text-sm mt-1">Use the new PIN next time a device asks for it.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="bg-white rounded-2xl border border-iron-100 p-5 space-y-4">
          <label className="block">
            <span className="block text-sm font-medium text-iron-700 mb-1.5">Current PIN</span>
            <input type="password" inputMode="numeric" autoComplete="off" value={cur} onChange={e => setCur(digits(e.target.value))} className={field} />
          </label>
          <label className="block">
            <span className="block text-sm font-medium text-iron-700 mb-1.5">New PIN</span>
            <input type="password" inputMode="numeric" autoComplete="off" value={p1} onChange={e => setP1(digits(e.target.value))} className={field} />
          </label>
          <label className="block">
            <span className="block text-sm font-medium text-iron-700 mb-1.5">New PIN again</span>
            <input type="password" inputMode="numeric" autoComplete="off" value={p2} onChange={e => setP2(digits(e.target.value))} className={field} />
          </label>
          {err && <p className="text-red-600 text-sm">{err}</p>}
          <button type="submit" disabled={busy || !cur || !p1 || !p2}
            className="w-full bg-brand-600 py-3.5 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? 'Saving…' : 'Save new PIN'}
          </button>
        </form>
      )}
    </div>
  );
}
