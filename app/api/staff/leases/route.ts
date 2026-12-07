import { NextResponse } from 'next/server';
import { requireStaff } from '@/lib/staff-auth';
import { supabaseAdmin } from '@/lib/supabase/admin';

// Our side of each apartment: the lease with the complex and the money we pay out.
// GET ?month=YYYY-MM-01 → units, leases, that month's expenses, and the utility
// overages collected from each unit's tenants that month (money back in).

const isMonth = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-01$/.test(s);
const isDate = (s: unknown) => s == null || s === '' || (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s));
const num = (v: unknown) => (v === '' || v == null ? null : Number.isFinite(Number(v)) ? Number(v) : NaN);
const tableMissing = (msg?: string) => !!msg && /property_(leases|expenses)/.test(msg) && /(schema cache|does not exist)/.test(msg);
function nextMonth(m: string) { const d = new Date(m + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 10); }

export async function GET(req: Request) {
  const { error } = await requireStaff();
  if (error) return error;
  const month = new URL(req.url).searchParams.get('month');
  if (!isMonth(month)) return NextResponse.json({ error: 'month=YYYY-MM-01 required' }, { status: 400 });
  const end = nextMonth(month);

  const db = supabaseAdmin();
  const [units, leases, expenses, tenancies, overages, charges] = await Promise.all([
    db.from('units').select('id, title, complex_name, unit_number').order('sort_order'),
    db.from('property_leases').select('*'),
    db.from('property_expenses').select('*').gte('month', month).lt('month', end).order('paid_on'),
    db.from('tenancies').select('id, unit_id, status').eq('status', 'active'),
    // Overage money collected this month (by the week it was for, else the day it came in)
    db.from('tenant_payments').select('tenancy_id, amount, week_due, paid_at, tenancies(unit_id)')
      .eq('type', 'utility_overage').gte('paid_at', month + 'T07:00:00Z').lt('paid_at', end + 'T07:00:00Z'),
    db.from('utility_charges').select('tenancy_id, overage, status, month').eq('month', month),
  ]);
  const setup_needed = tableMissing(leases.error?.message) || tableMissing(expenses.error?.message);
  const err = units.error ?? (setup_needed ? null : leases.error ?? expenses.error);
  if (err) return NextResponse.json({ error: err.message }, { status: 500 });

  return NextResponse.json({
    setup_needed,
    units: units.data ?? [],
    leases: setup_needed ? [] : leases.data,
    expenses: setup_needed ? [] : expenses.data,
    tenancies: tenancies.data ?? [],
    overages_collected: overages.data ?? [],
    utility_charges: charges.data ?? [],
  });
}

// Save a unit's lease details (creates it the first time).
export async function POST(req: Request) {
  const { error } = await requireStaff();
  if (error) return error;
  const b = await req.json();
  if (!b.unit_id) return NextResponse.json({ error: 'unit_id required' }, { status: 400 });
  if (![b.move_in, b.renewal_date].every(isDate)) return NextResponse.json({ error: 'Dates must be YYYY-MM-DD' }, { status: 400 });
  const base_rent = num(b.base_rent), monthly_total = num(b.monthly_total);
  if (Number.isNaN(base_rent) || Number.isNaN(monthly_total)) return NextResponse.json({ error: 'Rent amounts must be numbers' }, { status: 400 });

  const { data, error: err } = await supabaseAdmin().from('property_leases').upsert({
    unit_id: b.unit_id,
    property_name: String(b.property_name ?? '').trim(),
    move_in: b.move_in || null,
    renewal_date: b.renewal_date || null,
    base_rent, monthly_total,
    due_day: Math.min(28, Math.max(1, Number(b.due_day) || 1)),
    notes: String(b.notes ?? '').trim() || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'unit_id' }).select().single();
  if (err) return NextResponse.json({ error: err.message }, { status: 500 });
  return NextResponse.json({ lease: data });
}

// Record money paid out for a unit: complex rent, a utility bill, or anything else.
// For a utility bill, pass tenant_credit (the tenant's monthly allowance) and the
// overage gets opened on the active tenant automatically, same as entering it on their page.
export async function PUT(req: Request) {
  const { error } = await requireStaff();
  if (error) return error;
  const b = await req.json();
  const amount = num(b.amount);
  if (!b.unit_id || !isMonth(b.month) || !['rent', 'utility', 'other'].includes(b.category)
      || amount == null || Number.isNaN(amount) || amount < 0 || !isDate(b.paid_on)) {
    return NextResponse.json({ error: 'unit_id, month, category and amount required' }, { status: 400 });
  }
  const db = supabaseAdmin();
  const row = {
    unit_id: b.unit_id, month: b.month, category: b.category, amount,
    label: String(b.label ?? '').trim() || null,
    note: String(b.note ?? '').trim() || null,
    ...(b.paid_on ? { paid_on: b.paid_on } : {}),
  };
  const q = b.id ? db.from('property_expenses').update(row).eq('id', b.id) : db.from('property_expenses').insert(row);
  const { data, error: err } = await q.select().single();
  if (err) return NextResponse.json({ error: err.message }, { status: 500 });

  let overage: number | null = null;
  const credit = num(b.tenant_credit);
  if (!b.id && b.category === 'utility' && credit != null && !Number.isNaN(credit) && credit >= 0) {
    const { data: t } = await db.from('tenancies').select('id').eq('unit_id', b.unit_id).eq('status', 'active').limit(1).maybeSingle();
    if (t) {
      overage = Math.max(0, Math.round((amount - credit) * 100) / 100);
      await db.from('utility_charges').insert({
        tenancy_id: t.id, month: b.month, bill_amount: amount, credit, overage,
        status: overage > 0 ? 'pending' : 'waived',
      });
    }
  }
  return NextResponse.json({ expense: data, overage });
}

// Remove an expense entered by mistake.
export async function DELETE(req: Request) {
  const { error } = await requireStaff();
  if (error) return error;
  const { id } = await req.json();
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
  const db = supabaseAdmin();
  const { data: gone, error: err } = await db.from('property_expenses').delete().eq('id', id).select().maybeSingle();
  if (err) return NextResponse.json({ error: err.message }, { status: 500 });

  // A utility bill may have opened an overage on the tenant. If nobody has collected it
  // yet, it goes too; a collected one stays (the money really came in).
  if (gone?.category === 'utility' && gone.unit_id) {
    const { data: ts } = await db.from('tenancies').select('id').eq('unit_id', gone.unit_id);
    const ids = (ts ?? []).map(t => t.id);
    if (ids.length) {
      await db.from('utility_charges').delete()
        .in('tenancy_id', ids).eq('month', gone.month).eq('bill_amount', gone.amount).neq('status', 'collected');
    }
  }
  return NextResponse.json({ ok: true });
}
