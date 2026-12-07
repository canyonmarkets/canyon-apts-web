import { NextResponse } from 'next/server';
import { requireStaff } from '@/lib/staff-auth';
import { supabaseAdmin } from '@/lib/supabase/admin';

// Balance sheet data: money in (tenant_payments) and money out (property_expenses)
// for ?from=YYYY-MM-01 through ?to=YYYY-MM-01 (whole months, inclusive). The page does the math.
const isMonth = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-01$/.test(s);
function nextMonth(m: string) { const d = new Date(m + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 10); }

type Pay = { id: string; type: string; amount: number; week_due: string | null; paid_at: string; tenancies: { unit_id: string | null } | null };

export async function GET(req: Request) {
  const { error } = await requireStaff();
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  const from = sp.get('from'), to = sp.get('to');
  if (!isMonth(from) || !isMonth(to) || from > to) return NextResponse.json({ error: 'from/to=YYYY-MM-01 required' }, { status: 400 });
  const end = nextMonth(to);

  const db = supabaseAdmin();
  const sel = 'id, type, amount, week_due, paid_at, tenancies(unit_id)';
  // Phoenix month boundaries are 07:00 UTC.
  const [byWeek, byDay, expenses, units] = await Promise.all([
    db.from('tenant_payments').select(sel).gte('week_due', from).lt('week_due', end).limit(20000),
    db.from('tenant_payments').select(sel).is('week_due', null).gte('paid_at', from + 'T07:00:00Z').lt('paid_at', end + 'T07:00:00Z').limit(20000),
    db.from('property_expenses').select('id, unit_id, month, category, label, amount').gte('month', from).lt('month', end).limit(20000),
    db.from('units').select('id, title, complex_name, unit_number').order('sort_order'),
  ]);
  const err = byWeek.error ?? byDay.error ?? units.error;
  if (err) return NextResponse.json({ error: err.message }, { status: 500 });
  const setup_needed = !!expenses.error && /property_expenses/.test(expenses.error.message);
  if (expenses.error && !setup_needed) return NextResponse.json({ error: expenses.error.message }, { status: 500 });

  const income = [...(byWeek.data ?? []), ...(byDay.data ?? [])] as unknown as Pay[];
  return NextResponse.json({
    setup_needed,
    income: income.map(p => ({ type: p.type, amount: Number(p.amount), week_due: p.week_due, paid_at: p.paid_at, unit_id: p.tenancies?.unit_id ?? null })),
    expenses: (expenses.data ?? []).map(e => ({ ...e, amount: Number(e.amount) })),
    units: units.data ?? [],
  });
}
