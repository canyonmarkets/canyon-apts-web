// What the How-To "ask a question" box knows. Built from the catalog and the demo
// scripts, so a new demo is answerable the day it is written. EXTRA holds tasks
// that have no demo of their own yet: add to it when staff ask something the
// answers miss.

import { CATEGORIES, DEMOS } from './catalog';
import { SCRIPTS } from './scripts';

const EXTRA: { title: string; where: string; steps: string[]; notes?: string }[] = [
  {
    title: 'Open the calendar back up after it was closed to bookings',
    where: 'More, then Schedule (/staff/availability)',
    steps: [
      'Tap More, then Schedule.',
      'Look at Weekly Availability. A day with a gray switch and the word Off takes no calls. If every day is Off, the calendar is closed.',
      'Tap the gray switch next to each day you take calls. It turns orange and the hours show.',
      'Check the start and end time on each day.',
      'Tap Save Hours. Nothing changes on the website until you save.',
      'Then look under Time Blocks. If a block covers the dates you want open, tap the trash can on it.',
    ],
    notes: 'There are two ways a calendar gets closed: days switched off in Weekly Availability, or a Time Block over the dates. Check both. The website shows the open times right away, but never a time less than 2 hours from now.',
  },
  {
    title: 'Close the calendar so nobody can book a call',
    where: 'More, then Schedule (/staff/availability)',
    steps: [
      'Tap More, then Schedule.',
      'For a set stretch (vacation, a full week): tap Block off time, set From and To, tap Add Block. It opens again by itself when the block ends.',
      'To close with no end date: switch every day off in Weekly Availability, then tap Save Hours. It stays closed until someone switches the days back on.',
    ],
  },
];

function build(): string {
  const out: string[] = [];
  for (const c of CATEGORIES) {
    out.push(`## ${c.label} (${c.blurb})`);
    for (const d of DEMOS.filter(x => x.category === c.key)) {
      out.push(`### ${d.title}`, `slug: ${d.slug}`, `page: ${d.realPath}`, `summary: ${d.learn}`);
      const s = SCRIPTS[d.slug];
      if (s) {
        s.steps.forEach((st, i) => out.push(`${i + 1}. ${st.say}${st.why ? ` (${st.why})` : ''}`));
        out.push(`result: ${s.outro}`);
      }
      out.push('');
    }
  }
  out.push('## More tasks (no demo yet)');
  for (const e of EXTRA) {
    out.push(`### ${e.title}`, `where: ${e.where}`);
    e.steps.forEach((st, i) => out.push(`${i + 1}. ${st}`));
    if (e.notes) out.push(`notes: ${e.notes}`);
    out.push('');
  }
  return out.join('\n');
}

export const HOWTO_KNOWLEDGE = build();
