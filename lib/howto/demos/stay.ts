// How-To demo scripts for this section. See lib/howto/engine.ts for the script language
// and lib/howto/demo-api.ts for the sample data.

import { type Script, tap, type, point, wait, waitFor, pick, note, byText, bySel, rowWith, modal, tab } from '../engine';

const BRENDA = 'Brenda Castillo';   // t-107, $425/wk, Tempe 1BR ($100 utility credit)
const TYRONE = 'Tyrone Bishop';     // t-104, $455/wk, hasn't used his extension
const PRIYA = 'Priya Nair';         // t-105, $575/wk, with Sam Nair
const KEVIN = 'Kevin Osei';         // t-106, $250 partial this week

/** A tenant's row on the Tenants list (the whole row is one button). */
const tenantRow = (name: string) => rowWith(name, 'button');
/** The Send button inside the open email pop-up. */
const sendInModal = byText('Send', 'button', { within: modal });

export const stay: Record<string, Script> = {
  'change-rate': {
    start: '/staff/tenants',
    outro: 'Brenda keeps paying $425 until the week you picked, then the Rent board switches her to $440 on its own. Past weeks stay at $425, so nobody looks short.',
    steps: [
      {
        say: 'Tap Brenda Castillo',
        why: 'Every current tenant is listed here, grouped by complex.',
        actions: [wait(700), waitFor(tenantRow(BRENDA)), tap(tenantRow(BRENDA)), waitFor(byText('$425/wk', 'button'))],
      },
      {
        say: 'Tap her rate, $425/wk',
        why: 'The little pencil next to it means you can change it.',
        actions: [tap(byText('$425/wk', 'button')), waitFor(byText('Change weekly rate', 'p'))],
      },
      {
        say: 'Type the new weekly rate',
        actions: [type(bySel('input[type="number"]', modal), '440'), wait(400)],
      },
      {
        say: 'Pick the week it starts',
        why: 'It starts two weeks out, since we usually give about two weeks’ notice. Tap the date for a calendar if you need a different week.',
        actions: [point(bySel('input[type="date"]', modal), 2200)],
      },
      {
        say: 'Tap Save',
        why: 'The button spells out the new rate and the Monday it starts.',
        actions: [tap(byText('Save $440 starting', 'button', { contains: true, within: modal })), waitFor(byText('Going to', 'span', { contains: true }))],
      },
      {
        say: 'Her card shows what’s coming',
        why: 'Until that week she’s still at $425. Tap the little x if plans change.',
        actions: [point(byText('Going to', 'span', { contains: true }), 2200)],
      },
    ],
  },

  'late-extension': {
    start: '/staff/tenants',
    outro: 'Tyrone got his confirmation email and his card now says the extension is used. If he asks again, the button tells you right away that he’s had it.',
    steps: [
      {
        say: 'Open Tyrone Bishop’s card',
        why: 'He asked for a few extra days on this week’s rent.',
        actions: [wait(700), waitFor(tenantRow(TYRONE)), tap(tenantRow(TYRONE)), waitFor(byText('Grant Late Extension', 'button', { contains: true }))],
      },
      {
        say: 'Tap ⚡ Grant Late Extension',
        why: 'Each tenant gets this once per stay. If they’ve used it, the button says “already used”.',
        actions: [tap(byText('Grant Late Extension', 'button', { contains: true })), waitFor(modal), wait(700)],
      },
      {
        say: 'Read over the email',
        why: 'It fills in Tyrone’s name, this week and his $455, due Friday at 5 PM.',
        actions: [point(bySel('textarea', modal), 2000)],
      },
      {
        say: 'Tap Send',
        actions: [tap(sendInModal), waitFor(byText('One-time extension USED', 'span', { contains: true }))],
      },
      {
        say: 'Tyrone gets the email',
        actions: [note('Tyrone gets this email', 'It confirms his one-time extension for this week and asks for the full $455 by Friday at 5 PM. It also says it can only be used once.', 'mail')],
      },
      {
        say: 'His card now shows it’s used',
        why: 'The Activity Log keeps an ⚡ Extension entry with the week it was for.',
        actions: [point(byText('One-time extension USED', 'span', { contains: true }), 2000)],
      },
    ],
  },

  'utility-overage': {
    start: '/staff/tenants',
    outro: 'Brenda’s $139 bill is saved, she got the overage email for $39, and the payment is in her Activity Log. Do this each month when the utility bill shows up.',
    steps: [
      {
        say: 'Open Brenda Castillo’s card',
        why: 'Her utility bill for last month just came in.',
        actions: [wait(700), waitFor(tenantRow(BRENDA)), tap(tenantRow(BRENDA)), waitFor(byText('+ Enter bill', 'button'))],
      },
      {
        say: 'Tap + Enter bill',
        why: 'It’s in the Utility overages box. The month is already set to last month.',
        actions: [tap(byText('+ Enter bill', 'button')), waitFor(bySel('input[placeholder="175"]'))],
      },
      {
        say: 'Type the bill amount',
        why: 'Her credit is already filled in: $100 a month for a 1BR.',
        actions: [type(bySel('input[placeholder="175"]'), '139'), waitFor(byText('Overage:', 'p', { contains: true }))],
      },
      {
        say: 'Check the overage: $39',
        why: 'That’s the bill minus her credit. If the bill is under the credit, she owes nothing.',
        actions: [point(byText('Overage:', 'p', { contains: true }), 1800)],
      },
      {
        say: 'Tap Save bill',
        actions: [tap(byText('Save bill', 'button')), waitFor(byText('Send overage email', 'button'))],
      },
      {
        say: 'Tap Send overage email',
        actions: [tap(byText('Send overage email', 'button')), waitFor(modal), wait(700)],
      },
      {
        say: 'Check it and tap Send',
        why: 'The bill, her $100 credit and the $39 she owes are already in the message.',
        actions: [point(bySel('textarea', modal), 1600), tap(sendInModal), wait(800)],
      },
      {
        say: 'Brenda gets the email',
        actions: [note('Brenda gets this email', 'It shows the $139 bill, her $100 monthly credit and the $39 left over, and asks her to add it to her next weekly payment.', 'mail')],
      },
      {
        say: 'When she pays, tap Mark collected',
        why: 'Only do this once the money is in. Waive is there if you decide to let it go.',
        actions: [tap(byText('Mark collected', 'button')), waitFor(byText('collected', 'span'))],
      },
    ],
  },

  'email-tenant': {
    start: '/staff/tenants',
    outro: 'Priya got her rent reminder from management@canyon-advisors.com. Use Send Email any time you need to write one tenant, with a template or from scratch.',
    steps: [
      {
        say: 'Open Priya Nair’s card',
        actions: [wait(700), waitFor(tenantRow(PRIYA)), tap(tenantRow(PRIYA)), waitFor(byText('Send Email', 'button'))],
      },
      {
        say: 'Tap Send Email',
        actions: [tap(byText('Send Email', 'button')), waitFor(modal), wait(500)],
      },
      {
        say: 'Pick Rent reminder',
        why: 'Or pick Write from scratch… to type your own.',
        actions: [pick(bySel('select', modal), 'rent_reminder', 'Rent reminder'), wait(500)],
      },
      {
        say: 'It’s already addressed to Priya',
        actions: [point(bySel('input[type="email"]', modal), 1400)],
      },
      {
        say: 'Read it over',
        why: 'Her $575 rate and unit are filled in. You can edit anything before it goes.',
        actions: [point(bySel('textarea', modal), 1800)],
      },
      {
        say: 'Tap Send',
        actions: [tap(sendInModal), wait(800)],
      },
      {
        say: 'Priya gets the email',
        actions: [note('Priya gets this email', 'Subject: Rent reminder: $575 due Monday. It reminds her rent for Desert Willow Villas #1207 is due by 10 AM and that Zelle and Venmo both work.', 'mail')],
      },
    ],
  },

  'email-everyone': {
    start: '/staff/tenants',
    outro: 'Every current tenant got the pest control notice with their own name on it. For anything that repeats, like the Sunday rent reminder, set it up once under Make it recurring.',
    steps: [
      {
        say: 'Tap Email All',
        why: 'It’s at the top of the Tenants page.',
        actions: [wait(700), tap(byText('Email All', 'button')), waitFor(modal), wait(500)],
      },
      {
        say: 'Type a subject',
        why: 'You can also pick a saved template from the list above.',
        actions: [type(bySel('input[placeholder="Subject"]', modal), 'Pest control Thursday')],
      },
      {
        say: 'Type the message',
        why: '{{name}} turns into each tenant’s first name.',
        actions: [type(bySel('textarea', modal), 'Hi {{name}}, pest control comes Thursday morning.')],
      },
      {
        say: 'Tap Send to all current tenants now',
        why: 'It asks if you’re sure. Tap OK.',
        actions: [tap(byText('Send to all current tenants now', 'button', { within: modal })), waitFor(byText('Sent to', 'p', { contains: true, within: modal }))],
      },
      {
        say: 'Every current tenant gets it',
        actions: [note('Every tenant gets this email', 'Each current tenant gets their own copy with their first name in it, so Kevin’s says Hi Kevin and Priya’s says Hi Priya. Anyone without an email on file gets skipped.', 'mail')],
      },
      {
        say: 'Check how many went out',
        actions: [point(byText('Sent to', 'p', { contains: true, within: modal }), 1600)],
      },
      {
        say: 'For repeat emails, use Make it recurring',
        why: 'The rent reminder already goes out every Sunday at 6 PM. Pick a template, a day and a time, then tap Schedule to add another.',
        actions: [point(byText('every Sunday at 6 PM', 'span', { contains: true, within: modal }), 2200)],
      },
    ],
  },

  'upload-document': {
    start: '/staff/tenants',
    outro: 'Once the file is picked, it saves to Priya’s card and also shows in the Documents vault under her name. Use this for anything you want to keep with a tenant: IDs, pet forms, signed papers.',
    steps: [
      {
        say: 'Open Priya Nair’s card',
        why: 'Say she sent over a pet form for her cat.',
        actions: [wait(700), waitFor(tenantRow(PRIYA)), tap(tenantRow(PRIYA)), waitFor(byText('+ Upload', 'label'))],
      },
      {
        say: 'Find the Documents box',
        why: 'Her signed rental agreement is already saved here.',
        actions: [point(rowWith('+ Upload', 'div.rounded-2xl'), 1800)],
      },
      {
        say: 'Tap + Upload',
        why: 'It’s at the top right of the Documents box.',
        actions: [point(byText('+ Upload', 'label'), 1600)],
      },
      {
        say: 'Pick the file',
        actions: [note('Pick the file', 'Here you’d choose the document from your computer. PDFs and photos both work.', 'file')],
      },
      {
        say: 'It saves on its own',
        actions: [note('It saves on its own', '+ Upload changes to Uploading… for a moment. Then the file shows in Priya’s Documents list with today’s date, and in the Documents vault under her name.', 'info')],
      },
      {
        say: 'Tap any saved file to open it',
        actions: [point(byText('Rental Agreement - Priya Nair', 'p', { contains: true }), 1800)],
      },
    ],
  },

  'find-document': {
    start: '/staff',
    outro: 'You found Kevin’s ID by his name and the pest control schedule by its file name. Every file uploaded on a tenant card lands here too.',
    steps: [
      {
        say: 'Tap More in the bottom bar',
        actions: [wait(700), tap(tab('More')), waitFor(byText('Documents', 'a'))],
      },
      {
        say: 'Tap Documents',
        why: 'This is the vault: every file for every tenant in one place.',
        actions: [tap(byText('Documents', 'a')), waitFor(bySel('input[placeholder="Search by tenant or file name…"]'))],
      },
      {
        say: 'Search a tenant’s name',
        actions: [type(bySel('input[placeholder="Search by tenant or file name…"]'), 'Kevin'), waitFor(byText('Photo ID - Kevin Osei.jpg', 'p'))],
      },
      {
        say: 'There’s everything for Kevin Osei',
        why: 'His signed agreement and his photo ID. Tap a file to open it.',
        actions: [point(rowWith('Photo ID - Kevin Osei.jpg', 'div.rounded-2xl'), 1800)],
      },
      {
        say: 'Or search part of a file name',
        actions: [type(bySel('input[placeholder="Search by tenant or file name…"]'), 'pest'), waitFor(byText('Pest control schedule', 'p', { contains: true }))],
      },
      {
        say: 'Found it',
        why: 'Files that don’t belong to one tenant say General.',
        actions: [point(rowWith('Pest control schedule', 'div.rounded-2xl'), 1800)],
      },
    ],
  },

  'tenant-notes': {
    start: '/staff/tenants',
    outro: 'Tyrone’s note is saved on his card, so anyone on staff who opens it sees it. Use it for anything worth remembering: promises, preferences, a heads-up for next week.',
    steps: [
      {
        say: 'Open Tyrone Bishop’s card',
        actions: [wait(700), waitFor(tenantRow(TYRONE)), tap(tenantRow(TYRONE)), waitFor(bySel('textarea'))],
      },
      {
        say: 'Find Notes near the bottom',
        actions: [point(bySel('textarea'), 1600)],
      },
      {
        say: 'Type your note',
        actions: [type(bySel('textarea'), 'Asked about a parking spot for his truck.'), waitFor(byText('Save notes', 'button'))],
      },
      {
        say: 'Tap Save notes',
        why: 'The button only shows up after you change something.',
        actions: [tap(byText('Save notes', 'button')), wait(800)],
      },
      {
        say: 'Saved',
        why: 'It’s there next time anyone opens Tyrone’s card.',
        actions: [point(bySel('textarea'), 1600)],
      },
    ],
  },

  'undo-payment': {
    start: '/staff/tenants',
    outro: 'The $250 is gone from Kevin’s ledger, the Rent board and the reports. If it belonged to someone else, record it again on the right card.',
    steps: [
      {
        say: 'Open Kevin Osei’s card',
        why: 'Say his $250 this week got entered by mistake.',
        actions: [wait(700), waitFor(tenantRow(KEVIN)), tap(tenantRow(KEVIN)), waitFor(rowWith('Partial, balance Friday', 'div'))],
      },
      {
        say: 'Find the payment in the Activity Log',
        why: 'Payments show the week, how they paid and the amount.',
        actions: [point(rowWith('Partial, balance Friday', 'div'), 1800)],
      },
      {
        say: 'Tap the little ✕ at the end of the row',
        why: 'It asks if you’re sure. Tap OK.',
        actions: [tap(bySel('button[title="Delete payment"]', rowWith('Partial, balance Friday', 'div'))), wait(900)],
      },
      {
        say: 'Done: the $250 is off the log',
        why: 'Kevin shows as owing his full $465 again for this week.',
        actions: [point(byText('Activity Log', 'p'), 1800)],
      },
    ],
  },
};
