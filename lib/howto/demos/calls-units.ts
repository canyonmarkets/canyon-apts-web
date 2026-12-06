// How-To demo scripts for this section. See lib/howto/engine.ts for the script language
// and lib/howto/demo-api.ts for the sample data.

import { type Script, tap, type, point, wait, waitFor, pick, note, byText, bySel, rowWith, modal, tab } from '../engine';

// ── Sample people and units (all from demo-api.ts) ──
const JORDAN = 'Jordan Price';     // b-demo-1, today's first call, Tempe 2BR
const ROSA = 'Rosa Delgado';       // b-308, Photos Sent
const KEISHA = 'Keisha Morgan';    // b-302, later today
const DARNELL = 'Darnell Hayes';   // b-307, called yesterday
const TASHA = 'Tasha Greene';      // w-401, waiting on Tempe
const MILL = 'Mill Ave & Broadway'; // u-102, Saguaro Flats, Tempe 2BR, $550/wk
const NEW_WL = 'Monique Carter';   // added during the waitlist demo (Mesa, so the blast still reaches 2)

// ── Dates typed into datetime-local / time inputs ──
const pad2 = (n: number) => String(n).padStart(2, '0');
function localDay(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
const FOLLOW_UP_AT = `${localDay(1)}T10:00`;
const XMAS_YEAR = (() => {
  const d = new Date();
  return d.getMonth() === 11 && d.getDate() > 23 ? d.getFullYear() + 1 : d.getFullYear();
})();
const BLOCK_FROM = `${XMAS_YEAR}-12-24T09:00`;
const BLOCK_TO = `${XMAS_YEAR}-12-25T17:00`;

// ── Finders used more than once ──
const unitTile = (title: string) => rowWith(title, 'div[role="button"]');
const sundayRow = rowWith('Sun', 'div.px-4.py-3');
const openMore = (label: string) => [tap(tab('More')), waitFor(byText(label, 'a'))];

export const callsUnits: Record<string, Script> = {
  // ─────────────────────────── Booking calls ───────────────────────────
  'todays-calls': {
    start: '/staff',
    outro: 'Jordan is marked Called and your note is saved on the booking. Do this for every call on Today, right after you hang up.',
    steps: [
      {
        say: 'Find today’s calls on the Today tab',
        why: 'They’re listed in time order with the bedrooms and city each person wants.',
        actions: [wait(700), waitFor(byText(JORDAN, 'p')), point(byText("Today's Calls", 'h2', { contains: true }), 1600)],
      },
      {
        say: 'Tap Jordan Price’s call',
        actions: [tap(byText(JORDAN, 'button', { contains: true })), waitFor(byText(JORDAN, 'h1'))],
      },
      {
        say: 'Read the Details before you dial',
        why: 'Party size, move-in date and pets are all here. Jordan has one small dog.',
        actions: [point(byText('One small dog', 'span'), 1800)],
      },
      {
        say: 'Tap the phone number to call',
        why: 'On your phone it opens the dialer.',
        actions: [point(bySel('a[href^="tel:"]'), 1400), note('Make the call', 'Here you’d talk with Jordan about the Tempe 2BR, the weekly price and their move-in date.', 'phone')],
      },
      {
        say: 'Tap Called under Pipeline Stage',
        why: 'That moves Jordan out of New so everyone knows you reached them.',
        actions: [tap(byText('Called', 'button')), waitFor(byText('Called', 'span'))],
      },
      {
        say: 'Open the Notes tab',
        actions: [tap(byText('Notes (1)', 'button')), waitFor(bySel('textarea'))],
      },
      {
        say: 'Type what you learned',
        why: 'Anyone who calls Jordan next will read this first.',
        actions: [type(bySel('textarea'), 'Starts a new job in Tempe on the 15th. Wants to see Saguaro Flats.')],
      },
      {
        say: 'Tap the send arrow to save it',
        actions: [tap(bySel('textarea + button')), waitFor(byText('Starts a new job in Tempe on the 15th. Wants to see Saguaro Flats.', 'p'))],
      },
    ],
  },

  pipeline: {
    start: '/staff',
    outro: 'Rosa moved to Following Up and Keisha now sits under No-shows. Update the stage after every conversation so the Bookings chips stay accurate.',
    steps: [
      {
        say: 'Tap Bookings in the bottom bar',
        why: 'The chips across the top filter people by stage.',
        actions: [wait(700), tap(tab('Bookings')), waitFor(byText('All stages', 'button'))],
      },
      {
        say: 'Tap the Photos Sent chip',
        why: 'It shows everyone at that stage, past calls included.',
        actions: [tap(byText('Photos Sent', 'button')), waitFor(byText(ROSA, 'p'))],
      },
      {
        say: 'Tap Rosa Delgado',
        actions: [tap(byText(ROSA, 'button', { contains: true })), waitFor(byText(ROSA, 'h1'))],
      },
      {
        say: 'Tap Following Up',
        why: 'Rosa has the photos and you’re waiting to hear back. The tag at the top changes right away.',
        actions: [tap(byText('Following Up', 'button')), waitFor(byText('Following Up', 'span'))],
      },
      {
        say: 'Go back to Bookings',
        actions: [tap(tab('Bookings')), waitFor(byText(KEISHA, 'p'))],
      },
      {
        say: 'Tap Keisha Morgan',
        why: 'Say Keisha didn’t pick up at her time.',
        actions: [tap(byText(KEISHA, 'button', { contains: true })), waitFor(byText(KEISHA, 'h1'))],
      },
      {
        say: 'Tap No-show',
        why: 'Tapped it by mistake? Tap it again to undo.',
        actions: [tap(byText('No-show', 'button')), waitFor(byText('tap to undo', 'button', { contains: true }))],
      },
      {
        say: 'Go back to Bookings',
        actions: [tap(tab('Bookings')), waitFor(byText('No-shows', 'button'))],
      },
      {
        say: 'Tap the No-shows chip',
        actions: [tap(byText('No-shows', 'button')), waitFor(byText('Brian Foster', 'p'))],
      },
      {
        say: 'Keisha is on the No-shows list',
        why: 'Brian Foster missed his call earlier this week. Both are worth one more try.',
        actions: [point(byText(KEISHA, 'button', { contains: true }), 1800)],
      },
    ],
  },

  'photo-recap': {
    start: '/staff',
    outro: 'Jordan got the Saguaro Flats photos by email, and the booking moved to Photos Sent by itself. Send a recap right after any call where someone liked a unit.',
    steps: [
      {
        say: 'Tap Bookings in the bottom bar',
        actions: [wait(700), tap(tab('Bookings')), waitFor(byText(JORDAN, 'p'))],
      },
      {
        say: 'Tap Jordan Price',
        actions: [tap(byText(JORDAN, 'button', { contains: true })), waitFor(byText(JORDAN, 'h1'))],
      },
      {
        say: 'Tap Send Photo Recap',
        actions: [tap(byText('Send Photo Recap', 'button')), waitFor(byText(MILL, 'p', { within: modal }))],
      },
      {
        say: 'Add a short personal note',
        why: 'It’s optional. It shows at the top of the email.',
        actions: [type(bySel('textarea', modal), 'This is the Saguaro Flats 2BR we talked about.')],
      },
      {
        say: 'The photos come from the unit',
        actions: [note('Where the photos come from', 'The email uses the photos saved on the unit in Inventory. If a unit has none yet, add them there before you send.', 'photo')],
      },
      {
        say: 'Tap Mill Ave & Broadway',
        why: 'That’s Saguaro Flats, the Tempe 2BR at $550/wk. Tapping it sends the email.',
        actions: [tap(byText(MILL, 'button', { contains: true, within: modal })), waitFor(byText('Recap Sent', 'button', { contains: true }))],
      },
      {
        say: 'The email goes out for you',
        actions: [note('Jordan gets the email', 'Subject line: Here Are the Photos From Our Call. Your note sits at the top, then the unit photos, the $550 weekly rate and the amenities. Jordan just replies to move forward.', 'mail')],
      },
      {
        say: 'Jordan is now Photos Sent',
        why: 'The stage changed on its own, and the button now reads Recap Sent.',
        actions: [point(byText('Photos Sent', 'span'), 1800)],
      },
    ],
  },

  'follow-up': {
    start: '/staff',
    outro: 'Darnell’s reminder is set for tomorrow at 10 AM. When that time comes he shows up under Follow-Ups Due on Today, with a Call button.',
    steps: [
      {
        say: 'Tap Bookings in the bottom bar',
        actions: [wait(700), tap(tab('Bookings')), waitFor(byText(JORDAN, 'p'))],
      },
      {
        say: 'Tap All',
        why: 'Upcoming only shows calls from today on. Darnell’s was yesterday.',
        actions: [tap(byText('All', 'button')), waitFor(byText(DARNELL, 'p'))],
      },
      {
        say: 'Tap Darnell Hayes',
        why: 'He wanted to think it over. You’ll call him back.',
        actions: [tap(byText(DARNELL, 'button', { contains: true })), waitFor(byText(DARNELL, 'h1'))],
      },
      {
        say: 'Tap Follow-up',
        actions: [tap(byText('Follow-up', 'button')), waitFor(bySel('input[type="datetime-local"]'))],
      },
      {
        say: 'Pick tomorrow at 10:00 AM',
        actions: [type(bySel('input[type="datetime-local"]'), FOLLOW_UP_AT)],
      },
      {
        say: 'Tap Schedule Follow-up',
        actions: [tap(byText('Schedule Follow-up', 'button')), wait(700)],
      },
      {
        say: 'Tap Today in the bottom bar',
        actions: [tap(tab('Today')), waitFor(byText('Follow-Ups Due', 'h2'))],
      },
      {
        say: 'Due reminders land here',
        why: 'Travis Cole’s is due now. Darnell’s will show up the same way tomorrow.',
        actions: [point(rowWith('Travis Cole', 'div.rounded-2xl'), 2000)],
      },
    ],
  },

  waitlist: {
    start: '/staff',
    outro: 'Monique is on the list for Mesa, and Tasha and Omar both got the Saguaro Flats email. Blast the waitlist any time a unit opens up.',
    steps: [
      {
        say: 'Tap More, then Waitlist',
        actions: [wait(700), ...openMore('Waitlist'), tap(byText('Waitlist', 'a')), waitFor(byText(TASHA, 'p'))],
      },
      {
        say: 'Tap Add',
        why: 'Use it for someone who called in or messaged on Facebook.',
        actions: [tap(byText('Add', 'button')), waitFor(byText('Add to Waitlist', 'button', { within: modal }))],
      },
      {
        say: 'Type their name, phone and email',
        why: 'The email matters most. It’s where the Blast goes.',
        actions: [
          type(bySel('input[placeholder="Full name"]', modal), NEW_WL),
          type(bySel('input[type="tel"]', modal), '602-555-0167'),
          type(bySel('input[type="email"]', modal), 'monique.carter@example.com'),
        ],
      },
      {
        say: 'Pick Mesa and 2 Bedrooms',
        actions: [pick(bySel('select', modal), 'mesa', 'Mesa'), pick(bySel('select:nth-of-type(2)', modal), '2', '2 Bedrooms')],
      },
      {
        say: 'Tap Waiting on their city',
        why: 'Monique wants Mesa and we have nothing open there.',
        actions: [tap(byText('Waiting on their city', 'button', { within: modal }))],
      },
      {
        say: 'Tap Add to Waitlist',
        actions: [tap(byText('Add to Waitlist', 'button', { within: modal })), waitFor(byText(NEW_WL, 'p'))],
      },
      {
        say: 'A unit just opened. Tap Blast',
        actions: [tap(byText('Blast', 'button')), waitFor(byText(MILL, 'p', { within: modal }))],
      },
      {
        say: 'Tap Mill Ave & Broadway',
        why: 'Everyone waiting on Tempe, plus anyone who needs a Tempe 2BR, gets an email.',
        actions: [tap(byText(MILL, 'button', { contains: true, within: modal })), waitFor(byText('Sent to 2 of 2 matching contacts.', 'div', { within: modal }))],
      },
      {
        say: 'Two people matched',
        actions: [note('What they get', 'Tasha Greene and Omar Haddad each get an email saying a 2BR in Tempe just opened, with the unit photos, the $550 weekly price and a link to book a call.', 'mail')],
      },
      {
        say: 'Close it and check the list',
        why: 'Tasha now shows Contacted, so nobody gets the same opening twice.',
        actions: [tap(bySel('div.border-b button', modal)), point(rowWith(TASHA, 'div.rounded-2xl'), 2000)],
      },
    ],
  },

  // ─────────────────────────── Units & schedule ───────────────────────────
  'unit-status': {
    start: '/staff',
    outro: 'One tap moves a unit between Available Now and Taken, and the public Available Now page follows along. Use the unit editor when it opens on a future date.',
    steps: [
      {
        say: 'Tap More, then Inventory',
        actions: [wait(700), ...openMore('Inventory'), tap(byText('Inventory', 'a')), waitFor(byText(MILL, 'p'))],
      },
      {
        say: 'Check the Available Now group',
        why: 'Units here and under Available on Date are what the public sees on the website.',
        actions: [point(byText('Available Now', 'h2', { contains: true }), 1800)],
      },
      {
        say: 'Tap Mark Taken on Mill Ave & Broadway',
        why: 'Saguaro Flats just got rented.',
        actions: [tap(byText('Mark Taken', 'button', { within: unitTile(MILL) })), waitFor(byText('Mark Open', 'button', { within: unitTile(MILL) }))],
      },
      {
        say: 'It moved down to Taken',
        why: 'Its photos and details stay saved for next time.',
        actions: [point(unitTile(MILL), 1800)],
      },
      {
        say: 'Tap Mark Open to put it back',
        why: 'Same button, other way. Use it when a tenant moves out.',
        actions: [tap(byText('Mark Open', 'button', { within: unitTile(MILL) })), waitFor(byText('Mark Taken', 'button', { within: unitTile(MILL) }))],
      },
      {
        say: 'Opening on a later date?',
        why: 'Tap the unit and pick Avail. On, like Val Vista & Baseline here.',
        actions: [point(unitTile('Val Vista & Baseline'), 2000)],
      },
    ],
  },

  'edit-unit': {
    start: '/staff',
    outro: 'Saguaro Flats now shows $565/wk and the new door code is saved. Open a unit any time its price, photos or code change.',
    steps: [
      {
        say: 'Tap More, then Inventory',
        actions: [wait(700), ...openMore('Inventory'), tap(byText('Inventory', 'a')), waitFor(byText(MILL, 'p'))],
      },
      {
        say: 'Tap Mill Ave & Broadway',
        why: 'Tap the name. The button on the right only flips it to Taken.',
        actions: [tap(byText(MILL, 'p')), waitFor(bySel('input[placeholder="4482"]'))],
      },
      {
        say: 'Change the price to 565',
        why: 'It’s the $/wk box. The website and recap emails use it.',
        actions: [type(bySel('input[type="number"]'), '565')],
      },
      {
        say: 'Type the new door code: 7719',
        why: 'Staff only. It never shows on the website.',
        actions: [type(bySel('input[placeholder="4482"]'), '7719')],
      },
      {
        say: 'Photos are at the bottom',
        why: 'The first photo is the one on the Inventory list.',
        actions: [point(byText('Add photos', 'span'), 1600)],
      },
      {
        say: 'Tap Add photos to add more',
        actions: [note('Pick the photos', 'Here you’d choose the unit photos from your computer. You can pick several at once and they upload in filename order.', 'photo')],
      },
      {
        say: 'Tap Save Changes',
        actions: [tap(byText('Save Changes', 'button')), wait(900)],
      },
      {
        say: 'Go back to Inventory',
        actions: [tap(byText('Inventory', 'button')), waitFor(byText('$565/wk', 'p'))],
      },
      {
        say: 'The new price is live',
        actions: [point(unitTile(MILL), 1800)],
      },
    ],
  },

  'call-hours': {
    start: '/staff',
    outro: 'Sundays now take calls from 10 AM to 2 PM. People booking on the website only see open times inside these hours.',
    steps: [
      {
        say: 'Tap More, then Schedule',
        actions: [wait(700), ...openMore('Schedule'), tap(byText('Schedule', 'a')), waitFor(byText('Sun', 'span'))],
      },
      {
        say: 'This is your week',
        why: 'Each day has its own hours. Days switched off get no calls at all.',
        actions: [point(byText('Weekly Availability', 'h2'), 1800)],
      },
      {
        say: 'Switch Sunday on',
        why: 'Tap the gray switch next to Sun.',
        actions: [tap(bySel('button', sundayRow)), waitFor(bySel('input[type="time"]', sundayRow))],
      },
      {
        say: 'Set Sunday from 10:00 AM',
        actions: [type(bySel('input[type="time"]', sundayRow), '10:00')],
      },
      {
        say: 'Set it to end at 2:00 PM',
        actions: [type(bySel('input[type="time"]:last-of-type', sundayRow), '14:00')],
      },
      {
        say: 'Tap Save Hours',
        why: 'Nothing changes on the website until you save.',
        actions: [tap(byText('Save Hours', 'button')), wait(900)],
      },
      {
        say: 'Sunday is open for calls',
        actions: [point(sundayRow, 1800)],
      },
    ],
  },

  'block-time': {
    start: '/staff',
    outro: 'Christmas Eve morning through Christmas Day is blocked, so nobody can book a call then. Add a block for any vacation or appointment.',
    steps: [
      {
        say: 'Tap More, then Schedule',
        actions: [wait(700), ...openMore('Schedule'), tap(byText('Schedule', 'a')), waitFor(byText('Block off time', 'button'))],
      },
      {
        say: 'Blocks sit under Time Blocks',
        why: 'There’s already one for a unit walkthrough in Gilbert.',
        actions: [point(rowWith('Unit turnover walkthrough in Gilbert', 'div.rounded-2xl'), 1800)],
      },
      {
        say: 'Tap Block off time',
        actions: [tap(byText('Block off time', 'button')), waitFor(bySel('input[type="datetime-local"]'))],
      },
      {
        say: 'Set From to Dec 24, 9:00 AM',
        actions: [type(bySel('input[type="datetime-local"]'), BLOCK_FROM)],
      },
      {
        say: 'Set To to Dec 25, 5:00 PM',
        actions: [type(bySel('div.grid > div:nth-child(2) input[type="datetime-local"]'), BLOCK_TO)],
      },
      {
        say: 'Add a reason',
        why: 'Optional, but it tells everyone why the calendar is closed.',
        actions: [type(bySel('input[placeholder="Reason (optional)"]'), 'Christmas break')],
      },
      {
        say: 'Tap Add Block',
        actions: [tap(byText('Add Block', 'button')), waitFor(byText('Christmas break', 'p'))],
      },
      {
        say: 'The block is in',
        why: 'Tap the trash can on a block if plans change.',
        actions: [point(rowWith('Christmas break', 'div.rounded-2xl'), 1800)],
      },
    ],
  },
};
