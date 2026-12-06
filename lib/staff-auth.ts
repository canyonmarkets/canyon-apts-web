import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { STAFF_COOKIE, verifyStaffToken } from '@/lib/staff-cookie';
import { staffAccountId } from '@/lib/staff-pin';

// Staff access since Dec 6 2026: one shared family PIN (see /staff/login and
// lib/staff-pin.ts). A device that entered the PIN carries a signed cookie for
// about a year. There is one staff identity, recorded as the properties@ account.
//
// The old manager-vs-caller split (lib/roles.ts) no longer applies: anyone with
// the PIN sees everything. If a caller who must NOT see the tenant side is ever
// hired, that split needs a second PIN.
export async function requireStaff() {
  const jar = await cookies();
  if (!(await verifyStaffToken(jar.get(STAFF_COOKIE)?.value))) {
    return { user: null, userId: null, error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  const userId = await staffAccountId();
  return { user: { id: userId, email: 'staff' }, userId, error: null };
}

export const requireManager = requireStaff;
