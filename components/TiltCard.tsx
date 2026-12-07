import type { ReactNode } from 'react';

type TiltCardProps = {
  children: ReactNode;
  className?: string;
  /** Kept for old call sites; the 3D tilt is retired. */
  max?: number;
  glow?: string;
};

/**
 * Was a hover-only 3D tilt (dead on phones). Now a plain card with the shared
 * pointer-tracked light (.card-spot, mouse only); the scroll reveal around it
 * is the motion phones see. Kept as a component so existing pages still compile.
 */
export default function TiltCard({ children, className = '' }: TiltCardProps) {
  return <div className={`card-spot ${className}`.trim()}>{children}</div>;
}
