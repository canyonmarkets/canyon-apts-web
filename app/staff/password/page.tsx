'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';
import { ArrowLeft, Check } from 'lucide-react';

export default function ChangePasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [pw1, setPw1] = useState('');
  const [pw2, setPw2] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    supabaseBrowser().auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ''));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (pw1 !== pw2) { setErr('The two passwords don’t match.'); return; }
    if (pw1.length < 8) { setErr('Use at least 8 characters.'); return; }

    setLoading(true);
    const { error } = await supabaseBrowser().auth.updateUser({ password: pw1 });
    setLoading(false);
    if (error) { setErr(error.message); return; }

    setDone(true);
    setPw1('');
    setPw2('');
  };

  return (
    <div className="px-4 py-6 max-w-md mx-auto">
      <Link
        href="/staff"
        className="inline-flex items-center gap-1.5 text-sm text-iron-500 hover:text-iron-900 transition-colors mb-5"
      >
        <ArrowLeft size={16} /> Back
      </Link>

      <h1 className="font-display text-xl font-bold uppercase tracking-wide text-iron-900 mb-1">
        Change Password
      </h1>
      <p className="text-iron-500 text-sm mb-6">
        {email ? <>Signed in as <strong>{email}</strong>.</> : 'Loading…'}
      </p>

      {done ? (
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-iron-100 text-center">
          <div className="w-11 h-11 rounded-full bg-green-100 text-green-700 flex items-center justify-center mx-auto mb-3">
            <Check size={22} />
          </div>
          <h2 className="font-display text-base font-bold uppercase tracking-wide text-iron-900 mb-1.5">
            Password Updated
          </h2>
          <p className="text-iron-500 text-sm leading-relaxed">
            Use your new password next time you sign in. You&rsquo;re still signed in here.
          </p>
          <button
            onClick={() => router.push('/staff')}
            className="mt-4 w-full rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white hover:bg-brand-700 transition-colors"
          >
            Back to Today
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="bg-white rounded-2xl p-6 shadow-sm border border-iron-100 space-y-4">
          <div>
            <label className="block text-sm font-medium text-iron-700 mb-1.5">New password</label>
            <input
              type="password"
              required
              autoFocus
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={pw1}
              onChange={e => setPw1(e.target.value)}
              className="w-full rounded-xl border border-iron-200 px-4 py-3 text-base text-iron-900 placeholder:text-iron-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-iron-700 mb-1.5">Confirm new password</label>
            <input
              type="password"
              required
              autoComplete="new-password"
              placeholder="Type it again"
              value={pw2}
              onChange={e => setPw2(e.target.value)}
              className="w-full rounded-xl border border-iron-200 px-4 py-3 text-base text-iron-900 placeholder:text-iron-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
            />
          </div>

          {err && <p className="text-red-600 text-sm">{err}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-brand-600 py-3.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60 transition-colors"
          >
            {loading ? 'Saving…' : 'Update Password'}
          </button>

          <p className="text-center text-xs text-iron-400">
            Pick something only you know — not a password you use anywhere else.
          </p>
        </form>
      )}
    </div>
  );
}
