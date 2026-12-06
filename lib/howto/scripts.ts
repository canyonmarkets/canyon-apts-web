// Demo scripts, one per catalog slug. A slug listed here is playable in the How-To player.
// Sample data (names, ids, amounts) comes from lib/howto/demo-api.ts.

import { type Script, tap, type, point, wait, waitFor, byText, bySel, rowWith, modal, tab } from './engine';
import { startMonday } from './demos/start-monday';
import { moveinMoveout } from './demos/movein-moveout';
import { stay } from './demos/stay';
import { callsUnits } from './demos/calls-units';
import { numbers } from './demos/numbers';

const MARCUS = 'Marcus Reed';

const CORE: Record<string, Script> = {
  'log-rent': {
    start: '/staff',
    outro: 'Marcus moved to the bottom of the list with a green PAID tag, and the Collected total went up. That’s the whole job each Monday: one Record per tenant as the money comes in.',
    steps: [
      {
        say: 'Tap Rent in the bottom bar',
        why: 'Rent is your Monday board: everyone who owes for the week.',
        actions: [wait(700), tap(tab('Rent')), waitFor(byText(MARCUS, 'p'))],
      },
      {
        say: 'Find the tenant who paid',
        why: 'Anyone still owing sits at the top with a DUE tag.',
        actions: [point(rowWith(MARCUS, 'div.rounded-2xl'), 1800)],
      },
      {
        say: 'Tap Record on their row',
        actions: [tap(byText('Record', 'button', { within: rowWith(MARCUS, 'div.rounded-2xl') })), waitFor(modal)],
      },
      {
        say: 'Check the amount',
        why: 'It fills in their weekly rate. Change it if they sent a different amount.',
        actions: [type(bySel('input[type="number"]', modal), '495'), wait(500)],
      },
      {
        say: 'Pick how they paid',
        why: 'Zelle, Venmo, Cash or CashApp.',
        actions: [tap(byText('Venmo', 'button', { within: modal })), wait(400)],
      },
      {
        say: 'Make sure the week is right',
        why: 'It defaults to this week. Change the date only if they’re paying for a different week.',
        actions: [point(bySel('input[type="date"]', modal), 1600)],
      },
      {
        say: 'Tap Record $495',
        actions: [tap(byText('Record $495', 'button', { within: modal })), waitFor(byText('PAID', 'span', { contains: true, within: rowWith(MARCUS, 'div.rounded-2xl') }))],
      },
      {
        say: 'Done: Marcus shows PAID',
        why: 'The Collected total at the top went up too.',
        actions: [point(rowWith(MARCUS, 'div.rounded-2xl'), 2000)],
      },
    ],
  },
};

export const SCRIPTS: Record<string, Script> = { ...CORE, ...startMonday, ...moveinMoveout, ...stay, ...callsUnits, ...numbers };
