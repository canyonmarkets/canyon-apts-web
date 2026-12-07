'use client';

// Our Leases: Canyon's side of every apartment. The lease with the complex, the rent
// we pay them each month, the utility bills we pay, and overages collected back.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Pencil, X, Check, Undo2, CalendarClock, Zap, Plus, Scale } from 'lucide-react';
import { phxToday, thisMonth, shiftMonth, fmtMonth, money, unitLabel, type Unit } from '@/lib/books';

interface Lease {
  id: string; unit_id: string | null; property_name: string; move_in: string | null; renewal_date: string | null;
  base_rent: number | null; monthly_total: number | null; due_day: number; notes: string | null;
}
interface Expense { id: string; unit_id: string | null; month: string; category: 'rent' | 'utility' | 'other'; label: string | null; amount: number; paid_on: string; note: string | null; }
interface Overage { tenancy_id: string; amount: number; tenancies: { unit_id: string | null } | null; }
interface Charge { tenancy_id: string; overage: number; status: string; }
interface Tenancy { id: string; unit_id: string | null; }

const fmtDate = (d: string | null) => d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '—';
const fmtShort = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const daysUntil = (d: string) => Math.round((new Date(d + 'T12:00:00Z').getTime() - new Date(phxToday() + 'T12:00:00Z').getTime()) / 86400000);

type ExpenseDraft = { unit: Unit; category: Expense['category']; lease: Lease | null; hasTenant: boolean };

export default function LeasesPage() {
  const [month, setMonth] = useState(thisMonth());
  const [units, setUnits] = useState<Unit[]>([]);
  const [leases, setLeases] = useState<Lease[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [overages, setOverages] = useState<Overage[]>([]);
  const [charges, setCharges] = useState<Charge[]>([]);
  const [tenancies, setTenancies] = useState<Tenancy[]>([]);
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editFor, setEditFor] = useState<Unit | null>(null);
  const [draft, setDraft] = useState<ExpenseDraft | null>(null);

  const load = useCallback(async (m: string) => {
    setLoading(true);
    const res = await fetch(`/api/staff/leases?month=${m}`);
    if (res.ok) {
      const d = await res.json();
      setUnits(d.units); setLeases(d.leases); setExpenses(d.expenses);
      setOverages(d.overages_collected); setCharges(d.utility_charges); setTenancies(d.tenancies);
      setSetupNeeded(!!d.setup_needed);
    }
    setLoading(false);
  }, []);
  useEffect(() => { void Promise.resolve().then(() => load(month)); }, [month, load]);

  const isThisMonth = month === thisMonth();
  const today = phxToday();
  const rows = units.map(u => {
    const lease = leases.find(l => l.unit_id === u.id) ?? null;
    const mine = expenses.filter(e => e.unit_id === u.id);
    const rent = mine.find(e => e.category === 'rent') ?? null;
    const bills = mine.filter(e => e.category !== 'rent');
    const tIds = tenancies.filter(t => t.unit_id === u.id).map(t => t.id);
    const overageIn = overages.filter(o => o.tenancies?.unit_id === u.id).reduce((s, o) => s + Number(o.amount), 0);
    const overagePending = charges.filter(c => tIds.includes(c.tenancy_id) && c.status === 'pending').reduce((s, c) => s + Number(c.overage), 0);
    const dueDate = lease ? month.slice(0, 8) + String(lease.due_day).padStart(2, '0') : null;
    const late = !!lease && !rent && !!dueDate && dueDate < today;
    return { u, lease, rent, bills, overageIn, overagePending, dueDate, late, hasTenant: tIds.length > 0 };
  }).sort((a, b) => {
    const rank = (r: typeof a) => !r.lease ? 2 : r.rent ? 1 : 0;
    return rank(a) - rank(b);
  });

  const withLease = rows.filter(r => r.lease);
  const owed = withLease.reduce((s, r) => s + Number(r.lease!.monthly_total ?? r.lease!.base_rent ?? 0), 0);
  const rentPaid = rows.reduce((s, r) => s + Number(r.rent?.amount ?? 0), 0);
  const billsPaid = rows.reduce((s, r) => s + r.bills.reduce((t, e) => t + Number(e.amount), 0), 0);
  const paidCount = rows.filter(r => r.rent).length;
  const renewingSoon = withLease.filter(r => r.lease!.renewal_date && daysUntil(r.lease!.renewal_date) >= 0 && daysUntil(r.lease!.renewal_date) <= 60);
  const renewalPassed = withLease.filter(r => r.lease!.renewal_date && daysUntil(r.lease!.renewal_date) < 0);

  const remove = async (e: Expense, what: string) => {
    if (!window.confirm(`Remove ${what}?`)) return;
    await fetch('/api/staff/leases', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: e.id }) });
    load(month);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-xl font-bold uppercase tracking-wide text-iron-900">Our Leases</h1>
        <div className="flex items-center gap-1">
          <button aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} className="p-2 rounded-xl border border-iron-200 text-iron-800 hover:border-brand-300 hover:text-brand-600"><ChevronLeft size={16} /></button>
          <button onClick={() => setMonth(thisMonth())}
            className={`px-3 py-2 rounded-xl text-xs font-bold ${isThisMonth ? 'bg-brand-600 text-white' : 'border border-iron-200 text-iron-600 hover:border-brand-300'}`}>
            {isThisMonth ? 'This month' : 'Today'}
          </button>
          <button aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))} className="p-2 rounded-xl border border-iron-200 text-iron-800 hover:border-brand-300 hover:text-brand-600"><ChevronRight size={16} /></button>
        </div>
      </div>
      <p className="text-iron-800 text-sm -mt-2">What we pay the complexes · <b className="text-iron-900">{fmtMonth(month)}</b></p>

      {setupNeeded && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          One-time setup still needed: the lease tables aren&apos;t in the database yet. Jeff has the SQL to paste.
        </div>
      )}

      <div className="bg-iron-900 rounded-2xl px-5 py-4">
        <div className="flex items-end justify-between">
          <div>
            <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-brand-400">Paid out this month</p>
            <p className="text-white text-2xl font-extrabold mt-0.5">{money(rentPaid + billsPaid)}</p>
          </div>
          <p className="text-iron-300 text-xs text-right">
            rent {paidCount} of {withLease.length} paid<br />rent owed {money(owed)}
          </p>
        </div>
        <div className="flex items-center justify-between mt-2">
          <p className="text-iron-300 text-[11px]">Rent {money(rentPaid)} · Utilities &amp; other {money(billsPaid)}</p>
          <Link href="/staff/books" className="flex items-center gap-1 text-[11px] font-bold text-brand-400 hover:text-brand-300"><Scale size={12} /> Balance sheet</Link>
        </div>
      </div>

      {renewingSoon.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="flex items-center gap-1.5 text-sm font-bold text-amber-700"><CalendarClock size={14} /> Renewing within 60 days</p>
          <p className="text-amber-600 text-xs mt-1">
            {renewingSoon.map(r => `${unitLabel(r.u)} (${fmtShort(r.lease!.renewal_date!)})`).join(' · ')}
          </p>
        </div>
      )}

      {renewalPassed.length > 0 && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3">
          <p className="flex items-center gap-1.5 text-sm font-bold text-red-700"><CalendarClock size={14} /> Renewal date passed. Update it if we renewed.</p>
          <p className="text-red-600 text-xs mt-1">
            {renewalPassed.map(r => `${unitLabel(r.u)} (${fmtShort(r.lease!.renewal_date!)})`).join(' · ')}
          </p>
        </div>
      )}

      {loading && <div className="space-y-2">{[1, 2, 3].map(i => <div key={i} className="bg-white rounded-2xl border border-iron-100 h-28 animate-pulse" />)}</div>}

      <div className="grid gap-2 md:grid-cols-2 items-start">
        {!loading && rows.map(({ u, lease, rent, bills, overageIn, overagePending, dueDate, late, hasTenant }) => {
          const fees = lease?.monthly_total != null && lease?.base_rent != null ? Number(lease.monthly_total) - Number(lease.base_rent) : null;
          const renewIn = lease?.renewal_date ? daysUntil(lease.renewal_date) : null;
          return (
            <div key={u.id} className="bg-white rounded-2xl border border-iron-100 px-4 py-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-iron-900 text-sm truncate">{unitLabel(u)}</p>
                  {lease?.property_name && <p className="text-iron-800 text-xs truncate">{lease.property_name}</p>}
                </div>
                <button onClick={() => setEditFor(u)} aria-label={`Edit lease for ${unitLabel(u)}`}
                  className="shrink-0 flex items-center gap-1 rounded-lg border border-iron-200 px-2.5 py-1.5 text-xs font-medium text-iron-700 hover:border-brand-300">
                  <Pencil size={12} /> {lease ? 'Edit' : 'Add lease'}
                </button>
              </div>

              {lease && (
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 mt-3 text-xs">
                  <div><dt className="text-iron-800">Base rent</dt><dd className="font-semibold text-iron-900">{money(lease.base_rent)}</dd></div>
                  <div><dt className="text-iron-800">Total monthly</dt><dd className="font-semibold text-iron-900">{money(lease.monthly_total)}{fees != null && fees > 0 && <span className="font-normal text-iron-800"> (+{money(fees)} fees)</span>}</dd></div>
                  <div><dt className="text-iron-800">Our move-in</dt><dd className="font-semibold text-iron-900">{fmtDate(lease.move_in)}</dd></div>
                  <div><dt className="text-iron-800">Renewal</dt><dd className={`font-semibold ${renewIn != null && renewIn < 0 ? 'text-red-600' : renewIn != null && renewIn <= 60 ? 'text-amber-600' : 'text-iron-900'}`}>
                    {fmtDate(lease.renewal_date)}{renewIn != null && renewIn >= 0 && renewIn <= 60 && ` · ${renewIn}d`}{renewIn != null && renewIn < 0 && ' · passed'}
                  </dd></div>
                  {lease.notes && <div className="col-span-2"><dt className="text-iron-800">Notes</dt><dd className="text-iron-900 whitespace-pre-line">{lease.notes}</dd></div>}
                </dl>
              )}

              {/* Rent to the complex */}
              <div className="flex items-center gap-2 mt-3 pt-3 border-t border-iron-100">
                <span className="text-xs text-iron-800 w-16 shrink-0">Rent</span>
                {rent ? (
                  <>
                    <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-green-50 text-green-700">PAID {money(rent.amount)} · {fmtShort(rent.paid_on)}</span>
                    <button onClick={() => remove(rent, `the ${fmtMonth(month)} rent payment`)} aria-label="Undo rent paid" className="ml-auto flex items-center gap-1 text-xs text-iron-800 hover:text-brand-600"><Undo2 size={12} /> Undo</button>
                  </>
                ) : lease ? (
                  <>
                    <span className={`text-[10px] font-bold px-2 py-1 rounded-lg ${late ? 'bg-red-50 text-red-600' : 'bg-iron-100 text-iron-800'}`}>{late ? 'LATE' : 'DUE'} {dueDate && fmtShort(dueDate)}</span>
                    <button onClick={() => setDraft({ unit: u, category: 'rent', lease, hasTenant })}
                      className="ml-auto rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-700 transition-colors">Mark paid</button>
                  </>
                ) : <span className="text-xs text-iron-800">Add the lease first</span>}
              </div>

              {/* Utilities and other bills */}
              <div className="mt-2 space-y-1">
                {bills.map(e => (
                  <div key={e.id} className="flex items-center gap-2 text-xs">
                    <span className="text-iron-800 w-16 shrink-0">{e.category === 'utility' ? 'Utility' : 'Other'}</span>
                    <span className="text-iron-900 truncate">{e.label || (e.category === 'utility' ? 'Utility bill' : 'Expense')} · <b>{money(e.amount)}</b> · {fmtShort(e.paid_on)}</span>
                    <button onClick={() => remove(e, `${e.label || 'this bill'} (${money(e.amount)})`)} aria-label="Remove bill" className="ml-auto text-iron-800 hover:text-red-600"><X size={13} /></button>
                  </div>
                ))}
                {(overageIn > 0 || overagePending > 0) && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-iron-800 w-16 shrink-0">Overage</span>
                    {overageIn > 0 && <span className="text-green-700 font-semibold">{money(overageIn)} collected</span>}
                    {overagePending > 0 && <span className="text-purple-600 font-semibold">{money(overagePending)} still owed by tenant</span>}
                  </div>
                )}
                <div className="flex gap-2 pt-1">
                  <button onClick={() => setDraft({ unit: u, category: 'utility', lease, hasTenant })}
                    className="flex items-center gap-1 rounded-lg border border-iron-200 px-2.5 py-1.5 text-xs font-medium text-iron-700 hover:border-brand-300"><Zap size={12} /> Utility bill</button>
                  <button onClick={() => setDraft({ unit: u, category: 'other', lease, hasTenant })}
                    className="flex items-center gap-1 rounded-lg border border-iron-200 px-2.5 py-1.5 text-xs font-medium text-iron-700 hover:border-brand-300"><Plus size={12} /> Other expense</button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {editFor && (
        <EditLeaseModal unit={editFor} lease={leases.find(l => l.unit_id === editFor.id) ?? null}
          onClose={() => setEditFor(null)} onSaved={() => { setEditFor(null); load(month); }} />
      )}
      {draft && (
        <ExpenseModal draft={draft} month={month}
          onClose={() => setDraft(null)} onSaved={() => { setDraft(null); load(month); }} />
      )}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-iron-100">
          <p className="font-semibold text-iron-900 text-sm">{title}</p>
          <button onClick={onClose} aria-label="Close" className="text-iron-800 hover:text-iron-900"><X size={18} /></button>
        </div>
        <div className="px-5 py-4 space-y-3">{children}</div>
      </div>
    </div>
  );
}

const inputCls = 'w-full rounded-xl border border-iron-200 px-3 py-2.5 text-sm';
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="block text-xs font-medium text-iron-800 mb-1">{label}</span>{children}</label>;
}

async function postJson(method: string, body: unknown) {
  const res = await fetch('/api/staff/leases', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const d = await res.json().catch(() => ({}));
  return res.ok ? { ok: true as const, d } : { ok: false as const, error: (d.error as string) ?? 'Could not save.' };
}

function EditLeaseModal({ unit, lease, onClose, onSaved }: { unit: Unit; lease: Lease | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    property_name: lease?.property_name ?? '',
    base_rent: lease?.base_rent?.toString() ?? '',
    monthly_total: lease?.monthly_total?.toString() ?? '',
    move_in: lease?.move_in ?? '',
    renewal_date: lease?.renewal_date ?? '',
    due_day: String(lease?.due_day ?? 1),
    notes: lease?.notes ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF(p => ({ ...p, [k]: e.target.value }));

  const save = async () => {
    setSaving(true); setErr('');
    const r = await postJson('POST', { unit_id: unit.id, ...f });
    setSaving(false);
    if (r.ok) onSaved(); else setErr(r.error);
  };

  return (
    <Modal title={`Lease · ${unitLabel(unit)}`} onClose={onClose}>
      <Field label="Complex or management company (optional)"><input className={inputCls} value={f.property_name} onChange={set('property_name')} placeholder="e.g. Greystar" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Base rent"><input className={inputCls} inputMode="decimal" value={f.base_rent} onChange={set('base_rent')} placeholder="1450" /></Field>
        <Field label="Total monthly with fees"><input className={inputCls} inputMode="decimal" value={f.monthly_total} onChange={set('monthly_total')} placeholder="1612.40" /></Field>
        <Field label="Our move-in date"><input className={inputCls} type="date" value={f.move_in} onChange={set('move_in')} /></Field>
        <Field label="Renewal date"><input className={inputCls} type="date" value={f.renewal_date} onChange={set('renewal_date')} /></Field>
        <Field label="Rent due (day of month)"><input className={inputCls} inputMode="numeric" value={f.due_day} onChange={set('due_day')} /></Field>
      </div>
      <Field label="Notes (fee breakdown, portal, contact)"><textarea className={inputCls} rows={3} value={f.notes} onChange={set('notes')} /></Field>
      {err && <p className="text-red-600 text-xs">{err}</p>}
      <button onClick={save} disabled={saving} className="w-full rounded-xl bg-brand-600 py-3 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60">
        {saving ? 'Saving…' : 'Save'}
      </button>
    </Modal>
  );
}

function ExpenseModal({ draft, month, onClose, onSaved }: { draft: ExpenseDraft; month: string; onClose: () => void; onSaved: () => void }) {
  const { unit, category, lease, hasTenant } = draft;
  const [amount, setAmount] = useState(category === 'rent' ? String(lease?.monthly_total ?? lease?.base_rent ?? '') : '');
  const [label, setLabel] = useState('');
  const [credit, setCredit] = useState('');
  const [paidOn, setPaidOn] = useState(phxToday());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const overage = credit !== '' && amount !== '' ? Math.max(0, Number(amount) - Number(credit)) : null;

  const save = async () => {
    setSaving(true); setErr('');
    const r = await postJson('PUT', {
      unit_id: unit.id, month, category, amount, paid_on: paidOn, note,
      label: category === 'rent' ? 'Rent to complex' : label,
      tenant_credit: category === 'utility' && credit !== '' ? credit : undefined,
    });
    setSaving(false);
    if (r.ok) onSaved(); else setErr(r.error);
  };

  const title = category === 'rent' ? `Rent paid · ${fmtMonth(month)}` : category === 'utility' ? 'Utility bill paid' : 'Other expense';
  return (
    <Modal title={`${title} · ${unitLabel(unit)}`} onClose={onClose}>
      {category !== 'rent' && (
        <Field label={category === 'utility' ? 'Which bill' : 'What for'}>
          <input className={inputCls} value={label} onChange={e => setLabel(e.target.value)}
            placeholder={category === 'utility' ? 'SRP electric, water/trash, internet…' : 'Repair, cleaning, furniture…'} />
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount paid"><input className={inputCls} inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
        <Field label="Paid on"><input className={inputCls} type="date" value={paidOn} onChange={e => setPaidOn(e.target.value)} /></Field>
      </div>
      {category === 'utility' && hasTenant && (
        <Field label="Tenant's utility allowance (leave blank to skip)">
          <input className={inputCls} inputMode="decimal" value={credit} onChange={e => setCredit(e.target.value)} placeholder="e.g. 150" />
          {overage != null && (
            <span className="block text-xs mt-1 text-iron-800">
              {overage > 0 ? <>Opens a <b className="text-purple-600">{money(overage)}</b> overage on the tenant. It shows on the Rent page until collected.</> : 'Under the allowance, so no overage.'}
            </span>
          )}
        </Field>
      )}
      <Field label="Note (optional)"><input className={inputCls} value={note} onChange={e => setNote(e.target.value)} placeholder="Confirmation #, card used…" /></Field>
      {err && <p className="text-red-600 text-xs">{err}</p>}
      <button onClick={save} disabled={saving || amount === ''} className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 py-3 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60">
        <Check size={15} /> {saving ? 'Saving…' : 'Save'}
      </button>
    </Modal>
  );
}
