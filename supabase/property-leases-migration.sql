-- Our side of the money (Dec 2026): Canyon's lease with each complex, and every
-- dollar paid OUT for an apartment (complex rent, utility bills, anything else).
-- Money IN stays in tenant_payments (rent, late fees, utility overages...).
-- Staff-only data: RLS on, no policies, so only the service role (the app's API) can touch it.
-- Safe to run twice.

create table if not exists public.property_leases (
  id            uuid primary key default gen_random_uuid(),
  unit_id       uuid unique references public.units(id) on delete set null,
  property_name text not null default '',
  move_in       date,                   -- when OUR lease with the complex started
  renewal_date  date,
  base_rent     numeric(10,2),
  monthly_total numeric(10,2),          -- base rent + every fee the complex tacks on
  due_day       int not null default 1, -- day of the month it's due
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.property_expenses (
  id         uuid primary key default gen_random_uuid(),
  unit_id    uuid references public.units(id) on delete set null,
  month      date not null,             -- first of the month it covers
  category   text not null check (category in ('rent','utility','other')),
  label      text,                      -- "SRP electric", "Cox internet", "Pest fee"...
  amount     numeric(10,2) not null,
  paid_on    date not null default ((now() at time zone 'America/Phoenix')::date),
  note       text,
  created_at timestamptz not null default now()
);
create index if not exists property_expenses_month_idx on public.property_expenses (month);
create index if not exists property_expenses_unit_idx  on public.property_expenses (unit_id);

alter table public.property_leases   enable row level security;
alter table public.property_expenses enable row level security;

notify pgrst, 'reload schema';
