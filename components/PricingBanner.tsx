import Link from 'next/link';
import { SITE } from '@/lib/site';

/* The price, said once and calmly (was a full-width orange band plus a navy inventory band). */
export default function PricingBanner() {
  return (
    <div className="px-6 py-6">
      <div className="glass mx-auto flex max-w-4xl flex-col items-center justify-between gap-4 px-6 py-5 sm:flex-row sm:px-8" data-reveal="">
        <p className="text-center sm:text-left">
          <span className="label block mb-1">Rates start at</span>
          <span className="stat-num text-3xl sm:text-4xl">${SITE.startingWeeklyRate}</span>
          <span className="ml-2 text-base text-[#DDD3C6]">a week, utilities and parking included</span>
        </p>
        <Link href={SITE.availabilityPath} className="btn-glass">View Inventory &amp; Rates</Link>
      </div>
    </div>
  );
}
