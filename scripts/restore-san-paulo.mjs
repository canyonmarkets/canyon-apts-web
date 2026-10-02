// Reattach the San Paulo tenancies to a property.
//
//   node scripts/restore-san-paulo.mjs            <- DRY RUN (default, writes nothing)
//   node scripts/restore-san-paulo.mjs --commit   <- apply
//
// WHY: the 2026-08-27 inventory cleanup deleted the San Paulo units. Because
// tenancies.unit_id is ON DELETE SET NULL, three historical tenancies survived
// but lost their property, leaving $24,405.87 of 2026 rental income with no
// property attached. The 2026-07-04 session had deliberately ARCHIVED San Paulo
// rather than deleting it, precisely so this history stayed reportable.
//
// This recreates the two units as status 'taken' (so they are never offered to
// customers) and re-points the orphaned tenancies at them by unit number.
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

const COMMIT = process.argv.includes('--commit');

const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n').filter(l => l.trim() && !l.trim().startsWith('#'))
    .map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }),
);
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// status 'taken' keeps them off every public listing and out of availability.
const UNITS = [
  { title: 'San Paulo #1046', area: 'San Paulo', complex_name: 'San Paulo', unit_number: '1046',
    city: 'phoenix', bedrooms: 1, bathrooms: 1, weekly_price: 0, amenities: [], status: 'taken',
    sort_order: 900, mgmt_notes: 'ARCHIVED — property no longer managed. Kept so historical tenancies and payments stay attributable for tax reporting. Do not delete.' },
  { title: 'San Paulo #2003', area: 'San Paulo', complex_name: 'San Paulo', unit_number: '2003',
    city: 'phoenix', bedrooms: 2, bathrooms: 2, weekly_price: 0, amenities: [], status: 'taken',
    sort_order: 901, mgmt_notes: 'ARCHIVED — property no longer managed. Kept so historical tenancies and payments stay attributable for tax reporting. Do not delete.' },
];

// Which orphaned tenancy belongs to which unit. Matched on the tenant names and
// the payment totals recorded in IMPORT-RECONCILIATION.md (2026-07-04).
const ASSIGN = [
  { match: /lakeisha strong/i,             unit: '2003', note: 'San Paulo #2003 — 23 payments $16,031.00' },
  { match: /ketha thomas/i,                unit: '1046', note: 'San Paulo #1046 — 13 payments $7,774.87' },
  { match: /prior tenant — san paulo #1046/i, unit: '1046', note: 'San Paulo #1046 prior tenant — 1 payment $600.00' },
];

console.log(COMMIT ? '=== APPLYING ===\n' : '=== DRY RUN — nothing will be written (add --commit to apply) ===\n');

// Find the orphans and who lives on them.
const { data: orphans, error: oErr } = await db
  .from('tenancies').select('id, status, move_in, move_out').is('unit_id', null);
if (oErr) { console.error(oErr.message); process.exit(1); }

const { data: allTenants } = await db.from('tenants').select('name, tenancy_id');
const { data: allPays } = await db.from('tenant_payments').select('tenancy_id, amount');

const described = orphans.map(t => {
  const names = (allTenants ?? []).filter(p => p.tenancy_id === t.id).map(p => p.name);
  const ps = (allPays ?? []).filter(p => p.tenancy_id === t.id);
  return {
    ...t,
    who: names.join(', ') || '(no name)',
    payCount: ps.length,
    payTotal: ps.reduce((a, p) => a + Number(p.amount || 0), 0),
  };
});

console.log('Tenancies currently with NO unit attached:');
for (const t of described) {
  console.log(`  ${t.who} | ${t.status} | ${t.payCount} payments $${t.payTotal.toLocaleString()}`);
}
console.log('');

const planned = [];
for (const t of described) {
  const rule = ASSIGN.find(a => a.match.test(t.who));
  if (rule) planned.push({ tenancy: t, unitNumber: rule.unit, note: rule.note });
  else console.log(`LEAVING ALONE: ${t.who} — not a San Paulo record, no change.`);
}

console.log(`\nWould reattach ${planned.length} tenancy(ies):`);
for (const p of planned) console.log(`  ${p.tenancy.who}  ->  San Paulo #${p.unitNumber}   (${p.note})`);

if (!COMMIT) {
  console.log('\nRe-run with --commit to apply.');
  process.exit(0);
}

// Create (or find) the units.
const unitIds = {};
for (const u of UNITS) {
  const { data: existing } = await db.from('units')
    .select('id').eq('complex_name', 'San Paulo').eq('unit_number', u.unit_number).maybeSingle();
  if (existing) { unitIds[u.unit_number] = existing.id; console.log(`exists   San Paulo #${u.unit_number}`); continue; }
  const { data, error } = await db.from('units').insert(u).select('id').single();
  if (error) { console.error(`FAILED creating San Paulo #${u.unit_number}: ${error.message}`); process.exit(1); }
  unitIds[u.unit_number] = data.id;
  console.log(`created  San Paulo #${u.unit_number}`);
}

for (const p of planned) {
  const { error } = await db.from('tenancies')
    .update({ unit_id: unitIds[p.unitNumber] }).eq('id', p.tenancy.id);
  if (error) { console.error(`FAILED ${p.tenancy.who}: ${error.message}`); continue; }
  console.log(`linked   ${p.tenancy.who} -> San Paulo #${p.unitNumber}`);
}

const { data: stillOrphan } = await db.from('tenancies').select('id').is('unit_id', null);
console.log(`\nDone. Tenancies still with no unit: ${stillOrphan?.length ?? 0}`);
