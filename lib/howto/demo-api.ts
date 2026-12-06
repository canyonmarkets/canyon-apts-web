/* eslint-disable @typescript-eslint/no-explicit-any */
// In-browser fake backend for the animated How-To demos.
//
// In demo mode the staff back office runs inside an iframe with window.fetch
// patched so every /api/... call lands here instead of the server. State lives
// in module variables: a fresh iframe load starts from the same seed, and every
// write shows up on the next read (record $495 → the row flips DUE → PAID).
//
// Browser-safe on purpose: no node imports, no Supabase, only pure helpers.
// All people, complexes, phones (602-555-01xx) and emails (@example.com) are fictional.

import { currentMonday, shiftMonday, fmtWeek, mondayOf } from '@/lib/rent';
import { scheduleRateChange, cancelRateChange, rateForWeek, type RateChange } from '@/lib/rate';

export type DemoResponse = { status: number; json: unknown };

// ── Time helpers (Phoenix = UTC-7, no DST) ─────────────────────────────────────
const PHX_MS = 7 * 3600 * 1000;
const pad = (n: number) => String(n).padStart(2, '0');
const nowIso = () => new Date().toISOString();
const phxDate = (ms = Date.now()) => new Date(ms - PHX_MS).toISOString().slice(0, 10);
function addDays(d: string, n: number) {
  const x = new Date(d + 'T00:00:00Z');
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}
/** ISO instant for a Phoenix local date + time. */
function at(d: string, h: number, m = 0) {
  return new Date(`${d}T${pad(h)}:${pad(m)}:00-07:00`).toISOString();
}
/** Never let seeded "already happened" timestamps land in the future. */
function past(iso: string) {
  const cap = Date.now() - 60_000;
  return new Date(iso).getTime() > cap ? new Date(cap).toISOString() : iso;
}
/** First day of the month N months from the current Phoenix month, YYYY-MM-01. */
function monthStart(offset: number) {
  const [y, m] = phxDate().split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + offset, 1));
  return d.toISOString().slice(0, 10);
}
function daysThroughSunday(iso: string) {
  const d = new Date(iso + 'T12:00:00Z').getUTCDay();
  return d === 0 ? 1 : 8 - d;
}

// ── Row types ─────────────────────────────────────────────────────────────────
interface Photo { id: string; unit_id: string; storage_path: string; sort_order: number; }
interface Unit {
  id: string; title: string; area: string; city: string; bedrooms: number; bathrooms: number;
  weekly_price: number; amenities: string[]; special: string | null;
  status: 'available' | 'available_on' | 'taken'; available_date: string | null;
  sort_order: number; notes: string | null; complex_name: string | null; unit_number: string | null;
  utility_credit_monthly: number | null; entry_type: 'keypad' | 'key' | null; keypad_code: string | null;
  mgmt_notes: string | null; street_address: string | null; created_at: string; updated_at: string;
  unit_photos: Photo[];
}
interface Tenancy {
  id: string; unit_id: string | null; weekly_rate: number; status: 'active' | 'moved_out';
  move_in: string | null; move_out: string | null; notice_given_at: string | null;
  deposit_total: number; deposit_status: 'holding' | 'returned' | 'kept'; deposit_returned_amount: number | null;
  kids: number | null; pets: string | null; notes: string | null; created_at: string;
  rate_changes?: RateChange[];
}
interface Tenant { id: string; tenancy_id: string; is_primary: boolean; name: string; phone: string | null; email: string | null; lead_id: string | null; created_at: string; }
interface Payment { id: string; tenancy_id: string; type: string; amount: number; method: string | null; week_due: string | null; paid_at: string; late: boolean; note: string | null; recorded_by: string; }
interface UtilityCharge { id: string; tenancy_id: string; month: string; bill_amount: number; credit: number; overage: number; status: 'pending' | 'collected' | 'waived'; emailed_at: string | null; collected_payment_id: string | null; created_at: string; }
interface TEvent { id: string; tenancy_id: string; type: string; note: string | null; created_at: string; recorded_by: string; }
interface Message { id: string; type: string; channel: string; recipient: string | null; sent_at: string; lead_id: string | null; booking_id: string | null; meta: Record<string, unknown>; }
interface Doc { id: string; tenancy_id: string | null; tenant_name: string | null; name: string; storage_path: string; mime: string | null; created_at: string; uploaded_by: string; }
interface Lead {
  id: string; name: string; phone: string; email: string; party_size: number; desired_city: string | null;
  bedrooms: number | null; move_in_date: string | null; pets: string | null; lead_source: string;
  heard_about: string | null; screening_answers: Record<string, boolean>; created_at: string;
}
interface Booking {
  id: string; lead_id: string; slot_start: string; slot_end: string; status: string; pipeline_stage: string;
  opened_at: string | null; recap_sent: boolean; recap_sent_at: string | null; recap_unit_id: string | null;
  assigned_to: string | null; created_at: string;
}
interface Note { id: string; booking_id: string | null; lead_id: string | null; author: string; body: string; created_at: string; }
interface FollowUp { id: string; lead_id: string; due_at: string; note: string | null; done: boolean; created_at: string; }
interface WaitRow { id: string; lead_id: string; desired_city: string | null; bedrooms: number | null; reason: string; notified_at: string | null; created_at: string; }
interface Rule { id: string; day_of_week: number; start_time: string; end_time: string; slot_minutes: number; buffer_minutes: number; active: boolean; }
interface Block { id: string; start_at: string; end_at: string; reason: string | null; }
interface Template { id: string; key: string; name: string; subject: string; body: string; updated_at: string; }
interface Recurring { template_key: string; name: string; day: number; hour: number; }

interface State {
  units: Unit[]; tenancies: Tenancy[]; tenants: Tenant[]; payments: Payment[]; utility: UtilityCharge[];
  events: TEvent[]; messages: Message[]; documents: Doc[]; leads: Lead[]; bookings: Booking[];
  notes: Note[]; followUps: FollowUp[]; waitlist: WaitRow[]; rules: Rule[]; blocks: Block[];
  templates: Template[]; recurring: Recurring[]; muted: string[];
}

let seq = 1000;
const newId = (prefix: string) => `${prefix}-${++seq}`;
const SCREENED = { weekly: true, price: true, credit: true, faq: true };
const phone = (n: string) => `(602) 555-01${n}`;

// ── Seed ──────────────────────────────────────────────────────────────────────
function seed(): State {
  const today = phxDate();
  const W0 = currentMonday();
  const W = (k: number) => shiftMonday(W0, k);
  const created = at(addDays(today, -200), 9);

  const s: State = {
    units: [], tenancies: [], tenants: [], payments: [], utility: [], events: [], messages: [],
    documents: [], leads: [], bookings: [], notes: [], followUps: [], waitlist: [], rules: [],
    blocks: [], templates: [], recurring: [], muted: [],
  };

  // Units: 6 taken, 1 available now (Tempe 2BR), 1 available on a date (Gilbert 2BR)
  const unit = (u: Partial<Unit> & Pick<Unit, 'id' | 'title' | 'area' | 'city' | 'bedrooms' | 'bathrooms' | 'weekly_price' | 'status' | 'sort_order'>, photos: number[]): Unit => ({
    amenities: [], special: null, available_date: null, notes: null, complex_name: null, unit_number: null,
    utility_credit_monthly: u.bedrooms >= 2 ? 150 : 100, entry_type: null, keypad_code: null, mgmt_notes: null,
    street_address: null, created_at: created, updated_at: created,
    ...u,
    unit_photos: photos.map((n, i) => ({ id: `${u.id}-ph${i + 1}`, unit_id: u.id, storage_path: `demo/apt-${pad(n)}.webp`, sort_order: i })),
  });
  s.units = [
    unit({ id: 'u-101', title: 'Indian School & 19th Ave', area: 'West Phoenix', city: 'phoenix', bedrooms: 1, bathrooms: 1, weekly_price: 495, status: 'taken', sort_order: 1,
      complex_name: 'Palo Verde Commons', unit_number: '214', entry_type: 'keypad', keypad_code: '4821',
      street_address: '2150 W Indian School Rd #214, Phoenix, AZ 85015', amenities: ['Pool', 'Covered parking', 'WiFi included'], special: 'Second floor, faces the courtyard' }, [1, 2, 3]),
    unit({ id: 'u-102', title: 'Mill Ave & Broadway', area: 'South Tempe', city: 'tempe', bedrooms: 2, bathrooms: 2, weekly_price: 550, status: 'available', sort_order: 2,
      complex_name: 'Saguaro Flats', unit_number: '108', entry_type: 'keypad', keypad_code: '6034',
      street_address: '1820 S Mill Ave #108, Tempe, AZ 85281', amenities: ['Pool', 'Gym', 'In-unit W/D', 'King beds'], special: 'Ground floor, 10 minutes to Sky Harbor' }, [4, 5, 6, 7]),
    unit({ id: 'u-103', title: 'Dobson & Southern', area: 'West Mesa', city: 'mesa', bedrooms: 2, bathrooms: 1.5, weekly_price: 545, status: 'taken', sort_order: 3,
      complex_name: 'Ocotillo Court', unit_number: '3', entry_type: 'key',
      street_address: '1145 S Dobson Rd #3, Mesa, AZ 85202', amenities: ['Covered parking', 'Pet friendly'] }, [8, 9]),
    unit({ id: 'u-104', title: 'Gilbert Rd & Guadalupe', area: 'Central Gilbert', city: 'gilbert', bedrooms: 1, bathrooms: 1, weekly_price: 455, status: 'taken', sort_order: 4,
      complex_name: 'Mesquite Gardens', unit_number: '22', entry_type: 'keypad', keypad_code: '7390',
      street_address: '1360 N Gilbert Rd #22, Gilbert, AZ 85234', amenities: ['Pool', 'WiFi included'] }, [10, 11]),
    unit({ id: 'u-105', title: 'Chandler Blvd & Alma School', area: 'West Chandler', city: 'chandler', bedrooms: 2, bathrooms: 2, weekly_price: 575, status: 'taken', sort_order: 5,
      complex_name: 'Desert Willow Villas', unit_number: '1207', entry_type: 'keypad', keypad_code: '2206',
      street_address: '2400 W Chandler Blvd #1207, Chandler, AZ 85224', amenities: ['Pool', 'Gym', 'In-unit W/D', 'Covered parking'] }, [12, 13, 14]),
    unit({ id: 'u-106', title: 'Camelback & 7th St', area: 'Central Phoenix', city: 'phoenix', bedrooms: 1, bathrooms: 1, weekly_price: 465, status: 'taken', sort_order: 6,
      complex_name: 'Agave Terrace', unit_number: '310', entry_type: 'key',
      street_address: '650 E Camelback Rd #310, Phoenix, AZ 85012', amenities: ['Gym', 'WiFi included'] }, [15, 16]),
    unit({ id: 'u-107', title: 'Rural & University', area: 'North Tempe', city: 'tempe', bedrooms: 1, bathrooms: 1, weekly_price: 425, status: 'taken', sort_order: 7,
      complex_name: 'Cholla Point', unit_number: '5B', entry_type: 'keypad', keypad_code: '5512',
      street_address: '925 S Rural Rd #5B, Tempe, AZ 85281', amenities: ['Pool'] }, [17, 18]),
    unit({ id: 'u-108', title: 'Val Vista & Baseline', area: 'South Gilbert', city: 'gilbert', bedrooms: 2, bathrooms: 2, weekly_price: 525, status: 'available_on', sort_order: 8,
      available_date: addDays(today, 10), complex_name: 'Juniper Ridge', unit_number: '12', entry_type: 'keypad', keypad_code: '3148',
      street_address: '3310 S Val Vista Dr #12, Gilbert, AZ 85297', amenities: ['Pool', 'Covered parking', 'Pet friendly'], special: 'Being refreshed after turnover' }, [19, 20, 21]),
  ];

  // Ledger helpers
  const pay = (tid: string, type: string, amount: number, paidAt: string, o: { method?: string; week_due?: string | null; late?: boolean; note?: string | null } = {}) => {
    const p: Payment = { id: newId('p'), tenancy_id: tid, type, amount, method: o.method ?? 'zelle', week_due: o.week_due ?? null, paid_at: past(paidAt), late: o.late ?? false, note: o.note ?? null, recorded_by: 'staff' };
    s.payments.push(p);
    return p;
  };
  const rentRun = (tid: string, rate: number, from: number, to: number, method: string, late: number[] = []) => {
    for (let k = from; k <= to; k++) {
      const wk = W(k);
      if (late.includes(k)) {
        pay(tid, 'rent', rate, at(wk, 14, 20), { method, week_due: wk, late: true });
        pay(tid, 'late_fee', 50, at(wk, 14, 21), { method, week_due: wk, late: true });
      } else {
        pay(tid, 'rent', rate, at(addDays(wk, k % 2 ? -1 : 0), k % 2 ? 19 : 8, 10 + Math.abs((k * 7) % 40)), { method, week_due: wk });
      }
    }
  };
  const event = (tid: string, type: string, note: string | null, ts: string) =>
    s.events.push({ id: newId('ev'), tenancy_id: tid, type, note, created_at: past(ts), recorded_by: 'staff' });
  const message = (tid: string, type: string, recipient: string, subject: string, ts: string, automated = false) =>
    s.messages.push({ id: newId('m'), type, channel: 'email', recipient, sent_at: past(ts), lead_id: null, booking_id: null, meta: { tenancy_id: tid, subject, ...(automated ? { automated: true } : {}) } });
  const doc = (tid: string | null, tenantName: string | null, name: string, ts: string, mime = 'application/pdf') =>
    s.documents.push({ id: newId('d'), tenancy_id: tid, tenant_name: tenantName, name, storage_path: `${tid ?? 'general'}/${name}`, mime, created_at: past(ts), uploaded_by: 'staff' });
  const person = (tid: string, primary: boolean, name: string, ph: string | null, email: string | null, leadId: string | null = null) =>
    s.tenants.push({ id: newId('tn'), tenancy_id: tid, is_primary: primary, name, phone: ph, email, lead_id: leadId, created_at: created });

  /** Standard move-in: app fee + hold before, prorate + buffer on the day, deposit balance a week later,
   *  plus the agreement sent / signed trail and the signed PDF in Documents. */
  const moveInTrail = (tid: string, rate: number, moveIn: string, name: string, email: string, method: string, withId: boolean) => {
    const daily = Math.ceil(rate / 7);
    pay(tid, 'application_fee', 25, at(addDays(moveIn, -3), 11, 5), { method });
    pay(tid, 'deposit', 200, at(addDays(moveIn, -3), 11, 6), { method, note: 'Hold payment' });
    pay(tid, 'prorate', Math.ceil((rate / 7) * daysThroughSunday(moveIn)), at(moveIn, 15, 30), { method: 'cash', note: `${daysThroughSunday(moveIn)} days @ $${daily}/day` });
    pay(tid, 'buffer_day', daily, at(moveIn, 15, 31), { method: 'cash' });
    pay(tid, 'deposit', 300, at(addDays(moveIn, 7), 9, 45), { method, note: 'Deposit balance' });
    event(tid, 'note', `📄 Rental agreement sent to ${email}`, at(addDays(moveIn, -2), 16, 10));
    event(tid, 'note', `✍️ Agreement signed by ${name}`, at(addDays(moveIn, -2), 19, 42));
    doc(tid, name, `Rental Agreement - ${name} (signed).pdf`, at(addDays(moveIn, -2), 19, 43));
    if (withId) doc(tid, name, `Photo ID - ${name}.jpg`, at(addDays(moveIn, -2), 19, 40), 'image/jpeg');
    s.messages.push({ id: newId('m'), type: 'agreement_sent', channel: 'email', recipient: email, sent_at: past(at(addDays(moveIn, -2), 16, 10)), lead_id: null, booking_id: null, meta: { tenancy_id: tid, subject: 'Rental agreement signing link' } });
  };
  const reminders = (tid: string, email: string, rate: number, weeks: number[]) => {
    for (const k of weeks) message(tid, 'rent_reminder', email, `Rent reminder: $${rate} due Monday ${fmtWeek(W(k))}`, at(addDays(W(k), -1), 18, 0), true);
  };
  const tenancy = (t: Partial<Tenancy> & Pick<Tenancy, 'id' | 'unit_id' | 'weekly_rate' | 'move_in'>) => {
    s.tenancies.push({
      status: 'active', move_out: null, notice_given_at: null, deposit_total: 500, deposit_status: 'holding',
      deposit_returned_amount: null, kids: 0, pets: null, notes: null,
      created_at: at(addDays(t.move_in!, -3), 10, 0),
      ...t,
    });
  };

  // t-demo-due — Marcus Reed, $495, owes this week (rent demo records his payment)
  {
    const id = 't-demo-due', mi = addDays(W(-7), 2), email = 'marcus.reed@example.com';
    tenancy({ id, unit_id: 'u-101', weekly_rate: 495, move_in: mi, notes: 'Works nights at a distribution center. Prefers texts after 2 PM.' });
    person(id, true, 'Marcus Reed', phone('14'), email, 'l-marcus');
    moveInTrail(id, 495, mi, 'Marcus Reed', email, 'zelle', true);
    rentRun(id, 495, -6, -1, 'zelle', [-4]);
    message(id, 'late_fee', email, `Rent for the week of ${fmtWeek(W(-4))} is late`, at(W(-4), 11, 5));
    reminders(id, email, 495, [-3, -2, -1, 0]);
  }
  // t-demo-new — Alicia Moreno + Daniel Moreno, moving in this week. App fee + hold paid, no prorate/buffer, no docs.
  {
    const id = 't-demo-new', mi = W0;
    tenancy({ id, unit_id: 'u-103', weekly_rate: 545, move_in: mi, kids: 1, pets: null, created_at: at(addDays(W0, -4), 13, 0) });
    person(id, true, 'Alicia Moreno', phone('27'), 'alicia.moreno@example.com', 'l-alicia');
    person(id, false, 'Daniel Moreno', phone('28'), 'daniel.moreno@example.com');
    pay(id, 'application_fee', 25, at(addDays(W0, -4), 13, 20), { method: 'venmo' });
    pay(id, 'deposit', 200, at(addDays(W0, -4), 13, 21), { method: 'venmo', note: 'Hold payment' });
  }
  // t-104 — Tyrone Bishop, Gilbert 1BR, long-timer, paid
  {
    const id = 't-104', mi = addDays(W(-10), 1), email = 'tyrone.bishop@example.com';
    tenancy({ id, unit_id: 'u-104', weekly_rate: 455, move_in: mi });
    person(id, true, 'Tyrone Bishop', phone('31'), email);
    moveInTrail(id, 455, mi, 'Tyrone Bishop', email, 'cashapp', true);
    rentRun(id, 455, -9, 0, 'cashapp');
    const p = pay(id, 'utility_overage', 31.2, at(addDays(monthStart(-1), 9), 10, 0), { method: 'cashapp', week_due: null, note: `Utility overage for ${monthStart(-2)}` });
    s.utility.push({ id: 'uc-104a', tenancy_id: id, month: monthStart(-2), bill_amount: 131.2, credit: 100, overage: 31.2, status: 'collected', emailed_at: past(at(addDays(monthStart(-1), 4), 12, 0)), collected_payment_id: p.id, created_at: past(at(addDays(monthStart(-1), 4), 11, 50)) });
    s.utility.push({ id: 'uc-104b', tenancy_id: id, month: monthStart(-1), bill_amount: 88.5, credit: 100, overage: 0, status: 'waived', emailed_at: null, collected_payment_id: null, created_at: past(at(addDays(monthStart(0), 3), 10, 0)) });
    message(id, 'utility_overage', email, 'Utility bill for Mesquite Gardens #22', at(addDays(monthStart(-1), 4), 12, 0));
    reminders(id, email, 455, [-2, -1, 0]);
  }
  // t-105 — Priya + Sam Nair, Chandler 2BR, paid late this week, pending utility overage
  {
    const id = 't-105', mi = addDays(W(-5), 3), email = 'priya.nair@example.com';
    tenancy({ id, unit_id: 'u-105', weekly_rate: 575, move_in: mi, kids: 2, pets: 'One cat' });
    person(id, true, 'Priya Nair', phone('42'), email);
    person(id, false, 'Sam Nair', phone('43'), 'sam.nair@example.com');
    moveInTrail(id, 575, mi, 'Priya Nair', email, 'zelle', false);
    rentRun(id, 575, -4, 0, 'zelle', [0]);
    s.utility.push({ id: 'uc-105a', tenancy_id: id, month: monthStart(-1), bill_amount: 212.4, credit: 150, overage: 62.4, status: 'pending', emailed_at: null, collected_payment_id: null, created_at: past(at(addDays(monthStart(0), 3), 10, 15)) });
    reminders(id, email, 575, [-1, 0]);
  }
  // t-106 — Kevin Osei, Phoenix 1BR, partial this week, used his one-time extension
  {
    const id = 't-106', mi = addDays(W(-8), 2), email = 'kevin.osei@example.com';
    tenancy({ id, unit_id: 'u-106', weekly_rate: 465, move_in: mi, notes: 'Paid half Monday, rest promised Friday.' });
    person(id, true, 'Kevin Osei', phone('56'), email);
    moveInTrail(id, 465, mi, 'Kevin Osei', email, 'venmo', true);
    rentRun(id, 465, -7, -1, 'venmo');
    pay(id, 'rent', 250, at(W0, 9, 35), { method: 'venmo', week_due: W0, note: 'Partial, balance Friday' });
    event(id, 'extension_used', `Granted for the week of ${fmtWeek(W(-3))}`, at(W(-3), 12, 30));
    message(id, 'late_extension', email, `Your one-time extension for the week of ${fmtWeek(W(-3))}`, at(W(-3), 12, 28));
    reminders(id, email, 465, [-2, -1, 0]);
  }
  // t-107 — Brenda Castillo, Tempe 1BR, paid
  {
    const id = 't-107', mi = addDays(W(-5), 4), email = 'brenda.castillo@example.com';
    tenancy({ id, unit_id: 'u-107', weekly_rate: 425, move_in: mi });
    person(id, true, 'Brenda Castillo', phone('63'), email);
    moveInTrail(id, 425, mi, 'Brenda Castillo', email, 'zelle', true);
    rentRun(id, 425, -4, 0, 'zelle');
    reminders(id, email, 425, [-1, 0]);
  }
  // t-201 — Dana Whitfield, moved out with notice, deposit returned (was in u-102)
  {
    const id = 't-201', mi = addDays(W(-16), 2), email = 'dana.whitfield@example.com';
    tenancy({ id, unit_id: 'u-102', weekly_rate: 550, move_in: mi, status: 'moved_out', move_out: addDays(W(-3), 1),
      notice_given_at: past(at(addDays(W(-3), -3), 16, 0)), deposit_status: 'returned', deposit_returned_amount: 500 });
    person(id, true, 'Dana Whitfield', phone('71'), email);
    moveInTrail(id, 550, mi, 'Dana Whitfield', email, 'zelle', false);
    rentRun(id, 550, -15, -4, 'zelle', [-11]);
    doc(id, 'Dana Whitfield', 'Move-out inspection - Dana Whitfield.pdf', at(addDays(W(-3), 1), 13, 0));
  }
  // t-202 — Gary Lindqvist, left without notice, deposit kept (was in u-108)
  {
    const id = 't-202', mi = addDays(W(-9), 3), email = 'gary.lindqvist@example.com';
    tenancy({ id, unit_id: 'u-108', weekly_rate: 525, move_in: mi, status: 'moved_out', move_out: addDays(W(-1), 1),
      deposit_status: 'kept', notes: 'Left without notice. Unit needed a deep clean.' });
    person(id, true, 'Gary Lindqvist', phone('79'), email);
    moveInTrail(id, 525, mi, 'Gary Lindqvist', email, 'cash', false);
    rentRun(id, 525, -8, -2, 'cash', [-3]);
  }
  // ── Move-in / move-out demos (ids prefixed t-move / u-move) ──
  // t-move-1 — Jasmine Ortiz, new sign-up moving in later, unit not picked yet, nothing paid (app-fee-hold demo)
  {
    const id = 't-move-1';
    tenancy({ id, unit_id: null, weekly_rate: 525, move_in: addDays(today, 5), created_at: past(at(addDays(today, -1), 16, 0)) });
    person(id, true, 'Jasmine Ortiz', phone('84'), 'jasmine.ortiz@example.com');
  }
  // t-move-2 — Rachel Kim, Phoenix 1BR (u-move-1), gave notice 4 days ago, moving out (move-out demo)
  {
    s.units.push(unit({ id: 'u-move-1', title: 'Thomas Rd & 32nd St', area: 'East Phoenix', city: 'phoenix', bedrooms: 1, bathrooms: 1, weekly_price: 475, status: 'taken', sort_order: 9,
      complex_name: 'Ironwood Place', unit_number: '7', entry_type: 'keypad', keypad_code: '8157',
      street_address: '3215 E Thomas Rd #7, Phoenix, AZ 85018', amenities: ['Covered parking'] }, [15, 16]));
    const id = 't-move-2', mi = addDays(W(-6), 1), email = 'rachel.kim@example.com';
    tenancy({ id, unit_id: 'u-move-1', weekly_rate: 475, move_in: mi, notice_given_at: past(at(addDays(today, -4), 17, 30)) });
    person(id, true, 'Rachel Kim', phone('86'), email);
    moveInTrail(id, 475, mi, 'Rachel Kim', email, 'zelle', true);
    rentRun(id, 475, -5, 0, 'zelle');
  }
  doc(null, null, 'Pest control schedule - Palo Verde Commons.pdf', at(addDays(today, -20), 10, 0));

  // ── Leads + bookings ────────────────────────────────────────────────────────
  const lead = (id: string, name: string, ph: string, city: string, beds: number, o: Partial<Lead> = {}): Lead => {
    const l: Lead = {
      id, name, phone: phone(ph), email: name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com',
      party_size: beds >= 2 ? 3 : 1, desired_city: city, bedrooms: beds, move_in_date: addDays(today, 7),
      pets: 'No pets', lead_source: 'facebook', heard_about: 'Facebook Marketplace', screening_answers: { ...SCREENED },
      created_at: past(at(addDays(today, -2), 12)), ...o,
    };
    s.leads.push(l);
    return l;
  };
  const booking = (id: string, l: Lead, start: string, o: Partial<Booking> = {}) => {
    s.bookings.push({
      id, lead_id: l.id, slot_start: start, slot_end: new Date(new Date(start).getTime() + 30 * 60000).toISOString(),
      status: 'scheduled', pipeline_stage: 'new', opened_at: null, recap_sent: false, recap_sent_at: null,
      recap_unit_id: null, assigned_to: null, created_at: l.created_at, ...o,
    });
  };

  // Today's three calls, placed later today (Phoenix)
  const nowMin = Math.floor(((Date.now() - PHX_MS) % 86_400_000) / 60_000);
  let first = Math.max(Math.ceil((nowMin + 45) / 30) * 30, 9 * 60 + 30);
  if (first + 180 > 22 * 60 + 30) first = 22 * 60 + 30 - 180;
  const todaySlot = (offsetMin: number) => at(today, Math.floor((first + offsetMin) / 60), (first + offsetMin) % 60);

  const jordan = lead('l-301', 'Jordan Price', '02', 'tempe', 2, {
    party_size: 3, move_in_date: addDays(today, 9), pets: 'One small dog', heard_about: 'Facebook Marketplace',
    created_at: past(at(addDays(today, -1), 20, 14)),
  });
  booking('b-demo-1', jordan, todaySlot(0));
  booking('b-302', lead('l-302', 'Keisha Morgan', '05', 'phoenix', 1, { lead_source: 'craigslist', heard_about: 'Craigslist', created_at: past(at(addDays(today, -2), 9, 40)) }), todaySlot(90));
  booking('b-303', lead('l-303', 'Luis Herrera', '08', 'mesa', 2, { party_size: 2, lead_source: 'organic', heard_about: 'Google search', created_at: past(at(addDays(today, -1), 7, 55)) }), todaySlot(180));
  // Upcoming
  booking('b-304', lead('l-304', 'Hannah Brooks', '11', 'chandler', 1, { heard_about: 'Facebook Marketplace', created_at: past(at(today, 6, 30)) }), at(addDays(today, 1), 10, 0));
  booking('b-305', lead('l-305', 'Andre Whitaker', '17', 'gilbert', 1, { lead_source: 'craigslist', heard_about: 'Craigslist', created_at: past(at(addDays(today, -1), 15, 10)) }), at(addDays(today, 2), 13, 30));
  booking('b-306', lead('l-306', 'Megan Sullivan', '20', 'phoenix', 2, { party_size: 4, lead_source: 'other', heard_about: 'A friend', created_at: past(at(today, 8, 5)) }), at(addDays(today, 3), 16, 0));
  // Past calls
  const darnell = lead('l-307', 'Darnell Hayes', '23', 'phoenix', 1, { created_at: past(at(addDays(today, -3), 18, 0)) });
  booking('b-307', darnell, at(addDays(today, -1), 11, 0), { status: 'completed', pipeline_stage: 'called', opened_at: at(addDays(today, -1), 10, 58) });
  const rosa = lead('l-308', 'Rosa Delgado', '35', 'tempe', 2, { party_size: 3, lead_source: 'organic', heard_about: 'Google search', created_at: past(at(addDays(today, -4), 14, 0)) });
  booking('b-308', rosa, at(addDays(today, -2), 14, 30), { status: 'completed', pipeline_stage: 'photos_sent', opened_at: at(addDays(today, -2), 14, 28), recap_sent: true, recap_sent_at: at(addDays(today, -2), 15, 5), recap_unit_id: 'u-102' });
  const travis = lead('l-309', 'Travis Cole', '38', 'tempe', 1, { lead_source: 'craigslist', heard_about: 'Craigslist', created_at: past(at(addDays(today, -5), 11, 0)) });
  booking('b-309', travis, at(addDays(today, -3), 10, 30), { status: 'completed', pipeline_stage: 'following_up', opened_at: at(addDays(today, -3), 10, 29), recap_sent: true, recap_sent_at: at(addDays(today, -3), 11, 0), recap_unit_id: 'u-102' });
  const nicole = lead('l-310', 'Nicole Pham', '46', 'gilbert', 2, { party_size: 2, created_at: past(at(addDays(today, -7), 19, 30)) });
  booking('b-310', nicole, at(addDays(today, -5), 15, 0), { status: 'completed', pipeline_stage: 'following_up', opened_at: at(addDays(today, -5), 14, 59), recap_sent: true, recap_sent_at: at(addDays(today, -5), 15, 40), recap_unit_id: 'u-108' });
  booking('b-311', lead('l-311', 'Brian Foster', '49', 'mesa', 1, { created_at: past(at(addDays(today, -6), 8, 0)) }), at(addDays(today, -4), 9, 30), { status: 'no_show' });
  booking('b-312', lead('l-312', 'Stephanie Ward', '52', 'chandler', 2, { lead_source: 'other', heard_about: 'Drove by the complex', created_at: past(at(addDays(today, -8), 13, 0)) }), at(addDays(today, -6), 12, 0), { status: 'completed', pipeline_stage: 'lost' });
  // Leads that became tenants
  const marcusL = lead('l-marcus', 'Marcus Reed', '14', 'phoenix', 1, { email: 'marcus.reed@example.com', created_at: past(at(addDays(W(-7), -6), 21, 0)) });
  booking('b-313', marcusL, at(addDays(W(-7), -5), 11, 0), { status: 'completed', pipeline_stage: 'leased', recap_sent: true, recap_sent_at: at(addDays(W(-7), -5), 11, 40), recap_unit_id: 'u-101' });
  const aliciaL = lead('l-alicia', 'Alicia Moreno', '27', 'mesa', 2, { email: 'alicia.moreno@example.com', party_size: 3, created_at: past(at(addDays(W0, -8), 17, 0)) });
  booking('b-314', aliciaL, at(addDays(W0, -6), 13, 0), { status: 'completed', pipeline_stage: 'leased', recap_sent: true, recap_sent_at: at(addDays(W0, -6), 13, 45), recap_unit_id: 'u-103' });

  s.notes.push(
    { id: newId('n'), booking_id: 'b-demo-1', lead_id: 'l-301', author: 'staff', body: 'Texted to confirm. Asked if the dog is OK, told them we have pet-friendly units.', created_at: past(at(today, 8, 15)) },
    { id: newId('n'), booking_id: 'b-308', lead_id: 'l-308', author: 'staff', body: 'Nurse on a 13-week contract at the hospital. Loved the Saguaro Flats photos.', created_at: past(at(addDays(today, -2), 15, 0)) },
    { id: newId('n'), booking_id: 'b-309', lead_id: 'l-309', author: 'staff', body: 'Gets paid Friday. Wants to tour Saturday morning.', created_at: past(at(addDays(today, -3), 10, 52)) },
    { id: newId('n'), booking_id: 'b-310', lead_id: 'l-310', author: 'staff', body: 'Waiting on Juniper Ridge to open up. Good fit, call when it is ready.', created_at: past(at(addDays(today, -5), 15, 20)) },
  );
  s.followUps.push(
    { id: newId('f'), lead_id: 'l-309', due_at: past(new Date(Date.now() - 2 * 3600_000).toISOString()), note: 'Call back about the Tempe 2BR before the weekend', done: false, created_at: past(at(addDays(today, -3), 11, 0)) },
    { id: newId('f'), lead_id: 'l-310', due_at: past(new Date(Date.now() - 26 * 3600_000).toISOString()), note: 'Check in on move-in date for Juniper Ridge', done: false, created_at: past(at(addDays(today, -5), 15, 30)) },
    { id: newId('f'), lead_id: 'l-308', due_at: at(addDays(today, 2), 10, 0), note: 'Follow up with Rosa Delgado', done: false, created_at: past(at(addDays(today, -2), 15, 10)) },
  );
  for (const b of s.bookings.filter(b => b.recap_sent)) {
    const l = s.leads.find(x => x.id === b.lead_id)!;
    s.messages.push({ id: newId('m'), type: 'recap', channel: 'email', recipient: l.email, sent_at: b.recap_sent_at!, lead_id: l.id, booking_id: b.id, meta: { unit_id: b.recap_unit_id, email_sent: true } });
  }

  // ── Waitlist: two match the open Tempe 2BR (u-102) for the blast demo ───────
  const wl = (id: string, l: Lead, reason: string, daysAgo: number, notified: string | null = null) =>
    s.waitlist.push({ id, lead_id: l.id, desired_city: l.desired_city, bedrooms: l.bedrooms, reason, notified_at: notified, created_at: past(at(addDays(today, -daysAgo), 12)) });
  wl('w-401', lead('l-401', 'Tasha Greene', '85', 'tempe', 2, { created_at: past(at(addDays(today, -9), 12)) }), 'city_unavailable', 9);
  wl('w-402', lead('l-402', 'Omar Haddad', '88', 'tempe', 2, { lead_source: 'craigslist', heard_about: 'Craigslist', created_at: past(at(addDays(today, -6), 12)) }), 'beds_unavailable', 6);
  wl('w-403', lead('l-403', 'Lauren Pierce', '91', 'phoenix', 1, { move_in_date: addDays(today, 45), lead_source: 'organic', heard_about: 'Google search', created_at: past(at(addDays(today, -4), 12)) }), 'date_too_far', 4);
  wl('w-404', lead('l-404', 'Carlos Medina', '94', 'chandler', 2, { party_size: 4, created_at: past(at(addDays(today, -15), 12)) }), 'city_unavailable', 15, past(at(addDays(today, -3), 10)));

  // ── Schedule ────────────────────────────────────────────────────────────────
  for (let d = 0; d < 7; d++) {
    s.rules.push({
      id: `r-${d}`, day_of_week: d,
      start_time: d === 6 ? '10:00' : '09:00', end_time: d === 6 ? '14:00' : '17:00',
      slot_minutes: 30, buffer_minutes: 0, active: d !== 0,
    });
  }
  s.blocks.push({ id: 'blk-1', start_at: at(addDays(today, 9), 12, 0), end_at: at(addDays(today, 9), 17, 0), reason: 'Unit turnover walkthrough in Gilbert' });

  // ── Email templates (placeholders match EmailModal / tenant-blast) ─────────
  const tpl = (key: string, name: string, subject: string, body: string) =>
    s.templates.push({ id: `tpl-${key}`, key, name, subject, body, updated_at: created });
  const SIGN = '\n\nThanks,\nCanyon Apartments Management';
  tpl('checkout_instructions', 'Checkout instructions', 'Checkout instructions for {{unit}}',
    "Hi {{name}},\n\nRent for the week of {{week}} wasn't received by the deadline, so your stay ends tomorrow at 10 AM.\n\nBefore you go:\n1. Take all personal items and food with you.\n2. Bag the trash and leave it by the door.\n3. Lock up and leave the key on the kitchen counter.\n\nWant to stay? Send {{total}} before 10 AM tomorrow and text us so we know." + SIGN);
  tpl('late_extension', 'Late extension confirmation', 'Your one-time extension for the week of {{week}}',
    "Hi {{name}},\n\nYou're all set. We've granted your one-time extension for the week of {{week}}. Please have the full {{amount}} in by Friday at 5 PM.\n\nThis extension can only be used once during your stay." + SIGN);
  tpl('late_fee', 'Late payment notice', 'Rent for the week of {{week}} is late',
    "Hi {{name}},\n\nWe haven't received rent for {{unit}} yet. It was due Monday at 10 AM, so the $50 late fee now applies. Your total this week is {{total}}.\n\nPlease send it by 5 PM today through Zelle or Venmo. If something came up, call or text us and we'll work it out." + SIGN);
  tpl('rent_reminder', 'Rent reminder', 'Rent reminder: {{amount}} due Monday',
    'Hi {{name}},\n\nQuick reminder that rent of {{amount}} for {{unit}} is due tomorrow by 10 AM. Zelle and Venmo both work.' + SIGN);
  tpl('utility_overage', 'Utility overage notice', 'Utility bill for {{unit}}',
    "Hi {{name}},\n\nThe utility bill for {{unit}} came in at {{bill}}. Your monthly credit covers {{credit}}, which leaves {{overage}} owed.\n\nPlease add it to your next weekly payment. If you'd like a copy of the bill, just reply and we'll send it." + SIGN);
  tpl('welcome', 'Welcome and house rules', 'Welcome to {{unit}}',
    "Hi {{name}},\n\nWelcome in! A few things to know:\n\nRent is {{amount}} a week, due Mondays by 10 AM.\nYour utility credit is {{credit}} a month. Anything over that gets billed when the statement comes.\nFor repairs, text us a photo any time.\n\nNo smoking inside, and nothing hung on the walls." + SIGN);
  s.templates.sort((a, b) => a.name.localeCompare(b.name));
  s.recurring = [{ template_key: 'rent_reminder', name: 'Rent reminder', day: 0, hour: 18 }];

  return s;
}

let S: State | null = null;
const st = () => (S ??= seed());

// ── Join helpers (mirror the Supabase selects the routes use) ─────────────────
function unitBrief(u: Unit | undefined) {
  if (!u) return null;
  return {
    id: u.id, title: u.title, complex_name: u.complex_name, unit_number: u.unit_number, city: u.city,
    bedrooms: u.bedrooms, entry_type: u.entry_type, keypad_code: u.keypad_code,
    utility_credit_monthly: u.utility_credit_monthly, street_address: u.street_address,
  };
}
const tenantsOf = (tid: string) => st().tenants.filter(p => p.tenancy_id === tid).sort((a, b) => Number(b.is_primary) - Number(a.is_primary));
const unitOf = (t: Tenancy) => st().units.find(u => u.id === t.unit_id);
const tenancyJoined = (t: Tenancy) => ({ ...t, tenants: tenantsOf(t.id), units: unitBrief(unitOf(t)) });
const leadOf = (id: string) => st().leads.find(l => l.id === id);
const bookingJoined = (b: Booking) => ({ ...b, leads: leadOf(b.lead_id) ?? null });
const sortUnitPhotos = (u: Unit) => ({ ...u, unit_photos: [...u.unit_photos].sort((a, b) => a.sort_order - b.sort_order) });
const ms = (iso: string) => new Date(iso).getTime();

// ── Response helpers ──────────────────────────────────────────────────────────
const ok = (json: unknown = { ok: true }): DemoResponse => ({ status: 200, json });
const bad = (status: number, error: string): DemoResponse => ({ status, json: { error } });
const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const isForm = (b: unknown): b is FormData => typeof FormData !== 'undefined' && b instanceof FormData;
function asObj(body: unknown): Record<string, any> {
  if (body == null || isForm(body)) return {};
  if (typeof body === 'string') { try { return JSON.parse(body) ?? {}; } catch { return {}; } }
  return typeof body === 'object' ? (body as Record<string, any>) : {};
}
const PAY_TYPES = ['rent', 'late_fee', 'deposit', 'application_fee', 'prorate', 'buffer_day', 'utility_overage', 'other'];
const PAY_METHODS = ['zelle', 'venmo', 'cash', 'cashapp', 'other'];

// ── Router ────────────────────────────────────────────────────────────────────
export function demoApi(method: string, path: string, query: URLSearchParams, body: unknown): DemoResponse {
  try {
    return route(method.toUpperCase(), path, query ?? new URLSearchParams(), body);
  } catch (e) {
    return { status: 500, json: { error: `Demo backend error: ${(e as Error)?.message ?? String(e)}` } };
  }
}

function route(M: string, path: string, q: URLSearchParams, rawBody: unknown): DemoResponse {
  const s = st();
  const seg = path.split('?')[0].replace(/\/+$/, '').split('/').filter(Boolean).map(x => decodeURIComponent(x));
  if (seg[0] !== 'api') return ok();
  const p = seg.slice(1);
  const b = asObj(rawBody);
  const key = p.join('/');

  // ─ push alerts ─
  if (key === 'push/subscribe') {
    if (M === 'GET') return ok({ subscribed: true, muted_topics: [...s.muted] });
    if (M === 'PATCH') {
      if (!Array.isArray(b.muted_topics)) return bad(400, 'muted_topics must be an array');
      s.muted = b.muted_topics.filter((t: unknown) => typeof t === 'string');
    }
    return ok();
  }

  // ─ recap (Send Photo Recap) ─
  if (key === 'recap' && M === 'POST') {
    const bk = s.bookings.find(x => x.id === b.booking_id);
    const u = s.units.find(x => x.id === b.unit_id);
    if (!b.booking_id || !b.unit_id) return bad(400, 'booking_id and unit_id required');
    if (!bk || !u) return bad(404, 'Booking or unit not found');
    const l = leadOf(bk.lead_id);
    const t = nowIso();
    Object.assign(bk, { recap_sent: true, recap_sent_at: t, recap_unit_id: u.id, pipeline_stage: 'photos_sent' });
    s.messages.push({ id: newId('m'), type: 'recap', channel: 'email', recipient: l?.email ?? null, sent_at: t, lead_id: bk.lead_id, booking_id: bk.id, meta: { unit_id: u.id, email_sent: true } });
    return ok({ ok: true });
  }

  // ─ waitlist blast ─
  if (key === 'waitlist/blast' && M === 'POST') {
    const u = s.units.find(x => x.id === b.unit_id);
    if (!b.unit_id) return bad(400, 'unit_id required');
    if (!u) return bad(404, 'Unit not found');
    const seen = new Set<string>();
    const matches = s.waitlist.filter(w => {
      if (w.notified_at) return false;
      const l = leadOf(w.lead_id);
      // Same rules as app/api/waitlist/blast: city from the row (lead as fallback) must match;
      // "city_unavailable" needs nothing more, everyone else also needs bedrooms to match (or none set).
      const city = w.desired_city ?? l?.desired_city ?? null;
      const beds = w.bedrooms ?? l?.bedrooms ?? null;
      const hit = city === u.city
        && (w.reason === 'city_unavailable' || beds == null || Number(beds) === Number(u.bedrooms));
      if (!hit || seen.has(w.lead_id)) return false;
      seen.add(w.lead_id);
      return true;
    });
    const t = nowIso();
    let sent = 0;
    for (const w of matches) {
      const l = leadOf(w.lead_id);
      if (!l?.email) continue;
      w.notified_at = t;
      s.messages.push({ id: newId('m'), type: 'waitlist_blast', channel: 'email', recipient: l.email, sent_at: t, lead_id: l.id, booking_id: null, meta: { unit_id: u.id, city: u.city, bedrooms: u.bedrooms } });
      sent++;
    }
    return ok({ sent, total: matches.length });
  }

  if (p[0] !== 'staff') return ok();
  const r = p.slice(1); // after /api/staff/
  const [a, id, sub] = r;

  switch (a) {
    case 'pin':
      if (M === 'GET') return ok({ pinSet: true, lockedUntil: null });
      return ok();

    case 'today': {
      const today = phxDate();
      const dayStart = ms(`${today}T00:00:00-07:00`), dayEnd = ms(`${today}T23:59:59-07:00`);
      const bookings = s.bookings
        .filter(x => x.status !== 'canceled' && ms(x.slot_start) >= dayStart && ms(x.slot_start) <= dayEnd)
        .sort((x, y) => x.slot_start.localeCompare(y.slot_start)).map(bookingJoined);
      const followUps = s.followUps
        .filter(f => !f.done && ms(f.due_at) <= Date.now())
        .sort((x, y) => x.due_at.localeCompare(y.due_at))
        .map(f => { const l = leadOf(f.lead_id); return { ...f, leads: l ? { name: l.name, phone: l.phone, email: l.email } : null }; });
      const hotLeads = s.bookings
        .filter(x => ['following_up', 'toured_applied'].includes(x.pipeline_stage) && x.status !== 'canceled')
        .sort((x, y) => y.slot_start.localeCompare(x.slot_start)).slice(0, 10).map(bookingJoined);
      return ok({ bookings, followUps, waitlistCount: s.waitlist.filter(w => !w.notified_at).length, hotLeads });
    }

    case 'search': {
      const term = (q.get('q') ?? '').trim();
      if (term.length < 2) return ok({ results: [] });
      const lc = term.toLowerCase();
      const digits = term.replace(/\D/g, '');
      const match = (name: string, ph: string | null, email: string | null) =>
        name.toLowerCase().includes(lc) || (email ?? '').toLowerCase().includes(lc) || (ph ?? '').includes(term)
        || (digits.length >= 3 && (ph ?? '').replace(/\D/g, '').includes(digits));
      const results = s.leads.filter(l => match(l.name, l.phone, l.email))
        .sort((x, y) => y.created_at.localeCompare(x.created_at)).slice(0, 10)
        .map(l => ({
          id: l.id, name: l.name, phone: l.phone, email: l.email, desired_city: l.desired_city, bedrooms: l.bedrooms,
          bookings: s.bookings.filter(x => x.lead_id === l.id).map(x => ({ id: x.id, slot_start: x.slot_start, status: x.status, pipeline_stage: x.pipeline_stage })),
          waitlist: s.waitlist.filter(w => w.lead_id === l.id).map(w => ({ id: w.id, reason: w.reason, notified_at: w.notified_at })),
        }));
      const tenants = s.tenants.filter(t => match(t.name, t.phone, t.email)).slice(0, 10).map(t => {
        const ty = s.tenancies.find(x => x.id === t.tenancy_id);
        const u = ty ? unitOf(ty) : undefined;
        return {
          id: t.id, name: t.name, phone: t.phone, email: t.email, tenancy_id: t.tenancy_id,
          tenancies: ty ? { id: ty.id, status: ty.status, weekly_rate: ty.weekly_rate, units: u ? { complex_name: u.complex_name, unit_number: u.unit_number, title: u.title } : null } : null,
        };
      });
      return ok({ results, tenants });
    }

    case 'bookings': {
      if (!id) {
        const filter = q.get('filter') ?? 'upcoming';
        const dayStart = ms(`${phxDate()}T00:00:00-07:00`), dayEnd = ms(`${phxDate()}T23:59:59-07:00`);
        let list = s.bookings.filter(x => x.status !== 'canceled');
        if (filter === 'today') list = list.filter(x => ms(x.slot_start) >= dayStart && ms(x.slot_start) <= dayEnd);
        else if (filter === 'upcoming') list = list.filter(x => ms(x.slot_start) >= dayStart);
        list = [...list].sort((x, y) => filter === 'all' ? y.slot_start.localeCompare(x.slot_start) : x.slot_start.localeCompare(y.slot_start));
        return ok({ bookings: list.map(bookingJoined) });
      }
      const bk = s.bookings.find(x => x.id === id);
      if (!bk) return bad(404, 'Not found');
      if (M === 'PATCH') {
        for (const k of ['pipeline_stage', 'status', 'opened_at', 'assigned_to'] as const) if (k in b) (bk as any)[k] = b[k];
        return ok({ booking: { ...bk } });
      }
      return ok({
        booking: bookingJoined(bk),
        notes: s.notes.filter(n => n.booking_id === id).sort((x, y) => y.created_at.localeCompare(x.created_at)),
      });
    }

    case 'notes': {
      if (M !== 'POST') return ok();
      if (!str(b.body).trim()) return bad(400, 'Note cannot be empty');
      const n: Note = { id: newId('n'), booking_id: b.booking_id ?? null, lead_id: b.lead_id ?? null, author: 'staff', body: str(b.body).trim(), created_at: nowIso() };
      s.notes.push(n);
      return ok({ note: n });
    }

    case 'follow-ups': {
      if (M === 'POST') {
        if (!b.lead_id || !b.due_at) return bad(400, 'lead_id and due_at required');
        const f: FollowUp = { id: newId('f'), lead_id: b.lead_id, due_at: b.due_at, note: b.note ?? null, done: false, created_at: nowIso() };
        s.followUps.push(f);
        return ok({ followUp: f });
      }
      if (M === 'PATCH') {
        const f = s.followUps.find(x => x.id === b.id);
        if (!f) return bad(404, 'Not found');
        f.done = !!b.done;
        return ok({ followUp: f });
      }
      return ok();
    }

    case 'waitlist': {
      if (M === 'GET') {
        const waitlist = [...s.waitlist].sort((x, y) => y.created_at.localeCompare(x.created_at)).map(w => {
          const l = leadOf(w.lead_id);
          return { ...w, leads: l ? { name: l.name, phone: l.phone, email: l.email, desired_city: l.desired_city, bedrooms: l.bedrooms } : null };
        });
        return ok({ waitlist });
      }
      if (M === 'POST') {
        if (!['city_unavailable', 'beds_unavailable', 'date_too_far'].includes(b.reason)) return bad(400, 'Valid reason required');
        let leadId: string | undefined = b.lead_id || undefined;
        if (!leadId) {
          if (!str(b.name).trim() || !str(b.phone).trim() || !str(b.email).trim()) return bad(400, 'Name, phone, and email are required');
          const l: Lead = {
            id: newId('l'), name: str(b.name).trim(), phone: str(b.phone).trim(), email: str(b.email).trim(), party_size: 1,
            desired_city: b.desired_city ?? null, bedrooms: b.bedrooms ? Number(b.bedrooms) : null, move_in_date: null, pets: null,
            lead_source: 'other', heard_about: 'added by staff', screening_answers: {}, created_at: nowIso(),
          };
          s.leads.push(l);
          leadId = l.id;
        }
        const entry: WaitRow = { id: newId('w'), lead_id: leadId, desired_city: b.desired_city ?? null, bedrooms: b.bedrooms ? Number(b.bedrooms) : null, reason: b.reason, notified_at: null, created_at: nowIso() };
        s.waitlist.push(entry);
        return ok({ entry });
      }
      if (M === 'DELETE') {
        if (!b.id) return bad(400, 'id required');
        s.waitlist = s.waitlist.filter(w => w.id !== b.id);
        return ok();
      }
      if (M === 'PATCH') {
        const w = s.waitlist.find(x => x.id === b.id);
        if (!w) return bad(404, 'Not found');
        w.notified_at = nowIso();
        return ok({ entry: w });
      }
      return ok();
    }

    case 'inventory': {
      if (!id) {
        if (M === 'POST') {
          const u: Unit = {
            id: newId('u'), title: str(b.title).trim(), area: str(b.area).trim(), city: b.city ?? 'phoenix',
            bedrooms: Number(b.bedrooms) || 1, bathrooms: Number(b.bathrooms) || 1, weekly_price: Number(b.weekly_price) || 495,
            amenities: Array.isArray(b.amenities) ? b.amenities : [], special: str(b.special).trim() || null,
            status: b.status ?? 'available', available_date: b.available_date || null, sort_order: Number(b.sort_order) || s.units.length + 1,
            notes: str(b.notes).trim() || null, complex_name: b.complex_name || null, unit_number: b.unit_number || null,
            utility_credit_monthly: b.utility_credit_monthly ?? null, entry_type: b.entry_type || null, keypad_code: b.keypad_code || null,
            mgmt_notes: null, street_address: b.street_address || null, created_at: nowIso(), updated_at: nowIso(), unit_photos: [],
          };
          s.units.push(u);
          return ok({ unit: u });
        }
        return ok({ units: [...s.units].sort((x, y) => x.sort_order - y.sort_order).map(sortUnitPhotos) });
      }
      const u = s.units.find(x => x.id === id);
      if (sub === 'photos') {
        if (!u) return bad(404, 'Not found');
        if (M === 'POST') {
          const f = isForm(rawBody) ? rawBody.get('file') : null;
          if (!f) return bad(400, 'No file');
          const fname = typeof f === 'string' ? 'photo.jpg' : (f as File).name || 'photo.jpg';
          // Reuse a bundled sample image so the new tile renders (see demoPhotoPath note in the report)
          const n = ((u.unit_photos.length + s.units.indexOf(u) * 3) % 24) + 1;
          const photo: Photo = { id: newId('ph'), unit_id: u.id, storage_path: `demo/apt-${pad(n)}.webp`, sort_order: Math.max(-1, ...u.unit_photos.map(x => x.sort_order)) + 1 };
          void fname;
          u.unit_photos.push(photo);
          return ok({ photo });
        }
        if (M === 'DELETE') {
          const photoId = q.get('photoId');
          if (!photoId) return bad(400, 'photoId required');
          u.unit_photos = u.unit_photos.filter(x => x.id !== photoId);
          return ok();
        }
        return ok();
      }
      if (M === 'DELETE') { s.units = s.units.filter(x => x.id !== id); return ok(); }
      if (!u) return bad(404, 'Not found');
      if (M === 'PATCH') {
        const allowed = ['title', 'area', 'city', 'bedrooms', 'bathrooms', 'weekly_price', 'amenities', 'special', 'status', 'available_date', 'sort_order', 'notes',
          'complex_name', 'unit_number', 'utility_credit_monthly', 'entry_type', 'keypad_code', 'mgmt_notes', 'street_address'];
        for (const k of allowed) if (k in b) (u as any)[k] = b[k] === '' ? null : b[k];
        u.updated_at = nowIso();
        const { unit_photos: _ph, ...rest } = u;
        void _ph;
        return ok({ unit: rest });
      }
      return ok({ unit: sortUnitPhotos(u) });
    }

    case 'availability': {
      if (id === 'blocks') {
        if (M === 'POST') {
          if (!b.start_at || !b.end_at) return bad(400, 'start_at and end_at required');
          const block: Block = { id: newId('blk'), start_at: b.start_at, end_at: b.end_at, reason: b.reason ?? null };
          s.blocks.push(block);
          return ok({ block });
        }
        if (M === 'DELETE') {
          const bid = q.get('id') ?? b.id;
          if (!bid) return bad(400, 'id required');
          s.blocks = s.blocks.filter(x => x.id !== bid);
          return ok();
        }
        return ok({ blocks: s.blocks });
      }
      if (M === 'PATCH' || M === 'PUT' || M === 'POST') {
        if (!Array.isArray(b.rules)) return bad(400, 'rules array required');
        for (const nr of b.rules) {
          const rule = s.rules.find(x => x.id === nr.id);
          if (rule) Object.assign(rule, { start_time: nr.start_time, end_time: nr.end_time, slot_minutes: nr.slot_minutes, buffer_minutes: nr.buffer_minutes, active: nr.active });
        }
        return ok({ rules: s.rules });
      }
      return ok({
        rules: [...s.rules].sort((x, y) => x.day_of_week - y.day_of_week),
        blocks: s.blocks.filter(x => ms(x.end_at) >= Date.now()).sort((x, y) => ms(x.start_at) - ms(y.start_at)),
      });
    }

    case 'stats': {
      const days = Number(q.get('days') ?? '30');
      const since = days > 0 ? Date.now() - days * 86_400_000 : 0;
      const leads = s.leads.filter(l => ms(l.created_at) >= since);
      const bookings = s.bookings.filter(x => ms(x.created_at) >= since);
      const count = <T,>(arr: T[], f: (x: T) => string) => arr.reduce<Record<string, number>>((acc, x) => { const k = f(x); acc[k] = (acc[k] ?? 0) + 1; return acc; }, {});
      const sources = count(leads, l => l.heard_about || 'unknown');
      const weekMap = count(bookings, x => {
        const d = new Date(x.slot_start);
        const mon = new Date(d);
        mon.setDate(d.getDate() - ((d.getDay() + 6) % 7));
        return mon.toLocaleDateString('en-CA');
      });
      const done = bookings.filter(x => x.status === 'completed' || x.status === 'no_show');
      const noShows = done.filter(x => x.status === 'no_show').length;
      const top = (m: Record<string, number>) => Object.entries(m).sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
      return ok({
        leads: leads.length,
        bookings: bookings.length,
        noShowRate: done.length ? Math.round((noShows / done.length) * 100) : 0,
        conversionRate: bookings.length ? Math.round((bookings.filter(x => x.recap_sent).length / bookings.length) * 100) : 0,
        topCity: top(count(leads, l => l.desired_city || 'unknown')),
        topBeds: top(count(leads, l => String(l.bedrooms ?? 'unknown'))),
        leadSources: Object.entries(sources).sort((x, y) => y[1] - x[1]).map(([label, c]) => ({ label, count: c })),
        bookingsPerWeek: Object.entries(weekMap).sort((x, y) => x[0].localeCompare(y[0])).slice(-8).map(([week, c]) => ({ week, count: c })),
        stageCounts: count(bookings, x => x.pipeline_stage || 'new'),
      });
    }

    case 'recent-leads': {
      const since = Date.now() - 90 * 86_400_000;
      const leads = s.leads
        .filter(l => ms(l.created_at) >= since && s.bookings.some(x => x.lead_id === l.id))
        .sort((x, y) => y.created_at.localeCompare(x.created_at)).slice(0, 60)
        .map(l => ({ id: l.id, name: l.name, phone: l.phone, email: l.email, pets: l.pets, desired_city: l.desired_city, bedrooms: l.bedrooms, created_at: l.created_at }));
      return ok({ leads });
    }

    case 'tenants': {
      if (!id) {
        if (M === 'POST') {
          if (!str(b.primary?.name).trim()) return bad(400, 'Primary tenant name is required');
          const t: Tenancy = {
            id: newId('t'), unit_id: b.unit_id ?? null, weekly_rate: b.weekly_rate ? Number(b.weekly_rate) : 0,
            status: 'active', move_in: b.move_in || null, move_out: null, notice_given_at: null,
            deposit_total: b.deposit_total != null && b.deposit_total !== '' ? Number(b.deposit_total) : 500,
            deposit_status: 'holding', deposit_returned_amount: null,
            kids: b.kids != null && b.kids !== '' ? Number(b.kids) : null, pets: str(b.pets).trim() || null,
            notes: str(b.notes).trim() || null, created_at: nowIso(),
          };
          s.tenancies.push(t);
          const pr = b.primary;
          s.tenants.push({ id: newId('tn'), tenancy_id: t.id, is_primary: true, name: str(pr.name).trim(), phone: str(pr.phone).trim() || null, email: str(pr.email).trim() || null, lead_id: pr.lead_id ?? null, created_at: nowIso() });
          for (const o of Array.isArray(b.occupants) ? b.occupants : []) {
            if (!str(o?.name).trim()) continue;
            s.tenants.push({ id: newId('tn'), tenancy_id: t.id, is_primary: false, name: str(o.name).trim(), phone: str(o.phone).trim() || null, email: str(o.email).trim() || null, lead_id: null, created_at: nowIso() });
          }
          const u = s.units.find(x => x.id === t.unit_id);
          if (u) u.status = 'taken';
          return ok({ tenancy_id: t.id, recorded_by: 'staff' });
        }
        return ok({ tenancies: [...s.tenancies].sort((x, y) => y.created_at.localeCompare(x.created_at)).map(tenancyJoined) });
      }
      const t = s.tenancies.find(x => x.id === id);
      if (!t) return bad(404, 'Not found');
      if (sub === 'rate') {
        if (M === 'POST') {
          const amount = Number(b.rate);
          if (!(amount > 0)) return bad(400, 'Enter the new weekly rate.');
          if (!/^\d{4}-\d{2}-\d{2}$/.test(str(b.from))) return bad(400, 'Pick the date it starts.');
          const week = mondayOf(new Date(str(b.from) + 'T12:00:00Z'));
          const next = scheduleRateChange(t, week, amount);
          Object.assign(t, next);
          s.events.push({ id: newId('ev'), tenancy_id: t.id, type: 'note', note: `💲 Weekly rate $${next.rate_changes[next.rate_changes.length - 1].prev} → $${amount}, starting the week of ${fmtWeek(week)}`, created_at: nowIso(), recorded_by: 'staff' });
          return ok({ ok: true, from: week, ...next });
        }
        if (M === 'DELETE') {
          Object.assign(t, cancelRateChange(t, q.get('from') ?? ''));
          return ok({ ok: true });
        }
      }
      if (M === 'PATCH') {
        const allowed = ['unit_id', 'weekly_rate', 'status', 'move_in', 'move_out', 'notice_given_at', 'deposit_total', 'deposit_status', 'deposit_returned_amount', 'kids', 'pets', 'notes'];
        for (const k of allowed) if (k in b) (t as any)[k] = b[k];
        if (b.status === 'moved_out' && t.unit_id) {
          const u = s.units.find(x => x.id === t.unit_id);
          if (u) { u.status = 'available'; u.available_date = null; }
        }
        return ok({ tenancy: { ...t } });
      }
      if (M === 'POST') {
        if (!str(b.name).trim()) return bad(400, 'Name required');
        const tenant: Tenant = { id: newId('tn'), tenancy_id: id, is_primary: false, name: str(b.name).trim(), phone: str(b.phone).trim() || null, email: str(b.email).trim() || null, lead_id: null, created_at: nowIso() };
        s.tenants.push(tenant);
        return ok({ tenant });
      }
      if (M === 'DELETE') {
        if (!b.tenant_id) return bad(400, 'tenant_id required');
        s.tenants = s.tenants.filter(x => !(x.id === b.tenant_id && x.tenancy_id === id && !x.is_primary));
        return ok();
      }
      return ok({
        tenancy: tenancyJoined(t),
        payments: s.payments.filter(x => x.tenancy_id === id).sort((x, y) => y.paid_at.localeCompare(x.paid_at)),
        utility_charges: s.utility.filter(x => x.tenancy_id === id).sort((x, y) => y.month.localeCompare(x.month)),
        events: s.events.filter(x => x.tenancy_id === id).sort((x, y) => y.created_at.localeCompare(x.created_at)),
        messages: s.messages.filter(m => m.meta?.tenancy_id === id).sort((x, y) => y.sent_at.localeCompare(x.sent_at))
          .map(m => ({ id: m.id, type: m.type, recipient: m.recipient, sent_at: m.sent_at, meta: m.meta })),
        documents: s.documents.filter(x => x.tenancy_id === id).sort((x, y) => y.created_at.localeCompare(x.created_at)),
      });
    }

    case 'rent': {
      const week = q.get('week');
      if (!week || !/^\d{4}-\d{2}-\d{2}$/.test(week)) return bad(400, 'week=YYYY-MM-DD required');
      return ok({
        tenancies: s.tenancies.filter(t => t.status === 'active').map(t => {
          const u = unitOf(t);
          return {
            id: t.id, weekly_rate: rateForWeek(t, currentMonday()), rate_changes: t.rate_changes ?? [], status: t.status, move_in: t.move_in, move_out: t.move_out,
            tenants: tenantsOf(t.id).map(x => ({ id: x.id, is_primary: x.is_primary, name: x.name, phone: x.phone, email: x.email })),
            units: u ? { id: u.id, title: u.title, complex_name: u.complex_name, unit_number: u.unit_number } : null,
          };
        }),
        payments: s.payments.filter(x => x.week_due === week),
        pending_overages: s.utility.filter(x => x.status === 'pending').map(x => ({ id: x.id, tenancy_id: x.tenancy_id, month: x.month, overage: x.overage, status: x.status })),
      });
    }

    case 'payments': {
      if (M === 'POST') {
        if (!b.tenancy_id || !Array.isArray(b.items) || b.items.length === 0) return bad(400, 'tenancy_id and at least one item required');
        const rows: Payment[] = [];
        for (const it of b.items) {
          if (!PAY_TYPES.includes(it?.type)) return bad(400, `Bad type: ${it?.type}`);
          const amount = Number(it.amount);
          if (!Number.isFinite(amount) || amount <= 0) return bad(400, 'Each item needs a positive amount');
          rows.push({
            id: newId('p'), tenancy_id: b.tenancy_id, type: it.type, amount,
            method: PAY_METHODS.includes(it.method) ? it.method : null, week_due: it.week_due || null,
            late: it.late === true, note: str(it.note).trim() || null, paid_at: nowIso(), recorded_by: 'staff',
          });
        }
        s.payments.push(...rows);
        return ok({ payments: rows });
      }
      if (M === 'DELETE') {
        if (!b.id) return bad(400, 'id required');
        s.payments = s.payments.filter(x => x.id !== b.id);
        return ok();
      }
      return ok();
    }

    case 'utility': {
      if (M === 'POST') {
        if (!b.tenancy_id || !b.month) return bad(400, 'tenancy_id and month required');
        const bill = Number(b.bill_amount), cred = Number(b.credit);
        if (!Number.isFinite(bill) || bill < 0 || !Number.isFinite(cred) || cred < 0) return bad(400, 'Valid bill and credit amounts required');
        const overage = Math.max(0, Math.round((bill - cred) * 100) / 100);
        const charge: UtilityCharge = {
          id: newId('uc'), tenancy_id: b.tenancy_id, month: str(b.month).length === 7 ? b.month + '-01' : b.month,
          bill_amount: bill, credit: cred, overage, status: overage > 0 ? 'pending' : 'waived',
          emailed_at: null, collected_payment_id: null, created_at: nowIso(),
        };
        s.utility.push(charge);
        return ok({ charge });
      }
      if (M === 'PATCH') {
        if (!b.id || !b.action) return bad(400, 'id and action required');
        const c = s.utility.find(x => x.id === b.id);
        if (!c) return bad(404, 'Not found');
        if (b.action === 'collect') {
          const payment: Payment = {
            id: newId('p'), tenancy_id: c.tenancy_id, type: 'utility_overage', amount: c.overage, method: b.method ?? null,
            week_due: b.week_due || null, late: false, note: `Utility overage for ${c.month}`, paid_at: nowIso(), recorded_by: 'staff',
          };
          s.payments.push(payment);
          c.status = 'collected';
          c.collected_payment_id = payment.id;
          return ok({ ok: true, payment });
        }
        if (b.action === 'waive') { c.status = 'waived'; return ok(); }
        if (b.action === 'mark_emailed') { c.emailed_at = nowIso(); return ok(); }
        return bad(400, 'Unknown action');
      }
      if (M === 'DELETE') {
        if (!b.id) return bad(400, 'id required');
        s.utility = s.utility.filter(x => x.id !== b.id);
        return ok();
      }
      return ok();
    }

    case 'tenant-events': {
      if (M !== 'POST') return ok();
      if (!b.tenancy_id || !str(b.type).trim()) return bad(400, 'tenancy_id and type required');
      const ev: TEvent = { id: newId('ev'), tenancy_id: b.tenancy_id, type: str(b.type).trim(), note: str(b.note).trim() || null, created_at: nowIso(), recorded_by: 'staff' };
      s.events.push(ev);
      return ok({ event: ev });
    }

    case 'templates': {
      if (M === 'PATCH') {
        if (!b.key || !str(b.subject).trim() || !str(b.body).trim()) return bad(400, 'key, subject, and body required');
        const t = s.templates.find(x => x.key === b.key);
        if (!t) return bad(404, 'Not found');
        Object.assign(t, { subject: str(b.subject).trim(), body: str(b.body).trim(), updated_at: nowIso() });
        if (str(b.name).trim()) t.name = str(b.name).trim();
        return ok({ template: { ...t } });
      }
      if (M === 'POST') {
        if (!str(b.name).trim() || !str(b.subject).trim() || !str(b.body).trim()) return bad(400, 'name, subject, and body required');
        const base = str(b.name).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 40) || 'custom';
        const t: Template = { id: newId('tpl'), key: base + '_' + Date.now().toString(36), name: str(b.name).trim(), subject: str(b.subject).trim(), body: str(b.body).trim(), updated_at: nowIso() };
        s.templates.push(t);
        s.templates.sort((x, y) => x.name.localeCompare(y.name));
        return ok({ template: t });
      }
      return ok({ templates: s.templates.map(t => ({ ...t })) });
    }

    case 'send-tenant-email': {
      if (M !== 'POST') return ok();
      if (!str(b.to).trim() || !str(b.subject).trim() || !str(b.body).trim()) return bad(400, 'to, subject, and body required');
      s.messages.push({
        id: newId('m'), type: b.template_key || 'tenant_custom', channel: 'email', recipient: str(b.to).trim(), sent_at: nowIso(),
        lead_id: null, booking_id: null, meta: { tenancy_id: b.tenancy_id ?? null, subject: str(b.subject).trim() },
      });
      return ok({ ok: true });
    }

    case 'tenant-blast': {
      if (M === 'GET') return ok({ recurring: s.recurring.map(x => ({ ...x })) });
      if (M === 'PUT') {
        if (!Array.isArray(b.recurring)) return bad(400, 'recurring array required');
        s.recurring = b.recurring;
        return ok();
      }
      if (M === 'POST') {
        if (!str(b.subject).trim() || !str(b.body).trim()) return bad(400, 'subject and body required');
        const active = s.tenancies.filter(t => t.status === 'active');
        let sent = 0, skipped = 0;
        for (const t of active) {
          const people = tenantsOf(t.id);
          const pr = people.find(x => x.is_primary) ?? people[0];
          if (!pr?.email) { skipped++; continue; }
          const u = unitOf(t);
          const vars: Record<string, string> = {
            name: pr.name.split(' ')[0], amount: '$' + Number(t.weekly_rate).toLocaleString(),
            total: '$' + (Number(t.weekly_rate) + 50).toLocaleString(),
            unit: u ? `${u.complex_name || u.title}${u.unit_number ? ' #' + u.unit_number : ''}` : '',
            week: fmtWeek(currentMonday()),
          };
          const subj = str(b.subject).trim().replace(/\{\{(\w+)\}\}/g, (_m, k: string) => vars[k] ?? `{{${k}}}`);
          s.messages.push({ id: newId('m'), type: b.template_key || 'tenant_blast', channel: 'email', recipient: pr.email, sent_at: nowIso(), lead_id: null, booking_id: null, meta: { tenancy_id: t.id, subject: subj, blast: true } });
          sent++;
        }
        return ok({ sent, skipped, total: active.length });
      }
      if (M === 'DELETE') { s.recurring = []; return ok(); }
      return ok();
    }

    case 'documents': {
      if (M === 'GET') {
        const term = (q.get('q') ?? '').trim().toLowerCase();
        let docs = [...s.documents].sort((x, y) => y.created_at.localeCompare(x.created_at));
        if (term.length >= 2) docs = docs.filter(d => (d.tenant_name ?? '').toLowerCase().includes(term) || d.name.toLowerCase().includes(term));
        return ok({ documents: docs.slice(0, 200) });
      }
      if (M === 'POST') {
        const f = isForm(rawBody) ? rawBody.get('file') : null;
        if (!f) return bad(400, 'file required');
        const fileName = typeof f === 'string' ? 'document.pdf' : (f as File).name || 'document.pdf';
        const tenancyId = isForm(rawBody) ? str(rawBody.get('tenancy_id')) || null : null;
        let tenantName = isForm(rawBody) ? str(rawBody.get('tenant_name')) || null : null;
        if (!tenantName && tenancyId) tenantName = tenantsOf(tenancyId).find(x => x.is_primary)?.name ?? null;
        const d: Doc = {
          id: newId('d'), tenancy_id: tenancyId, tenant_name: tenantName, name: fileName,
          storage_path: `${tenancyId ?? 'general'}/${Date.now()}_${fileName}`,
          mime: typeof f === 'string' ? null : (f as File).type || null, created_at: nowIso(), uploaded_by: 'staff',
        };
        s.documents.push(d);
        return ok({ document: d });
      }
      if (M === 'PATCH') {
        if (b.action !== 'sign' || !b.id) return bad(400, 'id and action=sign required');
        if (!s.documents.some(d => d.id === b.id)) return bad(404, 'Not found');
        return ok({ url: '/staff/howto/sample-document' });
      }
      if (M === 'DELETE') {
        if (!b.id) return bad(400, 'id required');
        s.documents = s.documents.filter(d => d.id !== b.id);
        return ok();
      }
      return ok();
    }

    case 'agreements': {
      if (id === 'preview') {
        // The wizard does res.blob() → window.open(). A JSON body survives that path.
        if (!b.data?.guests?.length) return bad(400, 'data required');
        return ok({ ok: true, preview: true, note: 'Demo mode: the PDF preview opens here in the live app.' });
      }
      if (M === 'GET') {
        const tid = q.get('tenancy_id');
        if (!tid) return bad(400, 'tenancy_id required');
        return ok({ agreements: [] });
      }
      if (M !== 'POST') return ok();
      const data = b.data;
      if (!data?.guests?.[0]?.name) return bad(400, 'At least one guest is required');
      const primary = data.guests[0];
      if (!str(primary.email).trim()) return bad(400, 'The primary guest needs an email to receive the signing link');
      const guestEmails = new Set((data.guests as { email?: string }[]).map(g => str(g.email).trim()).filter(Boolean));
      const sendTo: string[] = (Array.isArray(b.recipients) && b.recipients.length ? b.recipients : [str(primary.email).trim()])
        .map((x: string) => str(x).trim()).filter((x: string) => guestEmails.has(x));
      if (sendTo.length === 0) sendTo.push(str(primary.email).trim());
      const agreementId = newId('ag');
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      if (b.tenancy_id) {
        const t = nowIso();
        for (const to of sendTo) {
          s.messages.push({ id: newId('m'), type: 'agreement_sent', channel: 'email', recipient: to, sent_at: t, lead_id: null, booking_id: null, meta: { tenancy_id: b.tenancy_id, subject: 'Rental agreement signing link' } });
        }
        s.events.push({ id: newId('ev'), tenancy_id: b.tenancy_id, type: 'note', note: `📄 Rental agreement sent to ${sendTo.join(', ')}`, created_at: t, recorded_by: 'staff' });
      }
      return ok({ agreement_id: agreementId, link: `${origin}/sign/demo-${agreementId}`, emailed: true });
    }

    case 'reports': {
      if (id === 'export') {
        // Reached by <a href download>, not fetch, so this only answers if the harness routes it here.
        const year = Number(q.get('year')) || new Date().getFullYear();
        const rows = s.payments.filter(x => x.paid_at.startsWith(String(year))).sort((x, y) => x.paid_at.localeCompare(y.paid_at));
        const lines = ['Date paid,Tenant,Type,Amount,Method,For week of,Late'];
        for (const x of rows) {
          const name = tenantsOf(x.tenancy_id).find(t => t.is_primary)?.name ?? '';
          lines.push([new Date(x.paid_at).toLocaleDateString('en-US', { timeZone: 'America/Phoenix' }), name, x.type, x.amount.toFixed(2), x.method ?? '', x.week_due ?? '', x.late ? 'LATE' : ''].join(','));
        }
        return ok(lines.join('\r\n'));
      }
      const yearStart = new Date(new Date().getFullYear(), 0, 1).getTime();
      return ok({
        payments: s.payments.filter(x => ms(x.paid_at) >= yearStart).sort((x, y) => x.paid_at.localeCompare(y.paid_at))
          .map(x => ({ tenancy_id: x.tenancy_id, type: x.type, amount: x.amount, method: x.method, week_due: x.week_due, paid_at: x.paid_at, late: x.late })),
        tenancies: s.tenancies.map(t => ({
          id: t.id, status: t.status, weekly_rate: t.weekly_rate, move_in: t.move_in, move_out: t.move_out,
          deposit_total: t.deposit_total, deposit_status: t.deposit_status, deposit_returned_amount: t.deposit_returned_amount,
          unit_id: t.unit_id, notes: t.notes, tenants: tenantsOf(t.id).map(x => ({ is_primary: x.is_primary, name: x.name })),
        })),
        units: s.units.map(u => ({ id: u.id, status: u.status })),
      });
    }

    default:
      return ok();
  }
}
