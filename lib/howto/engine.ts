// How-To demo engine: the script language and the helpers that find things on
// the real staff screens running inside the demo iframe (window.name 'canyon-howto',
// fed by lib/howto/demo-api.ts, so nothing touches real data).

export type Finder = (doc: Document) => Element | null;

export type Action =
  | { kind: 'tap'; target: Finder; label?: string }
  | { kind: 'type'; target: Finder; text: string; clear?: boolean }
  | { kind: 'point'; target: Finder; ms?: number }        // glide over and glow, no click
  | { kind: 'wait'; ms: number }
  | { kind: 'waitFor'; target: Finder; timeout?: number }
  | { kind: 'pick'; target: Finder; value: string; label: string }   // choose from a dropdown
  | { kind: 'note'; title: string; body: string; icon?: NoteIcon; ms?: number }; // pop-up over the phone: a step that happens outside the app

export type NoteIcon = 'file' | 'photo' | 'mail' | 'sign' | 'phone' | 'download' | 'info';

export type Step = {
  say: string;          // the big caption: what to do, in plain words
  why?: string;         // optional smaller line: why, or what to watch for
  actions: Action[];
};

export type Script = {
  start: string;        // staff path the demo opens on
  steps: Step[];
  outro: string;        // the "you've got it" line at the end
};

// ── Action builders ──
export const tap = (target: Finder): Action => ({ kind: 'tap', target });
export const type = (target: Finder, text: string, clear = true): Action => ({ kind: 'type', target, text, clear });
export const point = (target: Finder, ms = 1400): Action => ({ kind: 'point', target, ms });
export const wait = (ms: number): Action => ({ kind: 'wait', ms });
export const waitFor = (target: Finder, timeout = 8000): Action => ({ kind: 'waitFor', target, timeout });
/** Choose `value` in a <select>; `label` is what the person sees in the list. */
export const pick = (target: Finder, value: string, label: string): Action => ({ kind: 'pick', target, value, label });
/** A pop-up card over the phone for a step that happens outside the app (pick a file, the tenant signs, an email goes out). */
export const note = (title: string, body: string, icon: NoteIcon = 'info', ms = 3600): Action => ({ kind: 'note', title, body, icon, ms });

// ── Finders ──
const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

function visible(el: Element) {
  const r = (el as HTMLElement).getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

/** First visible element matching `selector` whose text equals (or, with contains, includes) `text`. */
export function byText(text: string, selector = 'button, a, label', opts: { contains?: boolean; within?: Finder } = {}): Finder {
  return doc => {
    const root = opts.within ? opts.within(doc) : doc;
    if (!root) return null;
    const want = norm(text);
    const els = Array.from((root as ParentNode).querySelectorAll(selector));
    return els.find(el => visible(el) && (opts.contains ? norm(el.textContent).includes(want) : norm(el.textContent) === want)) ?? null;
  };
}

/** Element by CSS selector (first visible). */
export function bySel(selector: string, within?: Finder): Finder {
  return doc => {
    const root = within ? within(doc) : doc;
    if (!root) return null;
    return Array.from((root as ParentNode).querySelectorAll(selector)).find(visible) ?? null;
  };
}

/** The smallest card/row (matching `rowSel`) that contains `rowText`; use as `within`. */
export function rowWith(rowText: string, rowSel = 'div'): Finder {
  return doc => {
    const want = norm(rowText);
    const rows = Array.from(doc.querySelectorAll(rowSel)).filter(el => visible(el) && norm(el.textContent).includes(want));
    rows.sort((a, b) => (a.textContent?.length ?? 0) - (b.textContent?.length ?? 0));
    return rows[0] ?? null;
  };
}

/** The open pop-up (the staff modals are `fixed inset-0`). */
export const modal: Finder = doc =>
  Array.from(doc.querySelectorAll('div.fixed.inset-0')).filter(visible).pop() ?? null;

/** Bottom tab bar link by label. */
export const tab = (label: string): Finder => byText(label, 'nav a, nav button');
