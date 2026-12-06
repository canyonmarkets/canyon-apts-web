// Which How-To demos this device has watched to the end (localStorage).
const WATCHED_KEY = 'howto-watched';

export function readWatched(): string[] {
  try { return JSON.parse(localStorage.getItem(WATCHED_KEY) ?? '[]'); } catch { return []; }
}

export function markWatched(slug: string) {
  const w = readWatched();
  if (!w.includes(slug)) localStorage.setItem(WATCHED_KEY, JSON.stringify([...w, slug]));
}
