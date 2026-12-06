// How-To demo scripts for this section. See lib/howto/engine.ts for the script language
// and lib/howto/demo-api.ts for the sample data.

import { type Script, type Finder, tap, type, point, pick, wait, waitFor, note, byText, bySel, rowWith, modal, tab } from '../engine';

const MARCUS = 'Marcus Reed';   // t-demo-due: $495/wk, owes this week, paid late four weeks ago
const KEVIN = 'Kevin Osei';     // t-106: $465/wk, paid $250 Monday, $215 left

const row = (name: string) => rowWith(name, 'div.rounded-2xl');
/** The More sheet that pops up over the bottom bar. */
const MORE_SHEET = bySel('div.cg-pop.grid');
/** The search panel lives in the top bar. */
const HEADER = bySel('header');
/** Rent page week arrows: icon-only buttons on either side of "This week", right after the Rent heading. */
const PREV_WEEK = bySel('h1 + div > button:first-child');
/** The dark "Collected this week" card on the Rent page. */
const COLLECTED = bySel('div.bg-iron-900.rounded-2xl');
/** Resolves once no pop-up is open (the email modal closes itself after a send). */
const modalClosed: Finder = doc => (modal(doc) ? null : doc.body);
/** Label wrapping a PIN field; the label's own text is exact ("New PIN" vs "New PIN again"). */
const pinField = (label: string) => bySel('input', byText(label, 'label'));

export const startMonday: Record<string, Script> = {
  'find-your-way': {
    start: '/staff',
    outro: 'Four tabs cover the daily work and More holds the rest. If you can’t find something, check More first, then use the search up top.',
    steps: [
      {
        say: 'This is Today',
        why: 'Your calls for the day, follow-ups that are due, and the hottest leads.',
        actions: [wait(700), point(tab('Today'), 1800)],
      },
      {
        say: 'Bookings has every call',
        why: 'Each booked call and where that person stands, from first call to move-in.',
        actions: [point(tab('Bookings'), 1800)],
      },
      {
        say: 'Tenants is everyone living with us',
        why: 'Tap a name to see their payments, emails and documents.',
        actions: [point(tab('Tenants'), 1800)],
      },
      {
        say: 'Rent is the Monday board',
        why: 'Who’s paid this week and who still owes.',
        actions: [point(tab('Rent'), 1800)],
      },
      {
        say: 'Tap More for everything else',
        actions: [tap(tab('More')), waitFor(byText('Inventory', 'a', { within: MORE_SHEET }))],
      },
      {
        say: 'Inventory and Waitlist',
        why: 'Inventory is every unit and whether it’s open. Waitlist is people waiting on a city, a size or a date.',
        actions: [point(byText('Inventory', 'a', { within: MORE_SHEET }), 1400), point(byText('Waitlist', 'a', { within: MORE_SHEET }), 1400)],
      },
      {
        say: 'Schedule sets your call hours',
        why: 'It controls when people can book a call with you.',
        actions: [point(byText('Schedule', 'a', { within: MORE_SHEET }), 1800)],
      },
      {
        say: 'Stats, Reports and Documents',
        why: 'Stats and Reports are the numbers. Documents holds every signed agreement and ID on file.',
        actions: [
          point(byText('Stats', 'a', { within: MORE_SHEET }), 1100),
          point(byText('Reports', 'a', { within: MORE_SHEET }), 1100),
          point(byText('Documents', 'a', { within: MORE_SHEET }), 1100),
        ],
      },
      {
        say: 'How-To brings you back here',
        why: 'Come back any time you forget how something works.',
        actions: [point(byText('How-To', 'a', { within: MORE_SHEET }), 1800)],
      },
    ],
  },

  'search-anyone': {
    start: '/staff',
    outro: 'You found Rosa by her phone number and opened Kevin’s page by his name. Use search whenever someone calls or texts and you don’t know where they are in the app.',
    steps: [
      {
        say: 'Tap the magnifying glass up top',
        why: 'Search works from any screen.',
        actions: [wait(700), tap(bySel('button[aria-label="Search people"]')), waitFor(bySel('input', HEADER))],
      },
      {
        say: 'Type part of a phone number',
        why: 'A caller you don’t recognize? The last four digits are enough.',
        actions: [type(bySel('input', HEADER), '0135'), waitFor(byText('Rosa Delgado', 'p', { within: HEADER }))],
      },
      {
        say: 'That’s Rosa Delgado, a caller',
        why: 'The tag shows where her call stands. Tapping her opens her booking.',
        actions: [point(byText('Rosa Delgado', 'button', { contains: true, within: HEADER }), 2000)],
      },
      {
        say: 'Now search a name',
        why: 'First name, last name or email all work.',
        actions: [type(bySel('input', HEADER), 'Kevin'), waitFor(byText(KEVIN, 'p', { within: HEADER }))],
      },
      {
        say: 'Kevin shows up as a Tenant',
        why: 'His unit and weekly rate are right on the result.',
        actions: [point(byText(KEVIN, 'button', { contains: true, within: HEADER }), 1800)],
      },
      {
        say: 'Tap Kevin to open his page',
        actions: [tap(byText(KEVIN, 'button', { contains: true, within: HEADER })), waitFor(byText('Record Payment', 'button'))],
      },
      {
        say: 'Everything about Kevin is here',
        why: 'Payments, emails and his activity log, all on one page.',
        actions: [point(byText('Record Payment', 'button'), 1800)],
      },
    ],
  },

  'change-pin': {
    start: '/staff',
    outro: 'The new PIN is saved for everyone on staff. Phones that are already signed in stay signed in, so you only need it on a new device or after someone signs out.',
    steps: [
      {
        say: 'Tap PIN in the top bar',
        why: 'There’s one PIN for the whole team.',
        actions: [wait(700), tap(byText('PIN', 'a')), waitFor(byText('Change PIN', 'h1'))],
      },
      {
        say: 'Type the current PIN',
        why: 'This is a practice screen, so use 1234.',
        actions: [type(pinField('Current PIN'), '1234')],
      },
      {
        say: 'Type the new PIN',
        why: 'Four to eight digits.',
        actions: [type(pinField('New PIN'), '2468')],
      },
      {
        say: 'Type it once more',
        why: 'Both new PINs have to match.',
        actions: [type(pinField('New PIN again'), '2468')],
      },
      {
        say: 'Tap Save new PIN',
        actions: [tap(byText('Save new PIN', 'button')), waitFor(byText('PIN changed', 'p'))],
      },
      {
        say: 'Tell the rest of the team',
        why: 'Everyone uses the same PIN, so send it to them yourself.',
        actions: [point(byText('PIN changed', 'p'), 1800)],
      },
      {
        say: 'Sign out is right next to PIN',
        why: 'Use it on a shared or borrowed phone. You’ll need the PIN to get back in.',
        actions: [point(byText('Sign out', 'button'), 2000)],
      },
    ],
  },

  'partial-rent': {
    start: '/staff',
    outro: 'Marcus stays on the board with $245 LEFT until the rest comes in. When it does, tap Record again and enter the $245.',
    steps: [
      {
        say: 'Tap Rent in the bottom bar',
        actions: [wait(700), tap(tab('Rent')), waitFor(byText(MARCUS, 'p'))],
      },
      {
        say: 'Tap Record on Marcus’s row',
        why: 'Marcus owes $495 but only sent $250.',
        actions: [tap(byText('Record', 'button', { within: row(MARCUS) })), waitFor(modal)],
      },
      {
        say: 'Change the amount to 250',
        why: 'Always enter what actually came in.',
        actions: [type(bySel('input[type="number"]', modal), '250'), wait(400)],
      },
      {
        say: 'Check the yellow line',
        why: 'It tells you how much will still be owed. Here it’s $245.',
        actions: [point(byText('Partial payment', 'p', { contains: true, within: modal }), 2000)],
      },
      {
        say: 'Pick how he paid',
        actions: [tap(byText('Zelle', 'button', { within: modal })), wait(400)],
      },
      {
        say: 'Tap Record $250',
        actions: [tap(byText('Record $250', 'button', { within: modal })), waitFor(byText('$245 LEFT', 'span', { within: row(MARCUS) }))],
      },
      {
        say: 'Marcus now shows $245 LEFT',
        why: 'He stays near the top of the list until he’s paid in full.',
        actions: [point(row(MARCUS), 1800)],
      },
      {
        say: 'Kevin is in the same spot',
        why: 'He paid $250 of his $465 on Monday, so he shows $215 LEFT.',
        actions: [point(row(KEVIN), 1800)],
      },
    ],
  },

  'late-rent': {
    start: '/staff',
    outro: 'One save logged Marcus’s $495 rent and the $50 late fee, and his row now says PAID LATE. Use this any time rent shows up after Monday at 10 AM.',
    steps: [
      {
        say: 'Tap Rent in the bottom bar',
        actions: [wait(700), tap(tab('Rent')), waitFor(byText(MARCUS, 'p'))],
      },
      {
        say: 'Tap Record on Marcus’s row',
        why: 'Say his $495 came in Monday afternoon, after the 10 AM deadline.',
        actions: [tap(byText('Record', 'button', { within: row(MARCUS) })), waitFor(modal)],
      },
      {
        say: 'Leave the amount at 495',
        why: 'This box is the rent only. The fee gets added separately.',
        actions: [type(bySel('input[type="number"]', modal), '495'), wait(400)],
      },
      {
        say: 'Pick how he paid',
        actions: [tap(byText('Venmo', 'button', { within: modal })), wait(400)],
      },
      {
        say: 'Tick “Also record the $50 late fee”',
        why: 'Paid late gets ticked for you too.',
        actions: [tap(byText('Also record the $50 late fee', 'label', { within: modal })), wait(400)],
      },
      {
        say: 'Check the button',
        why: 'It now reads Record $495 + $50 fee, so you know both are going in.',
        actions: [point(byText('Record $495 + $50 fee', 'button', { within: modal }), 1800)],
      },
      {
        say: 'Tap Record $495 + $50 fee',
        actions: [tap(byText('Record $495 + $50 fee', 'button', { within: modal })), waitFor(byText('PAID LATE', 'span', { within: row(MARCUS) }))],
      },
      {
        say: 'Marcus shows PAID LATE',
        why: 'The dark card at the top now lists the late fees apart from the rent.',
        actions: [point(row(MARCUS), 1500), point(COLLECTED, 1800)],
      },
    ],
  },

  'late-notice': {
    start: '/staff',
    outro: 'Marcus got a late notice with his $545 total and the 5 PM deadline. Send it Monday after 10 AM to anyone who hasn’t paid yet.',
    steps: [
      {
        say: 'Tap Rent in the bottom bar',
        why: 'Monday after 10 AM, a send button also shows on each unpaid row here. It does the same thing.',
        actions: [wait(700), tap(tab('Rent')), waitFor(byText(MARCUS, 'p'))],
      },
      {
        say: 'Tap Marcus’s name',
        why: 'His page has a Send Email button that works any day of the week.',
        actions: [tap(byText(MARCUS, 'button', { contains: true, within: row(MARCUS) })), waitFor(byText('Send Email', 'button'))],
      },
      {
        say: 'Tap Send Email',
        actions: [tap(byText('Send Email', 'button')), waitFor(modal), wait(600)],
      },
      {
        say: 'Choose Late payment notice',
        why: 'It fills in his name, his unit and the $545 total with the fee.',
        actions: [pick(bySel('select', modal), 'late_fee', 'Late payment notice'), wait(500)],
      },
      {
        say: 'Read it over',
        why: 'You can change any of the wording before it goes.',
        actions: [point(bySel('textarea', modal), 2000)],
      },
      {
        say: 'Tap Send',
        actions: [tap(byText('Send', 'button', { within: modal })), waitFor(modalClosed)],
      },
      {
        say: 'Marcus gets the email',
        actions: [note('Marcus gets the email', 'It comes from management@canyon-advisors.com. It says rent was due at 10 AM, his total with the $50 fee is $545, and it’s due by 5 PM today.', 'mail')],
      },
    ],
  },

  'past-weeks': {
    start: '/staff',
    outro: 'The arrows let you check any week, and Today jumps you back. Use it when someone says they already paid, or to see who was late last month.',
    steps: [
      {
        say: 'Tap Rent in the bottom bar',
        actions: [wait(700), tap(tab('Rent')), waitFor(byText(MARCUS, 'p'))],
      },
      {
        say: 'This is the week you’re looking at',
        why: 'The Rent board always opens on this week.',
        actions: [point(byText('Week of', 'p', { contains: true }), 1800)],
      },
      {
        say: 'Tap the left arrow',
        why: 'It sits just left of This week.',
        actions: [tap(PREV_WEEK), waitFor(byText('Today', 'button'))],
      },
      {
        say: 'That’s last week',
        why: 'Everyone paid, so every row is green.',
        actions: [wait(500), point(COLLECTED, 1800)],
      },
      {
        say: 'Tap the left arrow three more times',
        why: 'Each tap goes back one week.',
        actions: [tap(PREV_WEEK), wait(500), tap(PREV_WEEK), wait(500), tap(PREV_WEEK), waitFor(byText('PAID LATE', 'span', { within: row(MARCUS) }))],
      },
      {
        say: 'Marcus paid late that week',
        why: 'PAID LATE means the $50 fee was charged too.',
        actions: [point(row(MARCUS), 2000)],
      },
      {
        say: 'Tap Today to come back',
        actions: [tap(byText('Today', 'button')), waitFor(byText('This week', 'button'))],
      },
    ],
  },
};
