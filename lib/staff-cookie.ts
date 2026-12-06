// Staff "remember this device" cookie, set after the PIN pad (Dec 6 2026).
//
// Replaces the Supabase email/password + magic-link sign-in for /staff. The cookie
// holds only an expiry date and a signature; the signature key is derived from the
// server-only SUPABASE_SERVICE_ROLE_KEY, so the cookie cannot be forged.
//
// Uses Web Crypto so the same code runs in middleware (edge) and API routes (node).

export const STAFF_COOKIE = 'canyon_staff';
export const STAFF_COOKIE_DAYS = 400; // Chrome caps cookie life at 400 days

const enc = new TextEncoder();

async function hmacKey() {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  return crypto.subtle.importKey(
    'raw',
    enc.encode('canyon-staff-pin:' + secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

function b64url(buf: ArrayBuffer): string {
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function sign(body: string): Promise<string> {
  return b64url(await crypto.subtle.sign('HMAC', await hmacKey(), enc.encode(body)));
}

export async function makeStaffToken(): Promise<string> {
  const exp = Date.now() + STAFF_COOKIE_DAYS * 24 * 60 * 60 * 1000;
  const body = `v1.${exp}`;
  return `${body}.${await sign(body)}`;
}

export async function verifyStaffToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return false;
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;
  try {
    const expected = await sign(`${parts[0]}.${parts[1]}`);
    if (expected.length !== parts[2].length) return false;
    let diff = 0;
    for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ parts[2].charCodeAt(i);
    return diff === 0;
  } catch {
    return false;
  }
}

export const staffCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: STAFF_COOKIE_DAYS * 24 * 60 * 60,
};
