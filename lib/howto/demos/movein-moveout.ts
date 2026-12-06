// How-To demo scripts for this section. See lib/howto/engine.ts for the script language
// and lib/howto/demo-api.ts for the sample data.
//
// Sample people: Alicia & Daniel Moreno (t-demo-new, app fee + hold paid), Jasmine Ortiz
// (t-move-1, nothing paid yet), Brenda Castillo (t-107), Rachel Kim (t-move-2, gave notice
// four days ago, Ironwood Place #7 = u-move-1).

import { type Script, tap, type, point, wait, waitFor, pick, note, byText, bySel, rowWith, modal } from '../engine';

const ALICIA = 'Alicia Moreno';
const JASMINE = 'Jasmine Ortiz';
const BRENDA = 'Brenda Castillo';
const RACHEL = 'Rachel Kim';

/** A tenant's row on the Tenants list (the whole row is one button). */
const tenantRow = (name: string) => rowWith(name, 'button');
const recordPayment = byText('Record Payment', 'button');
const moveOutHeading = byText('Move-out', 'p');

export const moveinMoveout: Record<string, Script> = {
  'new-tenant': {
    start: '/staff/tenants',
    outro: 'Tasha’s on the Tenants list now, in Saguaro Flats #108 at $550 a week. Add someone as soon as they say yes on a booking call, so their fees have somewhere to land.',
    steps: [
      {
        say: 'Tap New Tenant',
        why: 'It’s at the top of the Tenants list.',
        actions: [wait(700), tap(byText('New Tenant', 'button')), waitFor(byText('Create Tenant', 'button'))],
      },
      {
        say: 'Type their full name',
        why: 'If they had a booking call, their name pops up as you type. Tap it and the phone and email fill in.',
        actions: [type(bySel('input[placeholder="First and last name"]'), 'Tasha Greene')],
      },
      {
        say: 'Add their phone',
        actions: [type(bySel('input[type="tel"]'), '602-555-0188')],
      },
      {
        say: 'Pick the unit',
        why: 'Saguaro Flats #108 is the open Tempe 2BR.',
        actions: [pick(bySel('select'), 'u-102', 'Saguaro Flats #108 · 2BR · Tempe')],
      },
      {
        say: 'Type the weekly rate',
        why: 'Use the rate you agreed on the call. This unit lists at $550.',
        actions: [type(bySel('input[placeholder="525"]'), '550')],
      },
      {
        say: 'Set the move-in date if you know it',
        why: 'Leave it blank if they haven’t picked a day. The deposit starts at $500.',
        actions: [point(bySel('input[type="date"]'), 1800)],
      },
      {
        say: 'Tap Create Tenant',
        actions: [tap(byText('Create Tenant', 'button')), waitFor(byText('Tasha Greene', 'h1'))],
      },
      {
        say: 'This is Tasha’s tenant card',
        why: 'Nothing’s paid yet. Next you’ll record the $25 app fee and the $200 hold here.',
        actions: [point(byText('App fee not paid yet', 'span'), 2000)],
      },
    ],
  },

  'app-fee-hold': {
    start: '/staff/tenants',
    outro: 'Jasmine’s $25 app fee and $200 hold are on her ledger, and the agreement wizard will show both as paid. Record them the day the money lands, even if move-in is a week out.',
    steps: [
      {
        say: 'Open Jasmine Ortiz',
        why: 'She signed up yesterday and just sent her app fee and hold.',
        actions: [wait(700), tap(tenantRow(JASMINE)), waitFor(recordPayment)],
      },
      {
        say: 'See what’s still owed',
        why: 'Both tags are gray, so nothing’s in yet.',
        actions: [point(byText('App fee not paid yet', 'span'), 1800)],
      },
      {
        say: 'Tap Record Payment',
        actions: [tap(recordPayment), waitFor(modal)],
      },
      {
        say: 'Tap App fee',
        why: 'The amount switches to $25.',
        actions: [tap(byText('App fee', 'button', { within: modal })), wait(400)],
      },
      {
        say: 'Pick how she paid',
        why: 'Zelle, Venmo, Cash or CashApp.',
        actions: [tap(byText('Zelle', 'button', { within: modal })), wait(300)],
      },
      {
        say: 'Tap Record $25',
        actions: [tap(byText('Record $25', 'button', { within: modal })), waitFor(byText('App fee paid', 'span', { contains: true }))],
      },
      {
        say: 'Now the hold. Tap Record Payment again',
        actions: [tap(recordPayment), waitFor(modal)],
      },
      {
        say: 'Tap Deposit',
        why: 'The $200 hold goes in as a deposit payment. It counts toward her $500 deposit.',
        actions: [tap(byText('Deposit', 'button', { within: modal })), wait(400)],
      },
      {
        say: 'Tap Record $200',
        why: 'Paid by is already on Zelle.',
        actions: [tap(byText('Record $200', 'button', { within: modal })), waitFor(byText('Hold/deposit paid', 'span', { contains: true }))],
      },
      {
        say: 'Both tags are green now',
        why: 'The Deposit bar reads $200 of $500. Record the other $300 as Deposit when it comes in.',
        actions: [point(byText('Hold/deposit paid', 'span', { contains: true }), 2000)],
      },
    ],
  },

  'send-agreement': {
    start: '/staff/tenants',
    outro: 'The Morenos have their signing link, and the send shows in their Activity Log. Once both sign, the PDF files itself and you get an email, so there’s nothing to chase.',
    steps: [
      {
        say: 'Open Alicia Moreno',
        why: 'She and Daniel are moving into Ocotillo Court #3.',
        actions: [wait(700), tap(tenantRow(ALICIA)), waitFor(byText('Send Rental Agreement', 'button', { contains: true }))],
      },
      {
        say: 'Tap Send Rental Agreement',
        actions: [tap(byText('Send Rental Agreement', 'button', { contains: true })), waitFor(byText('Write it for me', 'button', { within: modal }))],
      },
      {
        say: 'Check the address and guests',
        why: 'It fills in the unit’s street address, plus Alicia and Daniel with their emails.',
        actions: [point(bySel('input', modal), 2000)],
      },
      {
        say: 'Tap Write it for me',
        why: 'It writes the special terms from the numbers: what’s paid already and what’s due at move-in. Read it over.',
        actions: [tap(byText('Write it for me', 'button', { within: modal })), wait(700), point(bySel('textarea', modal), 1600)],
      },
      {
        say: 'Pick who gets the link',
        why: 'Alicia and Daniel are both checked. Each adult signs on the same link.',
        actions: [point(byText('Daniel Moreno', 'label', { contains: true, within: modal }), 1800)],
      },
      {
        say: 'Tap Send for signature',
        why: 'Want a last look first? Preview the PDF first opens the finished agreement.',
        actions: [tap(byText('Send for signature', 'button', { contains: true, within: modal })), waitFor(byText('Agreement created', 'p', { contains: true, within: modal }))],
      },
      {
        say: 'The Morenos get an email',
        actions: [note('The signing link goes out', 'Alicia and Daniel each get an email with the link. You can also text them the link shown on screen.', 'mail')],
      },
      {
        say: 'They sign on their phones',
        actions: [note('They sign on their phone', 'They open the link, read the agreement and sign with a finger. Then they snap a photo of their ID and a quick selfie.', 'sign')],
      },
      {
        say: 'Tap Done',
        actions: [tap(byText('Done', 'button', { within: modal })), waitFor(byText('Rental agreement sent', 'span', { contains: true }))],
      },
      {
        say: 'Watch for the signed copy',
        actions: [note('After they sign', 'A Signed line shows up in the Activity Log, the signed PDF lands in Documents, and you get an email.', 'file')],
      },
    ],
  },

  'move-in-charges': {
    start: '/staff/tenants',
    outro: 'The Morenos’ $545 prorate and $78 buffer day are on their ledger as cash. Do this on move-in day, when they get the keys.',
    steps: [
      {
        say: 'Open Alicia Moreno',
        why: 'The Morenos moved in Monday.',
        actions: [wait(700), tap(tenantRow(ALICIA)), waitFor(byText('Record Move-In Charges', 'button'))],
      },
      {
        say: 'Check what’s already paid',
        why: 'Their $25 app fee and $200 hold came in before move-in.',
        actions: [point(byText('App fee paid', 'span', { contains: true }), 1800)],
      },
      {
        say: 'Tap Record Move-In Charges',
        actions: [tap(byText('Record Move-In Charges', 'button')), waitFor(modal)],
      },
      {
        say: 'Paid items start unchecked',
        why: 'The app fee and hold are already on the ledger, so they’re left off.',
        actions: [point(rowWith('Application fee', 'div.rounded-xl'), 1800)],
      },
      {
        say: 'Check the prorated days',
        why: 'Move-in day through Sunday: 7 days at $78 comes to $545. Tap − or + if the days are off.',
        actions: [point(bySel('div.rounded-lg', rowWith('Prorated days', 'div.rounded-xl')), 2000)],
      },
      {
        say: 'The buffer day is $78',
        why: 'That’s the prepaid extra night, 1/7 of their $545 rate.',
        actions: [point(rowWith('Buffer day', 'div.rounded-xl'), 1800)],
      },
      {
        say: 'Pick how they paid',
        why: 'New folks often pay this part in cash.',
        actions: [tap(byText('Cash', 'button', { within: modal })), wait(300)],
      },
      {
        say: 'Tap Record move-in, $623',
        actions: [tap(byText('Record move-in', 'button', { contains: true, within: modal })), waitFor(byText('Prorate', 'span'))],
      },
      {
        say: 'Both charges are in the Activity Log',
        why: 'The Record Move-In Charges button goes away once they’re in.',
        actions: [point(byText('Buffer day', 'span'), 2000)],
      },
    ],
  },

  'add-person': {
    start: '/staff/tenants',
    outro: 'Marco’s on Brenda’s tenancy now, and he’ll show up as a guest when you send the rental agreement. Add people as soon as you know who’s staying.',
    steps: [
      {
        say: 'Open Brenda Castillo',
        actions: [wait(700), tap(tenantRow(BRENDA)), waitFor(byText('Add person staying', 'button'))],
      },
      {
        say: 'Tap Add person staying',
        why: 'It’s under her name. Use it for any other adult living there.',
        actions: [tap(byText('Add person staying', 'button')), waitFor(bySel('input[placeholder="Name"]'))],
      },
      {
        say: 'Type their name',
        actions: [type(bySel('input[placeholder="Name"]'), 'Marco Castillo')],
      },
      {
        say: 'Add a phone if you have it',
        why: 'Phone and email are optional. Add an email if he’ll sign the agreement.',
        actions: [type(bySel('input[placeholder="Phone (optional)"]'), '602-555-0190')],
      },
      {
        say: 'Tap Add person',
        actions: [tap(byText('Add person', 'button')), waitFor(byText('Marco Castillo', 'p', { contains: true }))],
      },
      {
        say: 'Marco’s on the card',
        why: 'Brenda keeps the PRIMARY tag. The X on Marco’s row takes him off later.',
        actions: [point(byText('Marco Castillo', 'p', { contains: true }), 2000)],
      },
    ],
  },

  'notice': {
    start: '/staff/tenants',
    outro: 'Brenda’s notice is stamped with today’s date and time. When she moves out, check that 72 hours passed before you mark her deposit Returned.',
    steps: [
      {
        say: 'Open Brenda Castillo',
        actions: [wait(700), tap(tenantRow(BRENDA)), waitFor(moveOutHeading)],
      },
      {
        say: 'She tells you she’s leaving',
        actions: [note('Brenda gives notice', 'Usually a text or a call saying when she’ll be out. Record it right away, since the time you tap is the time that counts.', 'phone')],
      },
      {
        say: 'Find Move-out at the bottom',
        actions: [point(moveOutHeading, 1600)],
      },
      {
        say: 'Tap Record notice of vacancy',
        actions: [tap(byText('Record notice of vacancy', 'button', { contains: true })), waitFor(byText('Notice given', 'span', { contains: true }))],
      },
      {
        say: 'The 72-hour clock is running',
        why: 'To get her $500 deposit back she needs 72 hours between now and move-out, plus a 4-week stay.',
        actions: [point(byText('Notice given', 'span', { contains: true }), 2000)],
      },
      {
        say: 'It’s in the Activity Log too',
        actions: [point(byText('Notice', 'span'), 1800)],
      },
      {
        say: 'Tapped it by mistake? Use undo',
        why: 'It clears the notice as if it was never recorded.',
        actions: [point(byText('undo', 'button', { contains: true }), 1600)],
      },
    ],
  },

  'move-out': {
    start: '/staff/tenants',
    outro: 'Rachel moved to the Moved Out list with her deposit marked Returned, and Ironwood Place #7 is Available again. Do this the day they leave.',
    steps: [
      {
        say: 'Open Rachel Kim',
        why: 'She’s leaving Ironwood Place #7 today.',
        actions: [wait(700), tap(tenantRow(RACHEL)), waitFor(moveOutHeading)],
      },
      {
        say: 'Check her notice',
        why: 'She gave notice four days ago, so the 72 hours are covered.',
        actions: [point(byText('Notice given', 'span', { contains: true }), 2000)],
      },
      {
        say: 'Tap Mark moved out…',
        actions: [tap(byText('Mark moved out', 'button', { contains: true })), waitFor(byText('Confirm move-out', 'button'))],
      },
      {
        say: 'Read the red box',
        why: 'It ends her stay as of today and puts the unit back on the market.',
        actions: [point(byText('flips the unit back to', 'p', { contains: true }), 2000)],
      },
      {
        say: 'Tap Confirm move-out',
        actions: [tap(byText('Confirm move-out', 'button')), waitFor(byText('Moved out', 'span', { contains: true }))],
      },
      {
        say: 'Decide on the deposit',
        why: 'She gave notice and stayed over 4 weeks, so the $500 goes back. Tap Kept (default) if someone skips notice.',
        actions: [tap(byText('Returned', 'button')), wait(800)],
      },
      {
        say: 'Tap Edit unit',
        actions: [tap(byText('Edit unit', 'button')), waitFor(byText('Avail. On', 'button'))],
      },
      {
        say: 'The unit is open again',
        why: 'Ironwood Place #7 flipped to Available by itself.',
        actions: [point(byText('Available', 'button'), 2000)],
      },
    ],
  },

  'never-moved-in': {
    start: '/staff/tenants',
    outro: 'The Morenos moved to the Moved Out list with the deposit marked Kept, and Reports counts the $225 as forfeited by a no-show. Use this when someone paid to hold a unit and never showed.',
    steps: [
      {
        say: 'Open Alicia Moreno',
        why: 'Say the Morenos never showed up. Their $25 app fee and $200 hold are already in.',
        actions: [wait(700), tap(tenantRow(ALICIA)), waitFor(moveOutHeading)],
      },
      {
        say: 'Tap Mark moved out…',
        why: 'It’s in the Move-out box at the bottom.',
        actions: [tap(byText('Mark moved out', 'button', { contains: true })), waitFor(byText('Never moved in', 'button', { contains: true }))],
      },
      {
        say: 'Read the red box',
        why: 'Ocotillo Court #3 goes back to Available.',
        actions: [point(byText('flips the unit back to', 'p', { contains: true }), 1800)],
      },
      {
        say: 'Tap Never moved in, keep $225',
        why: 'Skip Confirm move-out. This one keeps the fees as income and marks the deposit Kept.',
        actions: [tap(byText('Never moved in', 'button', { contains: true })), waitFor(byText('Moved out', 'span', { contains: true }))],
      },
      {
        say: 'The deposit shows Kept',
        actions: [point(byText('Kept (default)', 'button'), 1800)],
      },
      {
        say: 'A note explains it',
        why: 'Notes now say they never moved in and what was forfeited.',
        actions: [point(bySel('textarea'), 2000)],
      },
    ],
  },
};
