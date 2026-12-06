// Sync the back office to Joleen/Emily's "Long-Term Tenant Payments" sheet (Dec 2026).
// The sheet is the source of truth: it overrides the roster and every payment from the
// first week in its grid (Sheet13) onward. Payments before that week are left alone.
//
// Usage:  node scripts/sync-tenant-sheet.mjs <xlsx>            dry run (report only)
//         node scripts/sync-tenant-sheet.mjs <xlsx> --commit   write
// Back up first (Canyon-Apts Planning/db-backups/).
//
// What it does
//  1. Deletes test tenancies (anyone named "Jeff...") with their payments/docs.
//  2. Deletes every payment for weeks the grid covers (and fee/deposit rows paid in that span).
//  3. Roster (Tenants tab): per unit, keeps the active tenancy if it's the same household
//     (a shared name, or the sheet's move-in is on/before ours), updating rate, dates,
//     people. Otherwise moves the old one out (first MOVE OUT mark after its move-in) and
//     adds the new household. Active tenancies on units not in the roster are moved out.
//  4. Re-enters every grid payment against whoever lived there that week. Weeks with
//     nobody on record go to a "Prior tenant" record so income totals stay right.
import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const XLSX = process.argv[2];
const COMMIT = process.argv.includes('--commit');
if (!XLSX || !fs.existsSync(XLSX)) { console.error('usage: node scripts/sync-tenant-sheet.mjs <xlsx> [--commit]'); process.exit(1); }
const ROOT = path.resolve(import.meta.dirname, '..');
const REPORT = path.resolve(ROOT, '../Canyon-Apts Planning/SYNC-2026-12-RECONCILIATION.md');

const env = fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8');
const get = k => env.match(new RegExp('^' + k + '=(.*)$', 'm'))?.[1]?.trim().replace(/^"|"$/g, '');
const db = createClient(get('NEXT_PUBLIC_SUPABASE_URL'), get('SUPABASE_SERVICE_ROLE_KEY'));

// ── helpers ───────────────────────────────────────────────────────────────────
const CPLX = { HERITAGE: 'The Heritage', 'THE HERITAGE': 'The Heritage', SOFIA: 'Sofia', OVATION: 'Ovation', OLIVE: 'Olive East', 'OLIVE EAST': 'Olive East', CITI: 'Citi on Camelback', 'CITI ON CAMELBACK': 'Citi on Camelback', GENOA: 'Genoa Lakes', 'GENOA LAKES': 'Genoa Lakes', RESIDENCES: 'Residences at 4225', 'RESIDENCES AT 4225': 'Residences at 4225', ROCKLEDGE: 'Rockledge', 'THE MADDOX': 'Maddox', MADDOX: 'Maddox', 'SAN PAULO': 'San Paulo' };
const cplx = s => CPLX[String(s ?? '').trim().toUpperCase()] ?? String(s ?? '').trim();
const txt = cell => {
  const v = cell.value;
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map(t => t.text).join('');
    if (v.text) return String(v.text);
    if (v.result != null) return v.result instanceof Date ? v.result.toISOString().slice(0, 10) : String(v.result);
    if (v.hyperlink) return String(v.text ?? v.hyperlink);
    return String(cell.text ?? '');
  }
  return String(v);
};
const num = s => { const m = String(s).replace(/[$,]/g, '').match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : null; };
const unitNo = s => { const n = num(s); return n == null ? '' : String(Math.round(n)); };
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const toMonday = d => { const x = new Date(d + 'T00:00:00Z'); const day = x.getUTCDay(); const shift = day === 0 ? 1 : day === 1 ? 0 : 1 - day; return addDays(d, shift); }; // Sun → next day, Tue..Sat → back
const money = n => '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
const STOP = new Set(['and', 'the', 'prior', 'tenant', 'jr', 'sr']);
const tokens = s => String(s ?? '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(w => w.length >= 3 && !STOP.has(w));
const samePeople = (a, b) => { const A = new Set(a.flatMap(tokens)); return b.flatMap(tokens).some(t => A.has(t)); };

/** Amount actually paid in a grid cell. "X (Y)" = overage X noted, Y paid; two parens = both paid. */
function cellAmount(raw) {
  const s = raw.replace(/!/g, '1');
  const parens = [...s.matchAll(/\(\s*\$?(-?\d+(?:\.\d+)?)\s*\)?/g)].map(m => Number(m[1]));
  const outside = s.replace(/\([^)]*\)?/g, ' ');
  const bare = [...outside.matchAll(/-?\d+(?:\.\d+)?/g)].map(m => Number(m[0]));
  if (parens.length >= 2) return parens.reduce((a, b) => a + b, 0);
  if (parens.length === 1) {
    const big = Math.max(...bare.filter(n => n > 0), 0);
    return big > parens[0] ? big : parens[0];
  }
  const pos = bare.filter(n => n > 0);
  return pos.length ? Math.max(...pos) : null;
}

const report = [], flags = [];
const say = s => report.push(s);
const flag = s => flags.push(s);

// ── 1. read the sheet ─────────────────────────────────────────────────────────
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(XLSX);
const T = wb.getWorksheet('Tenants');
const roster = [];
{
  let cur = null, entry = null;
  for (let r = 2; r <= T.rowCount; r++) {
    const row = T.getRow(r);
    const c1 = txt(row.getCell(1)).trim();
    const name = txt(row.getCell(5)).trim();
    const person = () => ({ name: name.replace(/\s+/g, ' ').replace(/�/g, "'"), phone: txt(row.getCell(6)).trim() || null, email: txt(row.getCell(7)).trim().replace(/^mailto:/, '') || null });
    if (c1 && !name && num(c1) === null) { cur = cplx(c1); continue; }
    if (c1 && num(c1) !== null && name) {
      const d = txt(row.getCell(8)).trim();
      entry = {
        complex: cur, unit: unitNo(c1),
        bed: num(txt(row.getCell(2))) ?? 1, bath: num(txt(row.getCell(3))) ?? 1,
        rate: num(txt(row.getCell(4))) ?? 0,
        moveIn: /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null,
        deposit: num(txt(row.getCell(11))),
        kids: num(txt(row.getCell(12))),
        pets: (num(txt(row.getCell(13))) ?? 0) > 0 ? `${num(txt(row.getCell(13)))} pet(s)` : null,
        people: [person()],
      };
      roster.push(entry);
    } else if (!c1 && name && entry) entry.people.push(person());
  }
}

const G = wb.getWorksheet('Sheet13');
const weekCols = [];
G.getRow(1).eachCell({ includeEmpty: false }, (cell, col) => { if (cell.value instanceof Date) weekCols.push([col, toMonday(cell.value.toISOString().slice(0, 10))]); });
const FIRST_WEEK = weekCols[0][1];
const grid = []; // { complex, unit, name, pays: [{week, amount, late, raw, kind}], outs: [week], ins: [week] }
for (let r = 2; r <= G.rowCount; r++) {
  const row = G.getRow(r);
  const u = unitNo(txt(row.getCell(2)));
  if (!u) continue;
  const g = { complex: cplx(txt(row.getCell(1))), unit: u, name: txt(row.getCell(3)).trim(), pays: [], outs: [], ins: [] };
  for (const [col, week] of weekCols) {
    const cell = row.getCell(col);
    const raw = txt(cell).trim();
    if (!raw) continue;
    const low = raw.toLowerCase();
    const late = (cell.fill?.fgColor?.argb ?? '') === 'FFFF0000';
    const isOut = /move\s*-?\s*out|moved out|check\s*-?\s*out/.test(low);
    if (/moved over/.test(low)) flag(`${g.complex} #${u} week of ${week}: "${raw}" (not treated as a move-out; check who this was)`);
    const isIn = /move\s*-?\s*in|check\s*-?\s*in|\bhold\b/.test(low);
    if (isOut) g.outs.push(week);
    if (isIn) g.ins.push(week);
    const amt = cellAmount(raw);
    if (amt != null && amt > 0) g.pays.push({ week, amount: Math.round(amt * 100) / 100, late, raw, kind: isIn ? 'movein' : 'rent' });
    else if (!isOut && !isIn && !/moved over/.test(low)) flag(`Couldn't read ${g.complex} #${u} week of ${week}: "${raw}" (skipped)`);
    if (isOut && amt) flag(`${g.complex} #${u} week of ${week}: "${raw}" read as a move-out plus a ${money(amt)} payment`);
    if (/\?/.test(raw)) flag(`${g.complex} #${u} week of ${week}: "${raw}" has a question mark in the sheet; entered as ${money(amt ?? 0)}`);
  }
  grid.push(g);
}
say(`# Tenant sheet sync — ${COMMIT ? 'WRITTEN' : 'DRY RUN (nothing written)'} ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`);
say(`Source: ${path.basename(XLSX)} · roster ${roster.length} units, ${roster.reduce((s, e) => s + e.people.length, 0)} people · grid ${weekCols.length} weeks ${FIRST_WEEK} → ${weekCols.at(-1)[1]}`);

// ── 2. read the database ──────────────────────────────────────────────────────
const all = async (t, sel = '*') => { let out = [], f = 0; for (;;) { const { data, error } = await db.from(t).select(sel).range(f, f + 999); if (error) throw new Error(t + ': ' + error.message); out = out.concat(data); if (data.length < 1000) return out; f += 1000; } };
const units = await all('units');
let tenancies = await all('tenancies');
let tenants = await all('tenants');
const payments = await all('tenant_payments');
const findUnit = (complex, u) => units.find(x => x.unit_number === u && (x.complex_name ?? '') === complex) ?? units.find(x => x.unit_number === u);
const peopleOf = tid => tenants.filter(p => p.tenancy_id === tid).sort((a, b) => Number(b.is_primary) - Number(a.is_primary));

const ops = []; // { label, run: async () => {} }
const op = (label, run) => ops.push({ label, run });

// ── 3. test data ──────────────────────────────────────────────────────────────
const testIds = tenancies.filter(t => peopleOf(t.id).some(p => /^jeff\b/i.test(p.name))).map(t => t.id);
say(`\n## Test records removed: ${testIds.length}`);
for (const id of testIds) {
  const t = tenancies.find(x => x.id === id);
  say(`- ${peopleOf(id).map(p => p.name).join(', ')} (${t.status}, ${payments.filter(p => p.tenancy_id === id).length} payments)`);
  op(`delete test tenancy ${id}`, async () => {
    for (const tbl of ['tenant_payments', 'tenancy_events', 'utility_charges', 'documents', 'agreements', 'tenants']) {
      const { error } = await db.from(tbl).delete().eq('tenancy_id', id);
      if (error && !/does not exist/.test(error.message)) throw new Error(tbl + ': ' + error.message);
    }
    const { error } = await db.from('tenancies').delete().eq('id', id);
    if (error) throw new Error('tenancies: ' + error.message);
  });
}
tenancies = tenancies.filter(t => !testIds.includes(t.id));
tenants = tenants.filter(p => !testIds.includes(p.tenancy_id));

// ── 4. payments being replaced ────────────────────────────────────────────────
const replaced = payments.filter(p => !testIds.includes(p.tenancy_id) && ((p.week_due && p.week_due >= FIRST_WEEK) || (!p.week_due && p.paid_at.slice(0, 10) >= FIRST_WEEK)));
say(`\n## Payments replaced (weeks ${FIRST_WEEK} on): ${replaced.length} old rows, ${money(replaced.reduce((s, p) => s + Number(p.amount), 0))}`);
op('delete payments being replaced', async () => {
  for (let i = 0; i < replaced.length; i += 200) {
    const { error } = await db.from('tenant_payments').delete().in('id', replaced.slice(i, i + 200).map(p => p.id));
    if (error) throw new Error(error.message);
  }
});

// ── 5. roster ─────────────────────────────────────────────────────────────────
say(`\n## Roster`);
const gridFor = (complex, u) => grid.find(g => g.unit === u && g.complex === complex) ?? grid.find(g => g.unit === u);
const finalTenancies = tenancies.map(t => ({ ...t })); // what the unit history will look like after the sync
const newTid = () => 'new-' + Math.random().toString(36).slice(2, 10);
const rosterUnitIds = new Set();

for (const e of roster) {
  const unit = findUnit(e.complex, e.unit);
  if (!unit) { flag(`Roster unit ${e.complex} #${e.unit} (${e.people[0].name}) isn't in the system; skipped. Add the unit first.`); continue; }
  rosterUnitIds.add(unit.id);
  const g = gridFor(e.complex, e.unit);
  const active = finalTenancies.filter(t => t.unit_id === unit.id && t.status === 'active');
  const names = e.people.map(p => p.name);
  let keep = active.find(t => samePeople(peopleOf(t.id).map(p => p.name), names));
  if (!keep && e.moveIn) keep = active.find(t => t.move_in && e.moveIn <= t.move_in); // same household, renamed in the sheet
  const label = `${e.complex} #${e.unit}`;
  for (const old of active.filter(t => t !== keep)) {
    const after = (g?.outs ?? []).filter(w => !old.move_in || w > old.move_in).sort()[0];
    let out = after ?? (e.moveIn ? addDays(e.moveIn, -1) : (g?.outs ?? []).sort().at(-1) ?? new Date().toISOString().slice(0, 10));
    if (old.move_in && out < old.move_in) out = old.move_in;
    say(`- ${label}: **${peopleOf(old.id)[0]?.name ?? '?'} moved out ${out}** (was active)`);
    old.status = 'moved_out'; old.move_out = out;
    op(`move out ${old.id}`, async () => {
      const { error } = await db.from('tenancies').update({ status: 'moved_out', move_out: out }).eq('id', old.id);
      if (error) throw new Error(error.message);
      await db.from('tenancy_events').insert({ tenancy_id: old.id, type: 'note', note: `Moved out ${out} (per the Dec 2 tenant sheet)` });
    });
  }
  const fields = {
    weekly_rate: e.rate,
    ...(e.moveIn ? { move_in: e.moveIn } : {}),
    ...(e.deposit != null ? { deposit_total: e.deposit } : {}),
    kids: e.kids, pets: e.pets,
  };
  if (keep) {
    const before = peopleOf(keep.id);
    const changes = [];
    if (Number(keep.weekly_rate) !== e.rate) changes.push(`rate ${money(keep.weekly_rate)} → ${money(e.rate)}`);
    if (e.moveIn && keep.move_in !== e.moveIn) changes.push(`move-in ${keep.move_in ?? 'blank'} → ${e.moveIn}`);
    const plan = [];
    e.people.forEach((p, i) => {
      const match = before.find(b => samePeople([b.name], [p.name]) && !plan.some(x => x.id === b.id)) ?? (i === 0 ? before.find(b => b.is_primary && !plan.some(x => x.id === b.id)) : null);
      plan.push({ id: match?.id ?? null, person: p, primary: i === 0 });
    });
    const drop = before.filter(b => !plan.some(x => x.id === b.id));
    const added = plan.filter(x => !x.id).map(x => x.person.name);
    const renamed = plan.filter(x => x.id && before.find(b => b.id === x.id).name !== x.person.name).map(x => `${before.find(b => b.id === x.id).name} → ${x.person.name}`);
    if (added.length) changes.push(`added ${added.join(', ')}`);
    if (renamed.length) changes.push(`renamed ${renamed.join(', ')}`);
    if (drop.length) changes.push(`removed ${drop.map(d => d.name).join(', ')}`);
    say(`- ${label}: ${names.join(' & ')} — kept${changes.length ? ' · ' + changes.join(' · ') : ' (no changes)'}`);
    Object.assign(keep, fields);
    op(`update ${keep.id}`, async () => {
      const { error } = await db.from('tenancies').update(fields).eq('id', keep.id);
      if (error) throw new Error(error.message);
      for (const x of plan) {
        const row = { name: x.person.name, phone: x.person.phone, email: x.person.email, is_primary: x.primary };
        const res = x.id ? await db.from('tenants').update(row).eq('id', x.id) : await db.from('tenants').insert({ ...row, tenancy_id: keep.id });
        if (res.error) throw new Error('tenants: ' + res.error.message);
      }
      if (drop.length) { const { error: e2 } = await db.from('tenants').delete().in('id', drop.map(d => d.id)); if (e2) throw new Error('tenants delete: ' + e2.message); }
    });
  } else {
    let moveIn = e.moveIn;
    if (!moveIn) { const lastOut = (g?.outs ?? []).sort().at(-1); moveIn = lastOut ? addDays(lastOut, 7) : null; if (moveIn) flag(`${label} ${names[0]}: no move-in date in the sheet; used ${moveIn} (the week after the last MOVE OUT mark)`); }
    const t = { id: newTid(), unit_id: unit.id, status: 'active', move_out: null, ...fields, move_in: moveIn };
    finalTenancies.push(t);
    tenants.push(...e.people.map((p, i) => ({ id: newTid(), tenancy_id: t.id, is_primary: i === 0, ...p })));
    say(`- ${label}: **${names.join(' & ')} — new** (moved in ${moveIn ?? 'unknown'}, ${money(e.rate)}/wk)`);
    op(`create ${label}`, async () => {
      const { data, error } = await db.from('tenancies').insert({ unit_id: unit.id, status: 'active', deposit_total: e.deposit ?? 500, notes: 'Added from the Dec 2 tenant sheet', ...fields, move_in: moveIn }).select().single();
      if (error) throw new Error(error.message);
      t.realId = data.id;
      const { error: e2 } = await db.from('tenants').insert(e.people.map((p, i) => ({ tenancy_id: data.id, is_primary: i === 0, ...p })));
      if (e2) throw new Error('tenants: ' + e2.message);
    });
  }
  if (unit.status !== 'taken') {
    say(`  - unit status ${unit.status} → taken`);
    op(`unit ${unit.id} taken`, async () => { const { error } = await db.from('units').update({ status: 'taken' }).eq('id', unit.id); if (error) throw new Error(error.message); });
  }
}

// active tenancies the sheet no longer lists
for (const t of finalTenancies.filter(t => t.status === 'active' && !rosterUnitIds.has(t.unit_id) && !String(t.id).startsWith('new-'))) {
  const u = units.find(x => x.id === t.unit_id);
  const lastPaid = payments.filter(p => p.tenancy_id === t.id && p.week_due).map(p => p.week_due).sort().at(-1);
  const g = u ? gridFor(u.complex_name, u.unit_number) : null;
  const out = (g?.outs ?? []).filter(w => !t.move_in || w > t.move_in).sort()[0] ?? (lastPaid ? addDays(lastPaid, 6) : new Date().toISOString().slice(0, 10));
  say(`- ${u ? `${u.complex_name} #${u.unit_number}` : 'No unit'}: **${peopleOf(t.id)[0]?.name ?? '?'} moved out ${out}** (not on the sheet anymore)`);
  if (u) flag(`${u.complex_name} #${u.unit_number} has nobody on the sheet now. The unit stays marked Taken so it doesn't show up on the public site; mark it Available in Inventory if it's open.`);
  t.status = 'moved_out'; t.move_out = out;
  op(`move out ${t.id}`, async () => {
    const { error } = await db.from('tenancies').update({ status: 'moved_out', move_out: out }).eq('id', t.id);
    if (error) throw new Error(error.message);
    await db.from('tenancy_events').insert({ tenancy_id: t.id, type: 'note', note: `Moved out ${out} (no longer on the Dec 2 tenant sheet)` });
  });
}

// ── 6. payments from the grid ─────────────────────────────────────────────────
const coverOf = (unitId, week) => {
  const c = finalTenancies.filter(t => t.unit_id === unitId)
    .filter(t => (!t.move_in || t.move_in <= addDays(week, 6)) && (!t.move_out || t.move_out >= week))
    .sort((a, b) => (b.move_in ?? '').localeCompare(a.move_in ?? ''));
  return c[0] ?? null;
};
const priorFor = {}; // unitId → synthetic tenancy for uncovered weeks
const inserts = [];
let gridTotal = 0, gridCount = 0;
const byComplex = {};
for (const g of grid) {
  const unit = findUnit(g.complex, g.unit);
  if (!unit) { flag(`Grid row ${g.complex} #${g.unit} ("${g.name}") has no unit in the system; ${g.pays.length} payments skipped`); continue; }
  for (const p of g.pays) {
    let t = coverOf(unit.id, p.week);
    if (!t) {
      t = priorFor[unit.id] ??= { id: newTid(), unit_id: unit.id, status: 'moved_out', synthetic: true, weeks: [], label: `${unit.complex_name} #${unit.unit_number}` };
      t.weeks.push(p.week);
    }
    inserts.push({ t, p, unit });
    gridTotal += p.amount; gridCount++;
    byComplex[unit.complex_name] = (byComplex[unit.complex_name] ?? 0) + p.amount;
  }
}
for (const s of Object.values(priorFor)) {
  s.weeks.sort();
  flag(`${s.label}: ${s.weeks.length} payments (${s.weeks[0]} → ${s.weeks.at(-1)}) fall between tenants on record, so they go to a "Prior tenant" record. Rename it on the tenant page if you know who it was.`);
}
say(`\n## Payments entered from the sheet: ${gridCount} payments, ${money(gridTotal)}`);
for (const [c, v] of Object.entries(byComplex).sort()) say(`- ${c}: ${money(v)}`);
op('create prior-tenant records + insert payments', async () => {
  for (const s of Object.values(priorFor)) {
    const { data, error } = await db.from('tenancies').insert({ unit_id: s.unit_id, weekly_rate: 0, status: 'moved_out', move_in: s.weeks[0], move_out: addDays(s.weeks.at(-1), 6), deposit_total: 0, notes: 'Payments from the Dec 2 sheet for weeks between tenants on record' }).select().single();
    if (error) throw new Error(error.message);
    s.realId = data.id;
    await db.from('tenants').insert({ tenancy_id: data.id, is_primary: true, name: `Prior tenant — ${s.label}` });
  }
  const rows = inserts.map(({ t, p }) => ({
    tenancy_id: t.realId ?? t.id,
    type: p.kind === 'movein' ? 'other' : 'rent',
    amount: p.amount,
    week_due: p.kind === 'movein' ? null : p.week,
    late: p.late,
    paid_at: p.week + 'T19:00:00Z',
    note: p.kind === 'movein' ? `Move-in charges (sheet: ${p.raw})` : (String(p.amount) !== p.raw ? `Sheet: ${p.raw}` : null),
    recorded_by: null,
  }));
  if (rows.some(r => String(r.tenancy_id).startsWith('new-'))) throw new Error('payment points at an uncreated tenancy');
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await db.from('tenant_payments').insert(rows.slice(i, i + 200));
    if (error) throw new Error('payments: ' + error.message);
  }
});

// per-household check: what each current tenant paid in the last 4 grid weeks
say(`\n## Last 4 weeks per current household (spot-check against the sheet)`);
const last4 = weekCols.slice(-4).map(w => w[1]);
for (const e of roster) {
  const unit = findUnit(e.complex, e.unit); if (!unit) continue;
  const cells = last4.map(w => { const hit = inserts.filter(x => x.unit.id === unit.id && x.p.week === w); return hit.length ? hit.map(x => x.p.amount).join('+') : '—'; });
  say(`- ${e.complex} #${e.unit} ${e.people[0].name} (${money(e.rate)}): ${cells.join(' · ')}`);
}

say(`\n## Things to eyeball (${flags.length})`);
for (const f of flags) say(`- ${f}`);

// ── 7. write ──────────────────────────────────────────────────────────────────
if (COMMIT) {
  for (const o of ops) { process.stdout.write('· ' + o.label + '\n'); await o.run(); }
  say(`\n**Written:** ${ops.length} steps completed.`);
}
fs.writeFileSync(REPORT, report.join('\n'));
console.log(report.join('\n'));
