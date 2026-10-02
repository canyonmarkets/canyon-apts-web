import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import type { EmailOtpType } from '@supabase/supabase-js';

// Magic-link landing point. Exchanges the one-time code in the email link for a
// session cookie, then forwards to the staff app. Without this route the
// middleware bounces the login back to /staff/login before the code is used.
export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const next = searchParams.get('next') ?? '/staff';

  const supabase = await supabaseServer();

  // Log the real reason a sign-in failed. Without this every failure mode
  // (consumed link, missing PKCE verifier, genuine expiry, wrong origin)
  // renders the same misleading "expired or already used" message.
  const cookieNames = req.cookies.getAll().map(c => c.name);
  const hasVerifier = cookieNames.some(n => n.includes('auth-token-code-verifier'));
  console.log('[auth/callback]', {
    hasCode: !!code, hasTokenHash: !!tokenHash, type,
    hasPkceVerifier: hasVerifier, cookies: cookieNames,
  });

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    console.error('[auth/callback] exchangeCodeForSession FAILED:', error.status, error.code, error.message);
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    console.error('[auth/callback] verifyOtp FAILED:', error.status, error.code, error.message);
  } else {
    console.error('[auth/callback] NO code and NO token_hash in URL — params:', [...searchParams.keys()]);
  }

  return NextResponse.redirect(`${origin}/staff/login?error=link`);
}
