import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { STAFF_COOKIE, makeStaffToken, staffCookieOptions, verifyStaffToken } from '@/lib/staff-cookie';
import { PIN_PATTERN, checkPin, pinStatus, replacePin, setFirstPin } from '@/lib/staff-pin';

export const runtime = 'nodejs';

// GET → is a PIN set yet, is the pad locked
export async function GET() {
  try {
    return NextResponse.json(await pinStatus());
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

// POST { mode: 'setup' | 'enter' | 'change', pin, newPin? }
export async function POST(req: Request) {
  const { mode, pin, newPin } = await req.json().catch(() => ({}));
  try {
    if (mode === 'setup') {
      if (typeof pin !== 'string' || !PIN_PATTERN.test(pin)) {
        return NextResponse.json({ error: 'PIN must be 4 to 8 digits' }, { status: 400 });
      }
      if ((await setFirstPin(pin)) === 'exists') {
        return NextResponse.json({ error: 'A PIN is already set' }, { status: 409 });
      }
      return signedIn();
    }

    if (mode === 'enter') {
      if (typeof pin !== 'string' || !PIN_PATTERN.test(pin)) {
        return NextResponse.json({ error: 'Wrong PIN' }, { status: 401 });
      }
      const r = await checkPin(pin);
      if (r.ok) return signedIn();
      return NextResponse.json({ error: 'Wrong PIN', lockedUntil: r.lockedUntil, triesLeft: r.triesLeft }, { status: 401 });
    }

    if (mode === 'change') {
      const jar = await cookies();
      if (!(await verifyStaffToken(jar.get(STAFF_COOKIE)?.value))) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      if (typeof newPin !== 'string' || !PIN_PATTERN.test(newPin)) {
        return NextResponse.json({ error: 'New PIN must be 4 to 8 digits' }, { status: 400 });
      }
      const r = await checkPin(typeof pin === 'string' ? pin : '');
      if (!r.ok) {
        return NextResponse.json({ error: 'Current PIN is wrong', lockedUntil: r.lockedUntil, triesLeft: r.triesLeft }, { status: 401 });
      }
      await replacePin(newPin);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unknown mode' }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

// DELETE → sign this device out
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(STAFF_COOKIE, '', { ...staffCookieOptions, maxAge: 0 });
  return res;
}

async function signedIn() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(STAFF_COOKIE, await makeStaffToken(), staffCookieOptions);
  return res;
}
