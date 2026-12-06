// Weekly rate history. A rate change is scheduled to start on a rent week (a Monday),
// usually about two weeks out. tenancies.rate_changes keeps every change, past and
// scheduled, so the Rent board can show the rate that was in effect for any week.
// tenancies.weekly_rate is always the rate in effect THIS week (lib/rate-sync.ts keeps it current).

import { currentMonday } from './rent';

export type RateChange = {
  from: string;   // Monday (YYYY-MM-DD) the new rate starts
  rate: number;   // the new weekly rate
  prev: number;   // the rate before it
  at?: string;    // when it was entered
};

type WithRates = { weekly_rate: number | string; rate_changes?: RateChange[] | null };

function sorted(t: WithRates): RateChange[] {
  return [...(t.rate_changes ?? [])].sort((a, b) => a.from.localeCompare(b.from));
}

/** The weekly rate in effect for the rent week starting `week` (a Monday). */
export function rateForWeek(t: WithRates, week: string): number {
  const changes = sorted(t);
  if (changes.length === 0) return Number(t.weekly_rate);
  let rate = Number(changes[0].prev);
  for (const c of changes) if (c.from <= week) rate = Number(c.rate);
  return rate;
}

/** The next scheduled change that hasn't started yet, if any. */
export function upcomingRateChange(t: WithRates): RateChange | null {
  const now = currentMonday();
  return sorted(t).find(c => c.from > now) ?? null;
}

/**
 * Add a change starting the week of `from`. Any change already scheduled on or
 * after that week is replaced. Returns the new list and the rate in effect now.
 */
export function scheduleRateChange(t: WithRates, from: string, rate: number): { rate_changes: RateChange[]; weekly_rate: number } {
  const kept = sorted(t).filter(c => c.from < from);
  const prev = rateForWeek(t, dayBefore(from)); // what they were paying the week before
  const rate_changes = [...kept, { from, rate, prev, at: new Date().toISOString() }];
  return { rate_changes, weekly_rate: rateForWeek({ weekly_rate: t.weekly_rate, rate_changes }, currentMonday()) };
}

/** Remove a scheduled change. Returns the new list and the rate in effect now. */
export function cancelRateChange(t: WithRates, from: string): { rate_changes: RateChange[]; weekly_rate: number } {
  const all = sorted(t);
  const gone = all.find(c => c.from === from);
  const rate_changes = all.filter(c => c.from !== from);
  // With nothing left, the base rate is whatever was in effect before the cancelled change.
  const weekly_rate = rate_changes.length === 0 && gone
    ? Number(gone.prev)
    : rateForWeek({ weekly_rate: t.weekly_rate, rate_changes }, currentMonday());
  return { rate_changes, weekly_rate };
}

function dayBefore(monday: string): string {
  const d = new Date(monday + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
