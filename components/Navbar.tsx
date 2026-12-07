'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import BookCallButton from '@/components/BookCallButton';
import { SITE } from '@/lib/site';

/* Section links on the home page. On other pages they jump back to the home page. */
const LINKS = [
  { label: 'How It Works', id: 'how-it-works' },
  { label: 'Who We Help', id: 'who-we-help' },
  { label: 'Amenities', id: 'amenities' },
  { label: 'Locations', id: 'locations' },
  { label: 'FAQ', id: 'faq' },
] as const;

function Burger({ open }: { open: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {open
        ? <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
        : <path d="M4 7h16M4 12h16M4 17h10" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />}
    </svg>
  );
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [spy, setSpy] = useState<string | null>(null);
  const [lens, setLens] = useState<{ x: number; w: number } | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const pathname = usePathname();
  const isHome = pathname === '/';
  const active = isHome ? spy : null;
  const href = (id: string) => (isHome ? `#${id}` : `/#${id}`);

  /* solid glass bar once the page has moved */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  /* scroll spy: which home section is under the middle of the screen */
  useEffect(() => {
    if (!isHome) return;
    const sections = LINKS.map(({ id }) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver(
      (entries) => { for (const e of entries) if (e.isIntersecting) setSpy(e.target.id); },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    sections.forEach((s) => io.observe(s));
    const onTop = () => { if (window.scrollY < 300) setSpy(null); };
    window.addEventListener('scroll', onTop, { passive: true });
    return () => { io.disconnect(); window.removeEventListener('scroll', onTop); };
  }, [isHome]);

  /* slide the ember lens under the active link */
  useLayoutEffect(() => {
    const el = active ? linkRefs.current[active] : null;
    setLens(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
  }, [active, scrolled]);

  /* lock page scroll behind the phone sheet; Esc closes it */
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    if (open) document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; document.removeEventListener('keydown', onKey); };
  }, [open]);

  const overHero = isHome && !scrolled && !open;

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 sm:px-5 pt-3">
      <nav
        aria-label="Main"
        className={[
          'mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-3 rounded-full pl-3 pr-1.5 sm:pl-5 sm:pr-2 transition-[background,border-color,box-shadow] duration-500',
          overHero ? 'border border-transparent bg-transparent' : 'glass-strong',
        ].join(' ')}
      >
        <Link href="/" onClick={() => setOpen(false)} className="flex min-h-11 min-w-0 items-center gap-2 sm:gap-3" aria-label="Canyon Apartments home">
          <Image src="/Canyon_Logo-removebg-preview.png" alt="" width={612} height={408} priority className="h-8 sm:h-10 w-auto" />
          <span className="wordmark whitespace-nowrap text-[0.78rem] min-[400px]:text-[0.85rem] sm:text-[1rem]">
            Canyon Apartments
          </span>
        </Link>

        {/* Desktop links with the sliding ember lens (scroll spy) */}
        <ul className="relative hidden xl:flex items-center" role="list">
          {lens && (
            <span
              aria-hidden="true"
              className="absolute left-0 top-1/2 h-9 rounded-full transition-[transform,width] duration-500"
              style={{
                width: lens.w,
                transform: `translate(${lens.x}px, -50%)`,
                transitionTimingFunction: 'cubic-bezier(0.3, 1.4, 0.5, 1)',
                background: 'linear-gradient(180deg, rgba(246,128,74,0.30), rgba(201,75,12,0.22))',
                border: '1px solid rgba(246,128,74,0.45)',
                boxShadow: '0 1px 0 rgba(255,255,255,0.22) inset, 0 0 18px rgba(232,93,32,0.25)',
              }}
            />
          )}
          {LINKS.map(({ label, id }) => (
            <li key={id}>
              <a
                ref={(el) => { linkRefs.current[id] = el; }}
                href={href(id)}
                aria-current={active === id ? 'true' : undefined}
                className={`relative flex min-h-11 items-center rounded-full px-3.5 text-[0.9rem] font-medium tracking-wide transition-colors duration-200 ${active === id ? 'text-white' : 'text-[#DDD3C6] hover:text-white'}`}
              >
                {label}
              </a>
            </li>
          ))}
          <li>
            <Link
              href="/guides"
              aria-current={pathname.startsWith('/guides') ? 'page' : undefined}
              className={`flex min-h-11 items-center rounded-full px-3.5 text-[0.9rem] font-medium tracking-wide transition-colors duration-200 ${pathname.startsWith('/guides') ? 'text-white' : 'text-[#DDD3C6] hover:text-white'}`}
            >
              Guides
            </Link>
          </li>
        </ul>

        <div className="flex items-center gap-2">
          <Link href={SITE.availabilityPath} className="btn-glass btn-sm hidden lg:inline-flex">
            Available Now
          </Link>
          {/* One ember lens per screen: over the home hero the hero owns it, so this one is clear glass until scrolled */}
          <BookCallButton label="Book a Call" className={`${overHero ? 'btn-glass' : 'btn-lens'} btn-sm hidden sm:inline-flex`} />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-menu"
            className="xl:hidden flex h-11 w-11 items-center justify-center rounded-full text-[#FAF6F0] hover:text-white"
          >
            <Burger open={open} />
          </button>
        </div>
      </nav>

      {/* Phone/tablet sheet. Blur is fine here: it is only on screen while open. */}
      <div
        id="mobile-menu"
        aria-hidden={!open}
        inert={!open}
        className={[
          'xl:hidden fixed inset-x-0 top-0 -z-10 h-dvh overflow-y-auto px-6 pt-24 pb-10 flex flex-col transition-opacity duration-300',
          'bg-[rgba(15,14,16,0.86)] backdrop-blur-xl',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        ].join(' ')}
      >
        <ul className="flex flex-col" role="list">
          {[
            ...LINKS.map(({ label, id }) => ({ label, to: href(id) })),
            { label: 'Available Now', to: SITE.availabilityPath },
            { label: 'Guides', to: '/guides' },
          ].map(({ label, to }, i) => (
            <li
              key={to}
              className="border-b border-white/10 transition-[transform,opacity] duration-500"
              style={{ transitionDelay: open ? `${80 + i * 45}ms` : '0ms', transform: open ? 'none' : 'translateY(12px)', opacity: open ? 1 : 0 }}
            >
              <a href={to} onClick={() => setOpen(false)} className="flex items-center justify-between py-4 font-[family-name:var(--font-num)] text-2xl font-semibold uppercase tracking-wide text-[#FAF6F0]">
                {label}
                <span className="text-[#F0824C] text-lg" aria-hidden="true">→</span>
              </a>
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-8">
          <BookCallButton label="Book a Free 15-Min Call" className="btn-lens w-full" />
        </div>
      </div>
    </header>
  );
}
