-- Scheduled weekly rate changes (Dec 2026).
-- Every rate change, past and upcoming: [{ "from": "YYYY-MM-DD" (a Monday), "rate": 440, "prev": 425, "at": "..." }]
-- tenancies.weekly_rate stays the rate in effect this week; the app moves it when a change's week arrives.
alter table public.tenancies
  add column if not exists rate_changes jsonb not null default '[]'::jsonb;
