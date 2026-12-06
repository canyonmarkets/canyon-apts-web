// How-To demo scripts for this section. See lib/howto/engine.ts for the script language
// and lib/howto/demo-api.ts for the sample data.

import { type Script, tap, point, wait, waitFor, note, byText, bySel, tab } from '../engine';

/** The More sheet that pops up over the bottom bar. */
const MORE_SHEET = bySel('div.cg-pop.grid');
const openMore = (label: string) => [
  tap(tab('More')),
  waitFor(byText(label, 'a', { within: MORE_SHEET })),
];

export const numbers: Record<string, Script> = {
  reports: {
    start: '/staff',
    outro: 'Collected up top, the weekly bars under it, then occupancy and deposits. A quick look on Monday afternoon tells you how the week went.',
    steps: [
      {
        say: 'Tap More, then Reports',
        actions: [...openMore('Reports'), tap(byText('Reports', 'a', { within: MORE_SHEET })), waitFor(byText('Collected', 'p'))],
      },
      {
        say: 'Collected is everything that came in',
        why: 'Rent, late fees, deposits and overages, each with its own line.',
        actions: [point(bySel('div.bg-iron-900.rounded-2xl'), 2200)],
      },
      {
        say: 'The bars show each week',
        why: 'A short bar usually means someone still owes for that week.',
        actions: [point(byText('By week', 'p', { contains: true }), 1800)],
      },
      {
        say: 'Switch the range',
        why: 'Last 4 weeks, 3 months or the whole year so far.',
        actions: [tap(byText('Year to date', 'button')), wait(600)],
      },
      {
        say: 'Check occupancy and vacancy',
        why: 'Vacancy turns red once it goes over 20%.',
        actions: [point(byText('vacancy rate', 'p'), 1800)],
      },
      {
        say: 'Deposits kept and returned',
        why: 'Kept means a tenant left owing. Returned means they got it back.',
        actions: [point(byText('Deposits (all time)', 'p', { contains: true }), 2000)],
      },
    ],
  },

  'export-ledger': {
    start: '/staff',
    outro: 'One tap gives the accountant every payment for the year in a spreadsheet. Do it once in January for last year.',
    steps: [
      {
        say: 'Tap More, then Reports',
        actions: [...openMore('Reports'), tap(byText('Reports', 'a', { within: MORE_SHEET })), waitFor(byText('Collected', 'p'))],
      },
      {
        say: 'Scroll to Export for taxes',
        why: 'It’s near the bottom of the page.',
        actions: [point(byText('Export for taxes', 'p', { contains: true }), 1800)],
      },
      {
        say: 'Pick the year you need',
        why: 'This year and last year each have a button. In January you’ll want last year.',
        actions: [point(byText('ledger', 'a', { contains: true }), 2000)],
      },
      {
        say: 'The spreadsheet downloads',
        actions: [note(
          'The ledger downloads',
          'Tapping the button saves a spreadsheet (CSV) to the computer. It opens in Excel, with one row per payment: tenant, unit, type, amount and date. Email it to the accountant as is.',
          'download',
        )],
      },
    ],
  },

  stats: {
    start: '/staff',
    outro: 'Leads and bookings tell you if the ads are working. The no-show rate tells you if the reminders are.',
    steps: [
      {
        say: 'Tap More, then Stats',
        actions: [...openMore('Stats'), tap(byText('Stats', 'a', { within: MORE_SHEET })), waitFor(byText('Leads', 'span'))],
      },
      {
        say: 'Leads and bookings',
        why: 'Leads is everyone who filled out the form. Bookings is how many set up a call.',
        actions: [point(byText('Bookings', 'span'), 1800)],
      },
      {
        say: 'Watch the no-show rate',
        why: 'If it climbs, check that the reminder texts and emails are going out.',
        actions: [point(byText('No-show rate', 'span'), 1800)],
      },
      {
        say: 'Change the time range',
        actions: [tap(byText('Last 90 days', 'button')), wait(700)],
      },
      {
        say: 'See where people found you',
        why: 'Lead sources shows which ads and sites send the most people.',
        actions: [point(byText('Lead sources', 'h2'), 2000)],
      },
    ],
  },
};
