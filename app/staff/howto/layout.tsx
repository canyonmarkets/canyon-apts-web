import type { Metadata } from 'next';
import './howto.css';

export const metadata: Metadata = { title: 'How-To' };

export default function HowToLayout({ children }: { children: React.ReactNode }) {
  return children;
}
