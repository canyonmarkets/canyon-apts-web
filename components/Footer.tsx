import Link from 'next/link';
import Image from 'next/image';
import BookCallButton from '@/components/BookCallButton';
import { HOUSING_TYPES } from '@/lib/housingTypes';
import { SPOKE_CITIES } from '@/lib/cities';
import { SITE } from '@/lib/site';

const NAV_LINKS = [
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'Who We Help', href: '/#who-we-help' },
  { label: 'Amenities', href: '/#amenities' },
  { label: 'Locations', href: '/#locations' },
  { label: 'FAQ', href: '/#faq' },
] as const;

/* Footer = the internal link mesh (housing types + cities) on every page. No phone number by design. */
export default function Footer() {
  const year = new Date().getFullYear();
  const link = 'inline-flex min-h-11 items-center text-base text-[#CBBFB0] hover:text-[#F6804A] transition-colors';
  return (
    <footer className="relative overflow-hidden">
      <div className="section-rule" />
      <div className="mx-auto max-w-7xl px-6 lg:px-10 pt-14 pb-10">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-12 gap-x-8 gap-y-10 pb-10 border-b border-white/[0.08]">
          <div className="col-span-2 md:col-span-4 lg:col-span-4 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <Image src="/Canyon_Logo-removebg-preview.png" alt="" width={612} height={408} className="h-10 w-auto" />
              <span className="wordmark text-base">Canyon Apartments</span>
            </div>
            <p className="text-base leading-relaxed text-[#CBBFB0] max-w-sm">
              Fully furnished weekly and monthly rentals across the Phoenix metro. No credit check. Utilities included.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <BookCallButton label="Book a 15-Min Call" className="btn-glass btn-sm" />
              <Link href={SITE.availabilityPath} className="btn-glass btn-sm">Available Now</Link>
            </div>
          </div>

          <div className="lg:col-span-3">
            <p className="label mb-2">Housing Types</p>
            <ul className="flex flex-col">
              {HOUSING_TYPES.map((t) => (
                <li key={t.slug}><Link href={t.phoenixHub} className={link}>{t.shortName}</Link></li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2">
            <p className="label mb-2">Cities</p>
            <ul className="flex flex-col">
              {SPOKE_CITIES.map((c) => (
                <li key={c.slug}>
                  <Link href={`/apartments/${c.slug}`} className={`${link} gap-2`}>
                    {c.name}
                    {c.comingSoon && <span className="pill-tag py-0.5 text-xs">Soon</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <p className="label mb-2">Navigate</p>
            <ul className="flex flex-col">
              {NAV_LINKS.map(({ label, href }) => (
                <li key={href}><a href={href} className={link}>{label}</a></li>
              ))}
              <li><Link href="/guides" className={link}>Housing Guides</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <p className="text-sm text-[#B9AD9D]">&copy; {year} Canyon Apartments. All rights reserved.</p>
          <p className="label">{SITE.serviceArea} · Booking by appointment</p>
        </div>
      </div>
      <div aria-hidden="true" className="ghost-word text-center -mb-[0.12em] select-none" style={{ fontSize: 'min(5.6vw, 8rem)' }}>
        Canyon Apartments
      </div>
    </footer>
  );
}
