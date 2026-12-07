import type { CSSProperties, ElementType, ReactNode } from 'react';

type RevealProps = {
  children: ReactNode;
  /** Delay in ms before the element animates in (use for staggering grids). */
  delay?: number;
  /** rise (default), fade, scale or wipe. See [data-reveal] in globals.css. */
  variant?: 'rise' | 'fade' | 'scale' | 'wipe';
  /** Render as a different element. Defaults to a div. */
  as?: ElementType;
  className?: string;
};

/**
 * Reveal v2: just a data attribute. SiteFx's one IntersectionObserver sets
 * data-in when it scrolls into view; the hidden state only applies under .js,
 * so the content is always there without JavaScript. Server-safe.
 */
export default function Reveal({ children, delay = 0, variant = 'rise', as: Tag = 'div', className }: RevealProps) {
  const style = delay ? ({ '--rv-delay': `${delay}ms` } as CSSProperties) : undefined;
  return (
    <Tag data-reveal={variant === 'rise' ? '' : variant} className={className} style={style}>
      {children}
    </Tag>
  );
}
