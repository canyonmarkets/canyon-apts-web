'use client';

import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import BookCallButton from '@/components/BookCallButton';

/**
 * Site-wide chrome above the page content:
 *  - a thin scroll-progress line along the top edge (transform only)
 *  - a back-to-top glass button after scrolling (desktop)
 *  - a sticky "Book a free call" bar on phones (solid dark glass, no blur)
 */
export default function PageChrome() {
  const [progress, setProgress] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const top = window.scrollY;
      const height = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(height > 0 ? Math.min(1, top / height) : 0);
      setScrolled(top > 600);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px]" aria-hidden="true">
        <div
          className="h-full origin-left bg-gradient-to-r from-[#C94B0C] via-[#E85D20] to-[#F6804A]"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>

      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Back to top"
        className={`glass-strong hidden sm:flex fixed bottom-6 right-6 z-50 h-12 w-12 items-center justify-center rounded-full text-[#FAF6F0] hover:border-[rgba(240,130,76,0.55)] transition-[opacity,transform,border-color] duration-300 ${
          scrolled ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
        }`}
      >
        <ArrowUp size={20} strokeWidth={2} />
      </button>

      {/* Shows once the hero (which has its own ember button) is scrolled away: one lens per screen */}
      <div
        inert={!scrolled}
        className={`glass-strong sm:hidden fixed inset-x-0 bottom-0 z-50 rounded-none border-x-0 border-b-0 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] transition-[transform,opacity] duration-300 ${
          scrolled ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0'
        }`}
      >
        <BookCallButton label="Book a Free 15-Min Call" className="btn-lens w-full" />
      </div>
    </>
  );
}
