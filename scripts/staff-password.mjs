// Provision staff logins with strong TEMPORARY passwords.
//
//   node scripts/staff-password.mjs
//   node scripts/staff-password.mjs someone@canyon-advisors.com
//
// Creates the account if it doesn't exist, or resets it if it does. Passwords are
// randomly generated and written to STAFF-TEMP-PASSWORDS.txt in the project root
// (gitignored) — they are never printed to the console, so they don't end up in
// terminal scrollback or a chat transcript.
//
// These are throwaway starter passwords. Each person signs in once and changes
// theirs at /staff/password, then the file should be deleted.
import { createClient } from '@supabase/supabase-js';
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const DEFAULT_EMAILS = [
  'jeff@canyon-advisors.com',
  'management@canyon-advisors.com',
  'properties@canyon-advisors.com',
];

const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n')
    .filter(l => l.trim() && !l.trim().startsWith('#'))
    .map(l => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }),
);

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
  process.exit(1);
}

const emails = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_EMAILS;

// Readable temp password: 3 short words + digits. Easy to text, easy to type once.
const WORDS = ['canyon', 'mesa', 'ridge', 'saguaro', 'copper', 'desert', 'summit', 'basin', 'agave', 'mojave', 'sonora', 'butte'];
function tempPassword() {
  const pick = () => WORDS[randomBytes(1)[0] % WORDS.length];
  const digits = String(randomBytes(2).readUInt16BE(0) % 10000).padStart(4, '0');
  return `${pick()}-${pick()}-${digits}`;
}

const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

const { data: list, error: listErr } = await db.auth.admin.listUsers({ perPage: 200 });
if (listErr) {
  console.error('Could not reach Supabase:', listErr.message);
  process.exit(1);
}

console.log('Accounts that already existed:');
if (list.users.length === 0) console.log('  (none)');
for (const u of list.users) {
  console.log('  -', u.email, u.last_sign_in_at ? `(last sign-in ${u.last_sign_in_at.slice(0, 10)})` : '(never signed in)');
}
console.log('');

const results = [];

for (const email of emails) {
  const pw = tempPassword();
  const existing = list.users.find(u => u.email?.toLowerCase() === email.toLowerCase());

  if (existing) {
    const { error } = await db.auth.admin.updateUserById(existing.id, { password: pw });
    if (error) { console.error(`FAILED  ${email}: ${error.message}`); continue; }
    console.log(`reset    ${email}`);
  } else {
    const { error } = await db.auth.admin.createUser({ email, password: pw, email_confirm: true });
    if (error) { console.error(`FAILED  ${email}: ${error.message}`); continue; }
    console.log(`created  ${email}`);
  }
  results.push({ email, pw });
}

if (!results.length) {
  console.error('\nNothing was set.');
  process.exit(1);
}

const out = new URL('../STAFF-TEMP-PASSWORDS.txt', import.meta.url);
const body = [
  'CANYON APARTMENTS — TEMPORARY STAFF PASSWORDS',
  '',
  'Sign in at:  http://localhost:3001/staff/login',
  '',
  'These are one-time starter passwords. After signing in, each person should',
  'click "Password" in the top-right header and set their own.',
  '',
  'DELETE THIS FILE once everyone has changed theirs.',
  '',
  ''.padEnd(60, '-'),
  '',
  ...results.map(r => `${r.email}\n    ${r.pw}\n`),
].join('\n');

writeFileSync(out, body, 'utf8');

console.log(`\nWrote ${results.length} temporary password(s) to STAFF-TEMP-PASSWORDS.txt`);
console.log('Open that file to read them. Delete it once everyone has set their own.');
