// Server side: when a scheduled rate change's week arrives, move tenancies.weekly_rate
// to it. Runs on the staff reads (Rent board, Tenants list, tenant page), so there's
// no cron: the first time anyone opens one of those that week, the rate flips.

import type { SupabaseClient } from '@supabase/supabase-js';
import { rateForWeek, type RateChange } from './rate';
import { currentMonday } from './rent';

type Row = { id: string; weekly_rate: number | string; rate_changes?: RateChange[] | null };

export async function syncRates<T extends Row>(db: SupabaseClient, rows: T[]): Promise<T[]> {
  const week = currentMonday();
  const stale = rows.filter(r => (r.rate_changes?.length ?? 0) > 0 && rateForWeek(r, week) !== Number(r.weekly_rate));
  await Promise.all(stale.map(async r => {
    const rate = rateForWeek(r, week);
    const { error } = await db.from('tenancies').update({ weekly_rate: rate }).eq('id', r.id);
    if (!error) r.weekly_rate = rate;
  }));
  return rows;
}
