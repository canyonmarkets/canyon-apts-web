import { NextResponse } from 'next/server';
import { requireManager } from '@/lib/staff-auth';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { mondayOf, fmtWeek } from '@/lib/rent';
import { scheduleRateChange, cancelRateChange } from '@/lib/rate';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function load(id: string) {
  const db = supabaseAdmin();
  const { data, error } = await db.from('tenancies').select('id, weekly_rate, rate_changes').eq('id', id).single();
  return { db, tenancy: data, error };
}

// POST { rate, from: YYYY-MM-DD } → the new rate starts the rent week containing `from`.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireManager();
  if (error) return error;
  const { id } = await params;
  const { rate, from } = await req.json();
  const amount = Number(rate);
  if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: 'Enter the new weekly rate.' }, { status: 400 });
  if (typeof from !== 'string' || !DATE.test(from)) return NextResponse.json({ error: 'Pick the date it starts.' }, { status: 400 });

  const { db, tenancy, error: err } = await load(id);
  if (err || !tenancy) return NextResponse.json({ error: err?.message ?? 'Not found' }, { status: err ? 500 : 404 });

  const week = mondayOf(new Date(from + 'T12:00:00Z'));
  const next = scheduleRateChange(tenancy, week, amount);
  const { error: upErr } = await db.from('tenancies').update(next).eq('id', id);
  if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 });
  const prev = next.rate_changes[next.rate_changes.length - 1]?.prev;
  try {
    await db.from('tenancy_events').insert({ tenancy_id: id, type: 'note', note: `💲 Weekly rate ${prev ? `$${prev} → ` : ''}$${amount}, starting the week of ${fmtWeek(week)}` });
  } catch { /* the log line is nice to have */ }
  return NextResponse.json({ ok: true, from: week, ...next });
}

// DELETE ?from=YYYY-MM-DD → cancel a scheduled change.
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireManager();
  if (error) return error;
  const { id } = await params;
  const from = new URL(req.url).searchParams.get('from') ?? '';
  if (!DATE.test(from)) return NextResponse.json({ error: 'from=YYYY-MM-DD required' }, { status: 400 });

  const { db, tenancy, error: err } = await load(id);
  if (err || !tenancy) return NextResponse.json({ error: err?.message ?? 'Not found' }, { status: err ? 500 : 404 });

  const next = cancelRateChange(tenancy, from);
  const { error: upErr } = await db.from('tenancies').update(next).eq('id', id);
  if (upErr) return NextResponse.json({ error: upErr.message }, { status: 500 });
  return NextResponse.json({ ok: true, ...next });
}
