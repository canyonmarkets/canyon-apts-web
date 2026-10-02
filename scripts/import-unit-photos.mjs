// Bulk-import unit photos from folders on disk.
//
//   node scripts/import-unit-photos.mjs "C:\path\to\photos"            <- DRY RUN (default)
//   node scripts/import-unit-photos.mjs "C:\path\to\photos" --commit   <- actually upload
//   node scripts/import-unit-photos.mjs "C:\path\to\photos" --commit --replace
//
// Expects one subfolder per unit, named either:
//   "Genoa Lakes 1042"        (complex name + unit number)
//   "10th St & Camelback"     (the unit's title, for units with no complex name)
//
// Photos upload in filename order, so name them 01.jpg, 02.jpg... to control
// which one leads. Images are downscaled to 2000px and re-encoded as JPEG —
// phone photos are 4-8MB each and would make the listing pages crawl.
//
// DRY RUN BY DEFAULT. Nothing is written without --commit.
import { createClient } from '@supabase/supabase-js';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname, basename } from 'node:path';
import sharp from 'sharp';

const ROOT = process.argv[2];
const COMMIT = process.argv.includes('--commit');
const REPLACE = process.argv.includes('--replace');

if (!ROOT) {
  console.error('Usage: node scripts/import-unit-photos.mjs "<folder>" [--commit] [--replace]');
  process.exit(1);
}

const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n').filter(l => l.trim() && !l.trim().startsWith('#'))
    .map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }),
);

const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif']);
const norm = s => (s ?? '').toLowerCase().replace(/[#_,]/g, ' ').replace(/[^a-z0-9& ]/g, '').replace(/\s+/g, ' ').trim();

const { data: units, error: unitErr } = await db
  .from('units').select('id, complex_name, unit_number, title, status');
if (unitErr) { console.error('Could not load units:', unitErr.message); process.exit(1); }

// Build lookup: both "complex unit" and "title" point at the same unit.
const lookup = new Map();
for (const u of units) {
  if (u.complex_name) lookup.set(norm(`${u.complex_name} ${u.unit_number ?? ''}`), u);
  if (u.title) lookup.set(norm(u.title), u);
}

const folders = readdirSync(ROOT).filter(f => {
  try { return statSync(join(ROOT, f)).isDirectory(); } catch { return false; }
});

if (!folders.length) {
  console.error(`No subfolders found in ${ROOT}`);
  console.error('Expected one folder per unit, e.g. "Genoa Lakes 1042".');
  process.exit(1);
}

console.log(COMMIT ? '=== UPLOADING ===' : '=== DRY RUN — nothing will be written (add --commit to upload) ===');
if (COMMIT && REPLACE) console.log('--replace: existing photos for matched units will be DELETED first.\n');
console.log('');

const unmatched = [];
let totalFiles = 0, totalBytes = 0, uploaded = 0;

for (const folder of folders.sort()) {
  const unit = lookup.get(norm(folder));
  const files = readdirSync(join(ROOT, folder))
    .filter(f => IMAGE_EXT.has(extname(f).toLowerCase()))
    .sort();

  if (!unit) {
    unmatched.push({ folder, count: files.length });
    console.log(`SKIP   ${folder}  — no matching unit (${files.length} photos)`);
    continue;
  }
  if (!files.length) {
    console.log(`empty  ${folder}`);
    continue;
  }

  totalFiles += files.length;
  const label = `${unit.title ?? folder} [${unit.status}]`;

  if (!COMMIT) {
    let bytes = 0;
    for (const f of files) bytes += statSync(join(ROOT, folder, f)).size;
    totalBytes += bytes;
    console.log(`match  ${folder.padEnd(30)} -> ${label}  (${files.length} photos, ${(bytes / 1048576).toFixed(1)} MB)`);
    continue;
  }

  if (REPLACE) {
    const { data: old } = await db.from('unit_photos').select('id, storage_path').eq('unit_id', unit.id);
    for (const o of old ?? []) {
      await db.storage.from('unit-photos').remove([o.storage_path]);
      await db.from('unit_photos').delete().eq('id', o.id);
    }
    if (old?.length) console.log(`       removed ${old.length} existing photo(s)`);
  }

  const { data: existing } = await db.from('unit_photos')
    .select('sort_order').eq('unit_id', unit.id).order('sort_order', { ascending: false }).limit(1);
  let order = (existing?.[0]?.sort_order ?? -1) + 1;

  console.log(`${label}`);
  for (const f of files) {
    const src = join(ROOT, folder, f);
    let buf;
    try {
      buf = await sharp(src).rotate().resize(2000, 2000, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 82, mozjpeg: true }).toBuffer();
    } catch (e) {
      console.log(`   FAIL ${f} — could not read image (${e.message})`);
      continue;
    }

    const path = `${unit.id}/${Date.now()}-${basename(f, extname(f)).replace(/[^a-zA-Z0-9-]/g, '')}.jpg`;
    const { error: upErr } = await db.storage.from('unit-photos')
      .upload(path, buf, { contentType: 'image/jpeg', upsert: false });
    if (upErr) { console.log(`   FAIL ${f} — ${upErr.message}`); continue; }

    const { error: dbErr } = await db.from('unit_photos')
      .insert({ unit_id: unit.id, storage_path: path, sort_order: order });
    if (dbErr) { console.log(`   FAIL ${f} — ${dbErr.message}`); continue; }

    const kb = (buf.length / 1024).toFixed(0);
    console.log(`   ok   ${f}  -> ${kb} KB`);
    order++; uploaded++;
  }
  console.log('');
}

console.log('-'.repeat(60));
if (COMMIT) {
  console.log(`Uploaded ${uploaded} photo(s).`);
} else {
  console.log(`Would upload ${totalFiles} photo(s), ${(totalBytes / 1048576).toFixed(1)} MB before resizing.`);
  console.log('Re-run with --commit to do it.');
}

if (unmatched.length) {
  console.log(`\n${unmatched.length} folder(s) did NOT match a unit:`);
  for (const u of unmatched) console.log(`  - "${u.folder}" (${u.count} photos)`);
  console.log('\nRename them to match one of these:');
  for (const u of units.slice().sort((a, b) => (a.title ?? '').localeCompare(b.title ?? ''))) {
    const name = u.complex_name ? `${u.complex_name} ${u.unit_number ?? ''}`.trim() : u.title;
    console.log(`  ${name}`);
  }
}
