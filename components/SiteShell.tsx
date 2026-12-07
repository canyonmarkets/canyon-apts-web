'use client';

import { usePathname } from 'next/navigation';
import Navbar from './Navbar';
import Footer from './Footer';
import PageChrome from './PageChrome';
import SiteFx from './SiteFx';

/**
 * Public pages get the Canyon Glass shell (.cg-site, see globals.css).
 * The booking flow, signing pages, Jeff's lead pad and the staff back office
 * render bare and keep their own look.
 */
export default function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith('/leads') || pathname.startsWith('/book') || pathname.startsWith('/staff') || pathname.startsWith('/sign')) {
    return <>{children}</>;
  }
  return (
    <div className="cg-site flex min-h-full flex-1 flex-col">
      <div className="glow-field" aria-hidden="true" />
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      {/* Spacer so the sticky mobile CTA never covers footer content */}
      <div className="h-20 sm:hidden" aria-hidden="true" />
      <PageChrome />
      <SiteFx />
    </div>
  );
}
