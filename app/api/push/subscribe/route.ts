import { NextRequest, NextResponse } from 'next/server';
import { requireStaff } from '@/lib/staff-auth';
import { supabaseAdmin } from '@/lib/supabase/admin';

// Alerts are per DEVICE. Everyone signs in with the same shared PIN, so the staff
// account id is the same on every phone; the push endpoint is what tells Emily's
// phone from Joleen's. Every phone that turns alerts on gets them.

function endpointOf(v: unknown): string | null {
  return typeof v === 'string' && v.startsWith('http') ? v : null;
}

// POST <PushSubscription JSON> — save this phone (replaces its own old row only)
export async function POST(req: Request) {
  const { userId, error } = await requireStaff();
  if (error) return error;

  const subscription = await req.json();
  const endpoint = endpointOf(subscription?.endpoint);
  if (!endpoint) return NextResponse.json({ error: 'subscription.endpoint required' }, { status: 400 });
  const db = supabaseAdmin();

  // Keep this phone's mute choices if it signs up again.
  const { data: prev } = await db.from('push_subscriptions')
    .select('muted_topics').filter('subscription->>endpoint', 'eq', endpoint).limit(1).maybeSingle();
  await db.from('push_subscriptions').delete().filter('subscription->>endpoint', 'eq', endpoint);
  const { error: err } = await db.from('push_subscriptions').insert({
    staff_id: userId,
    subscription,
    muted_topics: prev?.muted_topics ?? [],
  });
  if (err) return NextResponse.json({ error: err.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

// DELETE ?endpoint= — stop alerts on this phone
export async function DELETE(req: NextRequest) {
  const { error } = await requireStaff();
  if (error) return error;
  const endpoint = endpointOf(req.nextUrl.searchParams.get('endpoint'));
  if (!endpoint) return NextResponse.json({ error: 'endpoint required' }, { status: 400 });
  await supabaseAdmin().from('push_subscriptions').delete().filter('subscription->>endpoint', 'eq', endpoint);
  return NextResponse.json({ ok: true });
}

// GET ?endpoint= — this phone's alert settings (for the toggle on the staff home page)
export async function GET(req: NextRequest) {
  const { error } = await requireStaff();
  if (error) return error;
  const endpoint = endpointOf(req.nextUrl.searchParams.get('endpoint'));
  if (!endpoint) return NextResponse.json({ subscribed: false, muted_topics: [] });
  const { data } = await supabaseAdmin().from('push_subscriptions')
    .select('muted_topics').filter('subscription->>endpoint', 'eq', endpoint).limit(1).maybeSingle();
  return NextResponse.json({ subscribed: !!data, muted_topics: data?.muted_topics ?? [] });
}

// PATCH { endpoint, muted_topics: string[] } — mute/unmute alert types on this phone
export async function PATCH(req: Request) {
  const { error } = await requireStaff();
  if (error) return error;
  const { endpoint: ep, muted_topics } = await req.json();
  const endpoint = endpointOf(ep);
  if (!endpoint) return NextResponse.json({ error: 'endpoint required' }, { status: 400 });
  if (!Array.isArray(muted_topics)) return NextResponse.json({ error: 'muted_topics must be an array' }, { status: 400 });
  const { error: err } = await supabaseAdmin().from('push_subscriptions')
    .update({ muted_topics: muted_topics.filter((t: unknown) => typeof t === 'string') })
    .filter('subscription->>endpoint', 'eq', endpoint);
  if (err) return NextResponse.json({ error: err.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
