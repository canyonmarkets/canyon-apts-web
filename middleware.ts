import { type NextRequest, NextResponse } from 'next/server';
import { STAFF_COOKIE, verifyStaffToken } from '@/lib/staff-cookie';

// /staff needs the family PIN once per device (see app/staff/login and lib/staff-pin.ts).
export async function middleware(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith('/staff/login')) return NextResponse.next();
  if (!(await verifyStaffToken(req.cookies.get(STAFF_COOKIE)?.value))) {
    return NextResponse.redirect(new URL('/staff/login', req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ['/staff/:path*'] };
