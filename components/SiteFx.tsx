'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Every bit of public-page motion that needs JavaScript, with no animation library
 * (ported from canyon-markets-web). Mounted by SiteShell on public pages only and
 * re-run on each route change.
 *
 * - Scroll reveal: one IntersectionObserver flips `data-in` on [data-reveal].
 *   The look lives in globals.css and only hides things under `.js`, so no JS = full page.
 *   A MutationObserver picks up anything that streams in after the first pass.
 * - Count-ups on [data-count] (+ optional data-prefix / data-suffix) when they scroll in.
 * - Scroll progress: [data-sp] gets --sp from 0 (entering) to 1 (leaving). Works on touch.
 * - Pointer-tracked light on .card-spot (mouse only).
 */
export default function SiteFx() {
  const pathname = usePathname();

  useEffect(() => {
    document.documentElement.dataset.fx = '1';
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cleanups: Array<() => void> = [];

    const fmt = new Intl.NumberFormat('en-US');
    const countUp = (el: HTMLElement) => {
      const target = Number(el.dataset.count || 0);
      const pre = el.dataset.prefix || '';
      const suf = el.dataset.suffix || '';
      const show = (n: number) => { el.textContent = pre + fmt.format(n) + suf; };
      if (reduce) { show(target); return; }
      const t0 = performance.now();
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / 1600);
        show(Math.round(target * (1 - Math.pow(1 - k, 4))));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    const SEL = '[data-reveal],[data-count]';
    const seen = new WeakSet<Element>();
    const io = 'IntersectionObserver' in window
      ? new IntersectionObserver((entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            const el = e.target as HTMLElement;
            if (el.dataset.count !== undefined && !el.dataset.counted) { el.dataset.counted = '1'; countUp(el); }
            el.dataset.in = '';
            io?.unobserve(el);
          }
        }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' })
      : null;
    const watch = (root: ParentNode) => {
      root.querySelectorAll<HTMLElement>(SEL).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        if (io) io.observe(el);
        else { el.dataset.in = ''; if (el.dataset.count !== undefined) countUp(el); }
      });
    };
    watch(document);
    const mo = new MutationObserver((muts) => {
      for (const m of muts) m.addedNodes.forEach((n) => { if (n instanceof HTMLElement) { if (n.matches(SEL)) watch(n.parentElement ?? document); else watch(n); } });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    cleanups.push(() => { io?.disconnect(); mo.disconnect(); });

    // Scroll progress for [data-sp]: one passive listener, rAF-throttled.
    if (!reduce) {
      let raf = 0;
      const update = () => {
        raf = 0;
        const vh = window.innerHeight;
        document.querySelectorAll<HTMLElement>('[data-sp]').forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.bottom < -200 || r.top > vh + 200) return;
          el.style.setProperty('--sp', Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height))).toFixed(4));
        });
      };
      const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
      update();
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      cleanups.push(() => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (raf) cancelAnimationFrame(raf); });
    }

    // Card light (mouse only)
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const onMove = (e: PointerEvent) => {
        const card = (e.target as Element | null)?.closest?.('.card-spot') as HTMLElement | null;
        if (!card) return;
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - r.left}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
      };
      document.addEventListener('pointermove', onMove, { passive: true });
      cleanups.push(() => document.removeEventListener('pointermove', onMove));
    }

    return () => cleanups.forEach((fn) => fn());
  }, [pathname]);

  return null;
}
