import Hero from '@/components/Hero';
import StatBar from '@/components/StatBar';
import TheDifference from '@/components/TheDifference';
import PricingBanner from '@/components/PricingBanner';
import WhoWeHelp from '@/components/WhoWeHelp';
import Marquee from '@/components/Marquee';
import Amenities from '@/components/Amenities';
import PhotoCarousel from '@/components/PhotoCarousel';
import HowItWorks from '@/components/HowItWorks';
import Locations from '@/components/Locations';
import FAQ from '@/components/FAQ';
import CTABanner from '@/components/CTABanner';
import LiveInventoryTeaser from '@/components/LiveInventoryTeaser';

// Revalidate every 5 minutes so the live-inventory teaser stays fresh.
export const revalidate = 300;

export default function Home() {
  return (
    <>
      <Hero />
      <StatBar />
      <TheDifference />
      <PricingBanner />
      <WhoWeHelp />
      <Marquee />
      <Amenities />
      <PhotoCarousel />
      <LiveInventoryTeaser />
      <HowItWorks />
      <Locations />
      <FAQ />
      {/* FAQ and the CTA finale are both dark now, so they run straight into the footer */}
      <CTABanner />
    </>
  );
}
