// Staff PIN storage (server only).
//
// No extra table: the PIN's scrypt hash, the wrong-try counter and the lockout time
// live in the app_metadata of the existing properties@ Supabase auth user. That
// account's id is also used as "recorded_by" on payments/notes/etc. now that
// there is one shared staff identity instead of per-person logins.

import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { supabaseAdmin } from '@/lib/supabase/admin';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const STAFF_ACCOUNT_EMAIL = 'properties@canyon-advisors.com';
export const PIN_PATTERN = /^\d{4,8}$/;
export const MAX_TRIES = 5;          // wrong PINs in a row before the pad locks
export const LOCK_MINUTES = 15;

type PinMeta = { hash?: string; fails?: number; locked_until?: string | null };

let cachedId: string | null = null;

export async function staffAccountId(): Promise<string | null> {
  if (cachedId) return cachedId;
  const db = supabaseAdmin();
  for (let page = 1; page <= 5; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data) return null;
    const hit = data.users.find(u => u.email?.toLowerCase() === STAFF_ACCOUNT_EMAIL);
    if (hit) { cachedId = hit.id; return hit.id; }
    if (data.users.length < 200) break;
  }
  return null;
}

async function readMeta(): Promise<{ id: string; app: Record<string, unknown>; pin: PinMeta }> {
  const id = await staffAccountId();
  if (!id) throw new Error(`Staff account ${STAFF_ACCOUNT_EMAIL} not found in Supabase auth`);
  const { data, error } = await supabaseAdmin().auth.admin.getUserById(id);
  if (error || !data.user) throw new Error('Could not read staff account');
  const app = (data.user.app_metadata ?? {}) as Record<string, unknown>;
  return { id, app, pin: (app.staff_pin ?? {}) as PinMeta };
}

async function writePin(id: string, app: Record<string, unknown>, pin: PinMeta) {
  const { error } = await supabaseAdmin().auth.admin.updateUserById(id, {
    app_metadata: { ...app, staff_pin: pin },
  });
  if (error) throw new Error('Could not save staff PIN');
}

async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(pin, salt, 32);
  return `scrypt.${salt.toString('base64')}.${key.toString('base64')}`;
}

async function matches(pin: string, stored: string): Promise<boolean> {
  const [algo, saltB64, keyB64] = stored.split('.');
  if (algo !== 'scrypt' || !saltB64 || !keyB64) return false;
  const want = Buffer.from(keyB64, 'base64');
  const got = await scrypt(pin, Buffer.from(saltB64, 'base64'), want.length);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function pinStatus() {
  const { pin } = await readMeta();
  const lockedUntil = pin.locked_until && new Date(pin.locked_until).getTime() > Date.now() ? pin.locked_until : null;
  return { pinSet: !!pin.hash, lockedUntil };
}

/** First-time setup. Refuses if a PIN already exists. */
export async function setFirstPin(newPin: string): Promise<'ok' | 'exists'> {
  const { id, app, pin } = await readMeta();
  if (pin.hash) return 'exists';
  await writePin(id, app, { hash: await hashPin(newPin), fails: 0, locked_until: null });
  return 'ok';
}

/** Checks a PIN with the lockout. */
export async function checkPin(attempt: string): Promise<{ ok: true } | { ok: false; lockedUntil: string | null; triesLeft: number }> {
  const { id, app, pin } = await readMeta();
  if (!pin.hash) return { ok: false, lockedUntil: null, triesLeft: MAX_TRIES };
  if (pin.locked_until && new Date(pin.locked_until).getTime() > Date.now()) {
    return { ok: false, lockedUntil: pin.locked_until, triesLeft: 0 };
  }
  if (await matches(attempt, pin.hash)) {
    if (pin.fails || pin.locked_until) await writePin(id, app, { ...pin, fails: 0, locked_until: null });
    return { ok: true };
  }
  const fails = (pin.fails ?? 0) + 1;
  if (fails >= MAX_TRIES) {
    const lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString();
    await writePin(id, app, { ...pin, fails: 0, locked_until: lockedUntil });
    return { ok: false, lockedUntil, triesLeft: 0 };
  }
  await writePin(id, app, { ...pin, fails, locked_until: null });
  return { ok: false, lockedUntil: null, triesLeft: MAX_TRIES - fails };
}

export async function replacePin(newPin: string) {
  const { id, app } = await readMeta();
  await writePin(id, app, { hash: await hashPin(newPin), fails: 0, locked_until: null });
}
