// Tiny, dependency-free check usable anywhere (the full demo mode lives in demo-mode.ts).
export const DEMO_FRAME_NAME = 'canyon-howto';
export function isDemoFrame(): boolean {
  return typeof window !== 'undefined' && window.name === DEMO_FRAME_NAME && window.parent !== window;
}
