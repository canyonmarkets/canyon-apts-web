// Prefill Our Leases from Joleen/Emily's "Long-Term Tenant Payments" workbook (Dec 2026).
//  - Renewal date: Tenants tab, "Apartment renewal date" column (current).
//  - Our monthly rent: only on the old Income & Expense tab (2022 numbers), so it goes in the
//    card's notes for them to confirm, never into Base rent.
// Only creates leases for units that don't have one yet; never overwrites what staff typed.
//
// Usage:  node scripts/seed-property-leases.mjs <xlsx>            dry run
//         node scripts/seed-property-leases.mjs <xlsx> --commit   write
import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const XLSX = process.argv[2];
const COMMIT = process.argv.includes('--commit');
if (!XLSX || !fs.existsSync(XLSX)) { console.error('usage: node scripts/seed-property-leases.mjs <xlsx> [--commit]'); process.exit(1); }
const ROOT = path.resolve(import.meta.dirname, '..');
const env = fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8');
const get = k => env.match(new RegExp('^' + k + '=(.*)$', 'm'))?.[1]?.trim().replace(/^"|"$/g, '');
const db = createClient(get('NEXT_PUBLIC_SUPABASE_URL'), get('SUPABASE_SERVICE_ROLE_KEY'));

const CPLX = { HERITAGE: 'The Heritage', 'THE HERITAGE': 'The Heritage', SOFIA: 'Sofia', OVATION: 'Ovation', OLIVE: 'Olive East', 'OLIVE EAST': 'Olive East', CITI: 'Citi on Camelback', 'CITI ON CAMELBACK': 'Citi on Camelback', GENOA: 'Genoa Lakes', 'GENOA LAKES': 'Genoa Lakes', RESIDENCES: 'Residences at 4225', 'RESIDENCES AT 4225': 'Residences at 4225', ROCKLEDGE: 'Rockledge', 'THE MADDOX': 'Maddox', MADDOX: 'Maddox', 'SAN PAULO': 'San Paulo' };
const cplx = s => CPLX[String(s ?? '').trim().toUpperCase()] ?? String(s ?? '').trim();
const txt = c => { const v = c.value; if (v == null) return ''; if (v instanceof Date) return v.toISOString().slice(0, 10); if (typeof v === 'object') return String(v.result ?? v.text ?? (v.richText ? v.richText.map(r => r.text).join('') : '')); return String(v).trim(); };
const key = (complex, unit) => `${cplx(complex).toLowerCase()}|${String(unit).trim()}`;

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(XLSX);

// Tenants tab: complex header rows, then unit rows (col 1 = unit number, col 14 = renewal date)
const renewal = new Map();
let complex = '';
wb.getWorksheet('Tenants').eachRow((row, r) => {
  if (r === 1) return;
  const a = txt(row.getCell(1));
  if (!a) return;
  if (!/^\d+$/.test(a)) { complex = a; return; }
  const d = txt(row.getCell(14));
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) renewal.set(key(complex, a), d);
});

// Income & Expense tab (2022): col 1 complex, col 2 unit, col 3 our monthly rent
const oldRent = new Map();
wb.getWorksheet('Income & Expense').eachRow((row, r) => {
  if (r < 3) return;
  const c = txt(row.getCell(1)), u = txt(row.getCell(2)), rent = Number(txt(row.getCell(3)));
  if (c && /^\d+$/.test(u) && rent > 0) oldRent.set(key(c, u), rent);
});

const { data: units, error } = await db.from('units').select('id, complex_name, unit_number, title');
if (error) throw error;
const { data: leases, error: lErr } = await db.from('property_leases').select('unit_id');
if (lErr) { console.error('property_leases table missing: run supabase/property-leases-migration.sql first.'); process.exit(1); }
const have = new Set(leases.map(l => l.unit_id));

const rows = [];
for (const u of units) {
  if (have.has(u.id)) continue;
  const k = key(u.complex_name || u.title, u.unit_number ?? '');
  const ren = renewal.get(k) ?? null;
  const rent = oldRent.get(k);
  const notes = rent ? `Old sheet (Income & Expense tab, 2022) had our rent at $${rent.toLocaleString()}. Confirm and fill in Base rent.` : null;
  rows.push({ unit_id: u.id, property_name: '', renewal_date: ren, notes, label: `${u.complex_name} #${u.unit_number}` });
}
for (const r of rows) console.log(`${r.label.padEnd(28)} renewal ${r.renewal_date ?? '—'.padEnd(10)}  ${r.notes ? 'old rent noted' : ''}`);
console.log(`\n${rows.length} leases to create (${rows.filter(r => r.renewal_date).length} with a renewal date, ${rows.filter(r => r.notes).length} with old rent noted).`);

if (COMMIT && rows.length) {
  const { error: insErr } = await db.from('property_leases').insert(rows.map(({ label, ...r }) => r));
  if (insErr) throw insErr;
  console.log('Written.');
} else if (!COMMIT) console.log('Dry run. Add --commit to write.');
