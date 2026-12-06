import type { Metadata, Viewport } from 'next';
import StaffShell from './StaffShell';



// Server layout: exists so /staff can declare its OWN web manifest, separate from
// the public marketing site's. Without this the staff area inherits the root
// manifest (start_url "/") and installing from a phone would pin the public
// homepage instead of the Today page.
//
// All the actual UI lives in StaffShell (a client component) — metadata can only
// be exported from a server component, which is why the two are split.
export const metadata: Metadata = {
  title: { default: 'Staff', template: '%s | Canyon Staff' },
  manifest: '/staff.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'Canyon Staff',
    statusBarStyle: 'black-translucent',
  },
  // The staff app must never be indexed.
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = {
  themeColor: '#0F0E10',
  // Stops iOS zooming the page when a staff member taps into a form field.
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Canyon glass: Oswald for numbers, section labels and buttons (see .cg-staff in globals.css).
          Plain stylesheet link: next/font's Oswald failed to resolve under Turbopack dev. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&display=swap" precedence="default" />
      <StaffShell>{children}</StaffShell>
    </>
  );
}
