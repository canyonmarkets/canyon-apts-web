import Link from 'next/link';
import { SITE } from '@/lib/site';

/* Empty state for LiveInventoryTeaser: one glass link to the live inventory page. */
export default function InventoryBanner() {
  return (
    <div className="px-6 py-6">
      <Link
        href={SITE.availabilityPath}
        className="glass glass-hover group mx-auto flex max-w-4xl min-h-14 items-center justify-center gap-3 px-6 py-4"
      >
        <span className="card-title text-base sm:text-lg group-hover:text-white">View Inventory &amp; Rates</span>
        <svg className="h-5 w-5 text-[#F0824C] transition-transform duration-200 group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
        </svg>
      </Link>
    </div>
  );
}
