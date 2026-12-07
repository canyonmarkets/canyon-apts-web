'use client';

// Balance Sheet: money in from tenants vs money out to the complexes, utilities and the rest.
// Income comes from Rent (tenant_payments); expenses from Our Leases (property_expenses).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { TrendingUp, TrendingDown, ArrowRight } from 'lucide-react';
import { thisMonth, shiftMonth, fmtMonth, fmtMonthShort, money, moneyRound, unitLabel, incomeMonth, type Unit } from '@/lib/books';

interface Income { type: string; amount: number; week_due: string | null; paid_at: string; unit_id: string | null; }
interface Expense { id: string; unit_id: string | null; month: string; category: 'rent' | 'utility' | 'other'; label: string | null; amount: number; }

// Validated pair on the dark staff surface (dataviz validator: CVD ΔE 22, contrast ≥ 3:1).
const C_IN = '#3A9FD6';
const C_OUT = '#E8742F';

const RANGES = [
  { key: 'month', label: 'This month' },
  { key: 'last', label: 'Last month' },
  { key: '3m', label: '3 months' },
  { key: 'ytd', label: 'Year to date' },
  { key: '12m', label: '12 months' },
] as const;
type RangeKey = typeof RANGES[number]['key'];

const INCOME_LINES: { key: string; label: string; types: string[] }[] = [
  { key: 'rent', label: 'Tenant rent', types: ['rent', 'prorate', 'buffer_day'] },
  { key: 'late', label: 'Late fees', types: ['late_fee'] },
  { key: 'overage', label: 'Utility overages collected', types: ['utility_overage'] },
  { key: 'other', label: 'Application fees & other', types: ['application_fee', 'other'] },
];
const EXPENSE_LINES: { key: Expense['category']; label: string }[] = [
  { key: 'rent', label: 'Rent to complexes' },
  { key: 'utility', label: 'Utility bills' },
  { key: 'other', label: 'Other expenses' },
];

export default function BooksPage() {
  const now = thisMonth();
  const first = shiftMonth(now, -11);
  const [range, setRange] = useState<RangeKey>('month');
  const [income, setIncome] = useState<Income[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    fetch(`/api/staff/balance?from=${first}&to=${now}`).then(r => r.ok ? r.json() : null).then(d => {
      if (d) { setIncome(d.income); setExpenses(d.expenses); setUnits(d.units); setSetupNeeded(!!d.setup_needed); }
      setLoading(false);
    });
  }, [first, now]);

  const months = Array.from({ length: 12 }, (_, i) => shiftMonth(first, i));
  const [rFrom, rTo] = range === 'month' ? [now, now]
    : range === 'last' ? [shiftMonth(now, -1), shiftMonth(now, -1)]
    : range === '3m' ? [shiftMonth(now, -2), now]
    : range === 'ytd' ? [now.slice(0, 4) + '-01-01', now]
    : [first, now];
  const inRange = (m: string) => m >= rFrom && m <= rTo;

  const inc = income.filter(p => p.type !== 'deposit').map(p => ({ ...p, month: incomeMonth(p) }));
  const deposits = income.filter(p => p.type === 'deposit' && inRange(incomeMonth(p))).reduce((s, p) => s + p.amount, 0);
  const incR = inc.filter(p => inRange(p.month));
  const expR = expenses.filter(e => inRange(e.month));
  const totalIn = incR.reduce((s, p) => s + p.amount, 0);
  const totalOut = expR.reduce((s, e) => s + e.amount, 0);
  const net = totalIn - totalOut;

  const byMonth = months.map(m => ({
    m,
    in: inc.filter(p => p.month === m).reduce((s, p) => s + p.amount, 0),
    out: expenses.filter(e => e.month === m).reduce((s, e) => s + e.amount, 0),
  }));
  const maxBar = Math.max(1, ...byMonth.map(b => Math.max(b.in, b.out)));

  const incomeLines = INCOME_LINES.map(l => ({ ...l, total: incR.filter(p => l.types.includes(p.type)).reduce((s, p) => s + p.amount, 0) }));
  const expenseLines = EXPENSE_LINES.map(l => ({ ...l, total: expR.filter(e => e.category === l.key).reduce((s, e) => s + e.amount, 0) }));

  const perUnit = [...units.map(u => u.id), null].map(id => {
    const i = incR.filter(p => p.unit_id === id).reduce((s, p) => s + p.amount, 0);
    const o = expR.filter(e => e.unit_id === id).reduce((s, e) => s + e.amount, 0);
    const u = units.find(x => x.id === id);
    return { id, label: u ? unitLabel(u) : 'No unit on record', in: i, out: o, net: i - o };
  }).filter(r => r.in || r.out).sort((a, b) => b.net - a.net);

  const rangeLabel = rFrom === rTo ? fmtMonth(rFrom) : `${fmtMonth(rFrom)} – ${fmtMonth(rTo)}`;
  const monthsMissingExpenses = byMonth.filter(b => inRange(b.m) && b.in > 0 && b.out === 0).length;

  // Chart geometry (SVG viewBox units)
  const W = 720, H = 220, PADL = 44, PADB = 24, PADT = 8;
  const plotW = W - PADL - 8, plotH = H - PADB - PADT;
  const slot = plotW / 12, barW = Math.min(16, slot / 2 - 3);
  const y = (v: number) => PADT + plotH - (v / maxBar) * plotH;
  const ticks = [0, 0.5, 1].map(f => f * maxBar);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold uppercase tracking-wide text-iron-900">Balance Sheet</h1>
        <p className="text-iron-800 text-sm">Money in from tenants vs. money out · <b className="text-iron-900">{rangeLabel}</b></p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {RANGES.map(r => (
          <button key={r.key} onClick={() => setRange(r.key)}
            className={`rounded-full px-3 py-1.5 text-xs font-bold border transition-colors ${range === r.key ? 'bg-brand-600 text-white border-brand-600' : 'border-iron-200 text-iron-700 hover:border-brand-300'}`}>
            {r.label}
          </button>
        ))}
      </div>

      {setupNeeded && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          Expenses aren&apos;t set up in the database yet, so this only shows income for now.
        </div>
      )}

      {/* Headline */}
      <div className="bg-iron-900 rounded-2xl px-5 py-4">
        <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-brand-400">Net {net >= 0 ? 'profit' : 'loss'}</p>
        <p className={`text-3xl font-extrabold mt-0.5 ${net >= 0 ? 'text-white' : 'text-red-400'}`}>{loading ? '…' : money(Math.round(net * 100) / 100)}</p>
        <div className="grid grid-cols-2 gap-3 mt-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: C_IN }} />
            <div><p className="text-iron-300 text-[11px]">Money in</p><p className="text-white font-bold">{money(Math.round(totalIn * 100) / 100)}</p></div>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: C_OUT }} />
            <div><p className="text-iron-300 text-[11px]">Money out</p><p className="text-white font-bold">{money(Math.round(totalOut * 100) / 100)}</p></div>
          </div>
        </div>
        {totalIn > 0 && <p className="text-iron-300 text-[11px] mt-2">Margin {Math.round((net / totalIn) * 100)}%</p>}
      </div>

      {monthsMissingExpenses > 0 && !setupNeeded && (
        <div className="rounded-2xl border border-iron-200 px-4 py-3 text-xs text-iron-800 flex items-center gap-2">
          <span className="flex-1">{monthsMissingExpenses === 1 ? 'One month' : `${monthsMissingExpenses} months`} in this range {monthsMissingExpenses === 1 ? 'has' : 'have'} income but no expenses entered yet, so profit reads high.</span>
          <Link href="/staff/leases" className="shrink-0 flex items-center gap-1 font-bold text-brand-600">Our Leases <ArrowRight size={12} /></Link>
        </div>
      )}

      {/* 12-month chart: selected range in full color, the rest dimmed */}
      <div className="bg-white rounded-2xl border border-iron-100 px-4 py-3.5">
        <div className="flex items-center justify-between">
          <p className="font-semibold text-iron-900 text-sm">Last 12 months</p>
          <div className="flex items-center gap-3 text-[11px] text-iron-800">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: C_IN }} /> In</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: C_OUT }} /> Out</span>
          </div>
        </div>
        <div className="relative mt-2">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Money in and out by month, last 12 months">
            {ticks.map(t => (
              <g key={t}>
                <line x1={PADL} x2={W - 8} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.08)" />
                <text x={PADL - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#A89D90">{t >= 1000 ? `$${Math.round(t / 1000)}k` : `$${Math.round(t)}`}</text>
              </g>
            ))}
            {byMonth.map((b, i) => {
              const cx = PADL + slot * i + slot / 2;
              const dim = inRange(b.m) ? 1 : 0.3;
              const bar = (v: number, x: number, c: string) => v > 0 && (
                <path d={`M${x},${y(0)} V${y(v) + 4} q0,-4 4,-4 h${barW - 8} q4,0 4,4 V${y(0)} Z`} fill={c} opacity={dim} />
              );
              return (
                <g key={b.m} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(hover === i ? null : i)} style={{ cursor: 'pointer' }}>
                  <rect x={PADL + slot * i} y={PADT} width={slot} height={plotH} fill={hover === i ? 'rgba(255,255,255,0.05)' : 'transparent'} />
                  {bar(b.in, cx - barW - 1, C_IN)}
                  {bar(b.out, cx + 1, C_OUT)}
                  <text x={cx} y={H - 6} textAnchor="middle" fontSize="11" fill={inRange(b.m) ? '#E9E1D6' : '#7D7268'}>{fmtMonthShort(b.m)}</text>
                </g>
              );
            })}
            <line x1={PADL} x2={W - 8} y1={y(0)} y2={y(0)} stroke="rgba(255,255,255,0.25)" />
          </svg>
          {hover != null && (() => {
            const b = byMonth[hover];
            const left = ((PADL + slot * hover + slot / 2) / W) * 100;
            return (
              <div className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-xl bg-iron-900 border border-iron-200 px-3 py-2 text-[11px] shadow-lg whitespace-nowrap"
                style={{ left: `${Math.min(85, Math.max(15, left))}%` }}>
                <p className="font-bold text-white">{fmtMonth(b.m)}</p>
                <p className="text-iron-300"><span style={{ color: C_IN }}>●</span> In {moneyRound(b.in)}</p>
                <p className="text-iron-300"><span style={{ color: C_OUT }}>●</span> Out {moneyRound(b.out)}</p>
                <p className="text-white font-semibold">Net {moneyRound(b.in - b.out)}</p>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Statement */}
      <div className="grid gap-3 md:grid-cols-2">
        <Statement title="Money in" color={C_IN} total={totalIn} lines={incomeLines.map(l => ({ label: l.label, total: l.total }))}
          footnote={deposits > 0 ? `Plus ${money(deposits)} in deposits taken, held and not counted as income.` : undefined} />
        <Statement title="Money out" color={C_OUT} total={totalOut} lines={expenseLines.map(l => ({ label: l.label, total: l.total }))} />
      </div>

      {/* Per apartment */}
      <div className="bg-white rounded-2xl border border-iron-100 overflow-hidden">
        <p className="px-4 pt-3.5 pb-2 font-semibold text-iron-900 text-sm">By apartment</p>
        {perUnit.length === 0 && <p className="px-4 pb-4 text-iron-800 text-sm">Nothing recorded for this range.</p>}
        {perUnit.length > 0 && (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-iron-800 border-b border-iron-100">
                <th className="text-left font-medium px-4 py-2">Apartment</th>
                <th className="text-right font-medium px-2 py-2">In</th>
                <th className="text-right font-medium px-2 py-2">Out</th>
                <th className="text-right font-medium px-4 py-2">Net</th>
              </tr>
            </thead>
            <tbody>
              {perUnit.map(r => (
                <tr key={r.id ?? 'none'} className="border-b border-iron-100 last:border-0">
                  <td className="px-4 py-2 text-iron-900">{r.label}</td>
                  <td className="px-2 py-2 text-right text-iron-900 tabular-nums">{moneyRound(r.in)}</td>
                  <td className="px-2 py-2 text-right text-iron-900 tabular-nums">{moneyRound(r.out)}</td>
                  <td className={`px-4 py-2 text-right font-bold tabular-nums ${r.net < 0 ? 'text-red-600' : 'text-iron-900'}`}>
                    {r.net < 0 ? <TrendingDown size={11} className="inline mr-1" /> : <TrendingUp size={11} className="inline mr-1 text-green-600" />}{moneyRound(r.net)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Statement({ title, color, total, lines, footnote }: { title: string; color: string; total: number; lines: { label: string; total: number }[]; footnote?: string }) {
  const max = Math.max(1, ...lines.map(l => l.total));
  return (
    <div className="bg-white rounded-2xl border border-iron-100 px-4 py-3.5">
      <div className="flex items-center justify-between">
        <p className="font-semibold text-iron-900 text-sm flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />{title}</p>
        <p className="font-bold text-iron-900 text-sm tabular-nums">{money(Math.round(total * 100) / 100)}</p>
      </div>
      <div className="mt-3 space-y-2.5">
        {lines.map(l => (
          <div key={l.label}>
            <div className="flex justify-between text-xs"><span className="text-iron-800">{l.label}</span><span className="text-iron-900 font-semibold tabular-nums">{moneyRound(l.total)}</span></div>
            <div className="h-1.5 rounded-full bg-iron-100 mt-1 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${(l.total / max) * 100}%`, background: color }} />
            </div>
          </div>
        ))}
      </div>
      {footnote && <p className="text-iron-800 text-[11px] mt-3">{footnote}</p>}
    </div>
  );
}
