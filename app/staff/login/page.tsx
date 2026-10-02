'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';

export default function StaffLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  // Magic-link fallback state (secondary path — kept so nobody can be locked out).
  const [linkMode, setLinkMode] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('error') === 'link') {
      setErr('That sign-in link expired or was already used. Sign in with your password below.');
    }
  }, []);

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setLoading(true);
    setErr('');
    const sb = supabaseBrowser();
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) {
      setErr(
        error.message === 'Invalid login credentials'
          ? 'That email and password don’t match. Check for typos, or use the sign-in link below.'
          : error.message,
      );
      return;
    }
    // Full refresh so middleware sees the new session cookie.
    router.push('/staff');
    router.refresh();
  };

  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setErr('');
    const sb = supabaseBrowser();
    const { error } = await sb.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/staff` },
    });
    setLoading(false);
    if (error) { setErr(error.message); return; }
    setSent(true);
  };

  return (
    <div className="min-h-screen bg-iron-900 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/Canyon_Logo-removebg-preview.png" alt="Canyon" className="h-12 w-auto mx-auto mb-3" />
          <h1 className="font-display text-xl font-bold uppercase tracking-widest text-white">Staff Access</h1>
          <p className="text-iron-400 text-sm mt-1">Canyon Apartments</p>
        </div>

        {sent ? (
          <div className="bg-white rounded-2xl p-6 text-center shadow-xl">
            <div className="text-4xl mb-3">📬</div>
            <h2 className="font-display text-lg font-bold uppercase tracking-wide text-iron-900 mb-2">Check Your Email</h2>
            <p className="text-iron-500 text-sm leading-relaxed">
              We sent a sign-in link to <strong>{email}</strong>.<br />
              Open it in <strong>this same browser</strong> — the link only works where it was requested.
            </p>
            <button
              onClick={() => { setSent(false); setLinkMode(false); }}
              className="mt-4 text-sm font-medium text-brand-600 hover:text-brand-700"
            >
              Back to password sign-in
            </button>
          </div>
        ) : (
          <form onSubmit={linkMode ? handleLink : handlePassword} className="bg-white rounded-2xl p-6 shadow-xl space-y-4">
            <div>
              <label className="block text-sm font-medium text-iron-700 mb-1.5">Email address</label>
              <input
                type="email"
                required
                autoFocus
                autoComplete="username"
                placeholder="joleen@canyon-advisors.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full rounded-xl border border-iron-200 px-4 py-3 text-base text-iron-900 placeholder:text-iron-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
              />
            </div>

            {!linkMode && (
              <div>
                <label className="block text-sm font-medium text-iron-700 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-iron-200 px-4 py-3 text-base text-iron-900 placeholder:text-iron-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                />
              </div>
            )}

            {err && <p className="text-red-600 text-sm">{err}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-brand-600 py-3.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60 transition-colors"
            >
              {loading ? (linkMode ? 'Sending…' : 'Signing in…') : (linkMode ? 'Send Sign-In Link' : 'Sign In')}
            </button>

            <button
              type="button"
              onClick={() => { setLinkMode(!linkMode); setErr(''); }}
              className="w-full text-center text-xs text-iron-400 hover:text-iron-600 transition-colors"
            >
              {linkMode ? 'Sign in with a password instead' : 'Trouble signing in? Email me a link'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
