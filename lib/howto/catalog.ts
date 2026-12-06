// The How-To catalog: every back-office task, grouped the way the work happens.
// A demo with a `script` (see lib/howto/scripts.ts) is playable; the rest show as
// "Coming soon" until their script is written.

export type CategoryKey = 'start' | 'monday' | 'movein' | 'stay' | 'moveout' | 'calls' | 'units' | 'numbers';

export const CATEGORIES: { key: CategoryKey; label: string; tone: string; blurb: string }[] = [
  { key: 'start',   label: 'Getting around', tone: '#9ca3af', blurb: 'The tabs, the More menu, search, your PIN' },
  { key: 'monday',  label: 'Rent day',       tone: '#F6804A', blurb: 'Every Monday: who paid, who owes, late fees' },
  { key: 'movein',  label: 'Move-in',        tone: '#22c55e', blurb: 'New tenant, fees, agreement, move-in charges' },
  { key: 'stay',    label: 'During the stay', tone: '#3b82f6', blurb: 'Bills, emails, documents, extensions' },
  { key: 'moveout', label: 'Move-out',       tone: '#ef4444', blurb: 'Notice, move-out, the deposit' },
  { key: 'calls',   label: 'Booking calls',  tone: '#a970ff', blurb: 'Prospects, photo recaps, follow-ups, waitlist' },
  { key: 'units',   label: 'Units & schedule', tone: '#22d3ee', blurb: 'Inventory, photos, prices, call hours' },
  { key: 'numbers', label: 'Numbers',        tone: '#f5a70b', blurb: 'Reports, stats, the ledger export' },
];

export type Demo = {
  slug: string;
  category: CategoryKey;
  title: string;      // "How do I …" question, as someone would ask it
  learn: string;      // one line: what you will see
  seconds: number;    // rough running time
  realPath: string;   // where to do it for real afterwards
  icon: string;       // lucide icon name (see app/staff/howto/icons.ts)
};

export const DEMOS: Demo[] = [
  // ── Getting around ──
  { slug: 'find-your-way', category: 'start', title: 'Find my way around the staff app', learn: 'The bottom tabs, the More menu and what lives where', seconds: 25, realPath: '/staff', icon: 'Compass' },
  { slug: 'search-anyone', category: 'start', title: 'Look anyone up fast', learn: 'Search by name, phone or email across tenants and callers', seconds: 15, realPath: '/staff', icon: 'Search' },
  { slug: 'change-pin', category: 'start', title: 'Change the staff PIN or sign out', learn: 'One shared PIN for everyone, changed in one place', seconds: 15, realPath: '/staff/password', icon: 'KeyRound' },

  // ── Rent day ──
  { slug: 'log-rent', category: 'monday', title: 'Log a weekly rent payment', learn: 'Rent tab → Record → amount and how they paid → Save', seconds: 25, realPath: '/staff/rent', icon: 'Banknote' },
  { slug: 'partial-rent', category: 'monday', title: 'Log a partial payment', learn: 'Record what came in; the rest stays on the board as owed', seconds: 20, realPath: '/staff/rent', icon: 'SplitSquareHorizontal' },
  { slug: 'late-rent', category: 'monday', title: 'Log late rent with the $50 fee', learn: 'Paid late checkbox and the late fee in one save', seconds: 20, realPath: '/staff/rent', icon: 'AlarmClock' },
  { slug: 'late-notice', category: 'monday', title: 'Send a late-payment notice', learn: 'The send button that appears after 10 AM Monday', seconds: 20, realPath: '/staff/rent', icon: 'Send' },
  { slug: 'past-weeks', category: 'monday', title: 'Check an earlier week', learn: 'Step back through weeks to see who paid what', seconds: 12, realPath: '/staff/rent', icon: 'History' },

  // ── Move-in ──
  { slug: 'new-tenant', category: 'movein', title: 'Add a new tenant', learn: 'Pull them in from their booking call, pick the unit, set the rate', seconds: 35, realPath: '/staff/tenants/new', icon: 'UserPlus' },
  { slug: 'app-fee-hold', category: 'movein', title: 'Record the app fee and hold', learn: 'The $25 and $200 that come in before move-in', seconds: 20, realPath: '/staff/tenants', icon: 'Receipt' },
  { slug: 'send-agreement', category: 'movein', title: 'Send the rental agreement to sign', learn: 'The agreement wizard, special terms, and who gets the link', seconds: 35, realPath: '/staff/tenants', icon: 'FileSignature' },
  { slug: 'move-in-charges', category: 'movein', title: 'Record move-in charges', learn: 'Prorated days and the buffer day, worked out for you', seconds: 25, realPath: '/staff/tenants', icon: 'CalendarCheck' },
  { slug: 'add-person', category: 'movein', title: 'Add another person staying', learn: 'Extra adults on the same tenancy', seconds: 15, realPath: '/staff/tenants', icon: 'Users' },
  { slug: 'change-rate', category: 'stay', title: 'Change someone’s weekly rate', learn: 'Tap the rate on the tenant card and save', seconds: 12, realPath: '/staff/tenants', icon: 'Pencil' },

  // ── During the stay ──
  { slug: 'late-extension', category: 'stay', title: 'Grant the one-time late extension', learn: 'The ⚡ button, the email it sends, and the record it keeps', seconds: 20, realPath: '/staff/tenants', icon: 'Zap' },
  { slug: 'utility-overage', category: 'stay', title: 'Bill a utility overage', learn: 'Enter the bill, email the overage, mark it collected', seconds: 30, realPath: '/staff/tenants', icon: 'PlugZap' },
  { slug: 'email-tenant', category: 'stay', title: 'Email one tenant', learn: 'Pick a template, check it, send', seconds: 20, realPath: '/staff/tenants', icon: 'Mail' },
  { slug: 'email-everyone', category: 'stay', title: 'Email every tenant at once', learn: 'Blast now or schedule it for later', seconds: 25, realPath: '/staff/tenants', icon: 'Megaphone' },
  { slug: 'upload-document', category: 'stay', title: 'Save a document to a tenant', learn: 'Upload onto their card; it also lands in the vault', seconds: 15, realPath: '/staff/tenants', icon: 'Upload' },
  { slug: 'find-document', category: 'stay', title: 'Find any document', learn: 'Search the vault by tenant or file name', seconds: 12, realPath: '/staff/documents', icon: 'FolderSearch' },
  { slug: 'tenant-notes', category: 'stay', title: 'Keep notes on a tenant', learn: 'The notes box at the bottom of every card', seconds: 12, realPath: '/staff/tenants', icon: 'StickyNote' },
  { slug: 'undo-payment', category: 'stay', title: 'Fix a payment entered by mistake', learn: 'Delete it from the Activity Log', seconds: 15, realPath: '/staff/tenants', icon: 'Undo2' },

  // ── Move-out ──
  { slug: 'notice', category: 'moveout', title: 'Record a notice of vacancy', learn: 'Starts the 72-hour clock for the deposit', seconds: 15, realPath: '/staff/tenants', icon: 'Timer' },
  { slug: 'move-out', category: 'moveout', title: 'Move someone out', learn: 'Mark moved out, return or keep the deposit, unit goes back on the market', seconds: 25, realPath: '/staff/tenants', icon: 'DoorOpen' },
  { slug: 'never-moved-in', category: 'moveout', title: 'Handle someone who never moved in', learn: 'Keep the fees as forfeited income in one tap', seconds: 15, realPath: '/staff/tenants', icon: 'Ban' },

  // ── Booking calls ──
  { slug: 'todays-calls', category: 'calls', title: 'Work today’s calls', learn: 'Open a booking, call, take notes', seconds: 25, realPath: '/staff', icon: 'PhoneCall' },
  { slug: 'pipeline', category: 'calls', title: 'Move a prospect along (or mark a no-show)', learn: 'Pipeline stages from new to leased', seconds: 20, realPath: '/staff/bookings', icon: 'GitCommitHorizontal' },
  { slug: 'photo-recap', category: 'calls', title: 'Send a photo recap after a call', learn: 'Pick the unit; the photos email goes out for you', seconds: 20, realPath: '/staff/bookings', icon: 'Images' },
  { slug: 'follow-up', category: 'calls', title: 'Schedule a follow-up', learn: 'A reminder that shows up on Today when it’s due', seconds: 15, realPath: '/staff/bookings', icon: 'BellRing' },
  { slug: 'waitlist', category: 'calls', title: 'Use the waitlist', learn: 'Add someone, then blast them when a unit opens', seconds: 25, realPath: '/staff/waitlist', icon: 'ListOrdered' },

  // ── Units & schedule ──
  { slug: 'unit-status', category: 'units', title: 'Mark a unit available or taken', learn: 'What shows on the public Available Now page', seconds: 15, realPath: '/staff/inventory', icon: 'Building2' },
  { slug: 'edit-unit', category: 'units', title: 'Edit a unit: price, photos, door code', learn: 'Everything about a unit in one editor', seconds: 30, realPath: '/staff/inventory', icon: 'Camera' },
  { slug: 'call-hours', category: 'units', title: 'Set the weekly call hours', learn: 'When people can book a call on the website', seconds: 20, realPath: '/staff/availability', icon: 'CalendarClock' },
  { slug: 'block-time', category: 'units', title: 'Block off time (vacation, appointments)', learn: 'No one can book into a blocked stretch', seconds: 15, realPath: '/staff/availability', icon: 'CalendarX' },

  // ── Numbers ──
  { slug: 'reports', category: 'numbers', title: 'Read the Reports page', learn: 'Money in, deposits kept vs returned, forfeits', seconds: 20, realPath: '/staff/reports', icon: 'PieChart' },
  { slug: 'export-ledger', category: 'numbers', title: 'Export the ledger for taxes', learn: 'One tap to a spreadsheet', seconds: 10, realPath: '/staff/reports', icon: 'FileSpreadsheet' },
  { slug: 'stats', category: 'numbers', title: 'Read the booking Stats', learn: 'Leads, no-show rate, where callers heard about you', seconds: 15, realPath: '/staff/stats', icon: 'BarChart3' },
];

export function demoBySlug(slug: string) { return DEMOS.find(d => d.slug === slug); }
export function categoryOf(key: CategoryKey) { return CATEGORIES.find(c => c.key === key)!; }
