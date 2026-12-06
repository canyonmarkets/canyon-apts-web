'use client';

import { useLayoutEffect, useRef, useState } from 'react';

// Canyon glass "pick one" switch (from CANYON-HQ/Canyon Branding/GLASS-UI-TEMPLATE/react).
// One ember lens slides from the old choice to the new one. Styles: .cg-switch in globals.css.
export type PillOption<T extends string> = { value: T; label: React.ReactNode };

type Lens = { left: number; right: number; top: number; height: number };

export default function PillSwitch<T extends string>({
  options, value, onChange, size = 'md', ariaLabel, className = '',
}: {
  options: PillOption<T>[];
  value: T;
  onChange: (v: T) => void;
  size?: 'sm' | 'md';
  ariaLabel?: string;
  className?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef(new Map<string, HTMLButtonElement>());
  const lastLeft = useRef<number | null>(null);
  const [lens, setLens] = useState<Lens | null>(null);
  const [dir, setDir] = useState<'left' | 'right'>('right');
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measure = () => {
      const btn = btnRefs.current.get(value);
      if (!btn) { setLens(null); return; }
      const left = btn.offsetLeft;
      if (lastLeft.current !== null && left !== lastLeft.current) setDir(left > lastLeft.current ? 'right' : 'left');
      lastLeft.current = left;
      setLens({ left, right: track.clientWidth - left - btn.offsetWidth, top: btn.offsetTop, height: btn.offsetHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(track);
    const t = setTimeout(() => setReady(true), 60);
    return () => { ro.disconnect(); clearTimeout(t); };
  }, [value, options.length]);

  return (
    <div ref={trackRef} role="radiogroup" aria-label={ariaLabel}
      className={`cg-switch ${size === 'sm' ? 'cg-switch-sm' : ''} ${ready ? 'is-ready' : ''} ${className}`} data-dir={dir}>
      {options.map(o => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value}
          ref={el => { if (el) btnRefs.current.set(o.value, el); else btnRefs.current.delete(o.value); }}
          className={`cg-option ${o.value === value ? 'is-on' : ''}`}
          onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
      {lens && <span className="cg-lens" aria-hidden style={{ left: lens.left, right: lens.right, top: lens.top, height: lens.height }} />}
    </div>
  );
}
