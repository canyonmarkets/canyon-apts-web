// Shared helpers for the money pages (Our Leases, Balance Sheet). Phoenix time, months keyed by their 1st.

export interface Unit { id: string; title: string; complex_name: string | null; unit_number: string | null; }

const PHX_OFFSET_MS = 7 * 3600 * 1000; // Phoenix = UTC-7 year-round

export const phxToday = () => new Date(Date.now() - PHX_OFFSET_MS).toISOString().slice(0, 10);
export const thisMonth = () => phxToday().slice(0, 7) + '-01';
export function shiftMonth(m: string, n: number) {
  const d = new Date(m.slice(0, 7) + '-01T12:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7) + '-01';
}
export const fmtMonth = (m: string) => new Date(m + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const fmtMonthShort = (m: string) => new Date(m + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });

/** $1,452.50 for cents, $1,381 for whole dollars. */
export function money(n: number | null | undefined) {
  if (n == null) return '—';
  const v = Math.round(Number(n) * 100) / 100;
  const opts = Number.isInteger(v) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', opts);
}
export const moneyRound = (n: number) => (n < 0 ? '-$' : '$') + Math.round(Math.abs(n)).toLocaleString('en-US');
export const unitLabel = (u: Unit) => `${u.complex_name || u.title}${u.unit_number ? ' #' + u.unit_number : ''}`;

/** The month a tenant payment counts toward: the rent week it was for, else the Phoenix day it came in. */
export function incomeMonth(p: { week_due: string | null; paid_at: string }) {
  if (p.week_due) return p.week_due.slice(0, 7) + '-01';
  return new Date(new Date(p.paid_at).getTime() - PHX_OFFSET_MS).toISOString().slice(0, 7) + '-01';
}
