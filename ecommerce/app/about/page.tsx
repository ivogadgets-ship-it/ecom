import { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { BadgeCheck, ShieldCheck, Truck, Headphones, ArrowRight } from 'lucide-react';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = {
  title: `About ${BRAND.name}: ${BRAND.tagline}`,
  description: `${BRAND.name} is a ${BRAND.tagline.toLowerCase()} for genuine smartphones, audio, wearables, chargers and accessories, backed by warranty and fast Pan-India delivery.`,
  alternates: {
    canonical: '/about',
  },
  openGraph: {
    title: `About ${BRAND.name}`,
    description: `${BRAND.tagline}. Genuine gadgets, honest prices, real support.`,
    url: '/about',
    type: 'website',
  },
};

const PILLARS = [
  {
    icon: BadgeCheck,
    title: '100% Genuine',
    body: 'Every product is sourced from authorised distributors or verified brands, and comes sealed in its original packaging.',
  },
  {
    icon: ShieldCheck,
    title: 'Warranty Backed',
    body: 'Brand or seller warranty on every gadget, plus a hassle-free replacement window for dead-on-arrival units.',
  },
  {
    icon: Truck,
    title: 'Fast Delivery',
    body: 'Orders are packed within 24 to 48 hours and shipped across India with live tracking.',
  },
  {
    icon: Headphones,
    title: 'Real Support',
    body: 'Talk to a real person on WhatsApp for help choosing a product, setting it up or claiming warranty.',
  },
];

export default function AboutPage() {
  return (
    <main className="w-full bg-surface text-ink min-h-screen">
      {/* Hero */}
      <section className="relative w-full max-w-5xl mx-auto px-4 md:px-12 pt-16 md:pt-24 pb-10 text-center">
        <span className="text-ink-soft uppercase tracking-[0.26em] text-xs font-sans font-semibold mb-3 block">
          About {BRAND.name}
        </span>
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-heading font-bold leading-tight tracking-tight neon-text mb-5">
          {BRAND.tagline}.
        </h1>
        <p className="text-sm md:text-base font-sans text-ink-soft max-w-[60ch] mx-auto leading-[1.6]">
          The latest phones, audio, wearables and everyday tech: genuine, fairly priced and delivered to your door.
        </p>
        <div className="h-px w-24 bg-line/60 mx-auto mt-8" />
      </section>

      {/* Story */}
      <section className="max-w-6xl mx-auto px-4 md:px-12 py-12 md:py-16 grid grid-cols-1 md:grid-cols-2 gap-12 lg:gap-16 items-center">
        <div className="space-y-5 max-w-[65ch] text-ink-soft font-sans text-sm sm:text-[15px] leading-[1.7]">
          <span className="text-ink text-xs uppercase tracking-[0.2em] font-semibold block">Our Story</span>
          <p>
            {BRAND.name} started with a simple idea: buying a gadget online should feel as safe as buying it from a trusted shop down the street. No fake listings, no grey-market surprises, no guessing about warranty.
          </p>
          <p>
            We handpick every product in our catalogue, from flagship smartphones and true-wireless earbuds to fast chargers, power banks and the small accessories you use every day. If we wouldn&apos;t use it ourselves, we don&apos;t sell it.
          </p>
          <p>
            Every order is checked before it ships, and our support team is a WhatsApp message away if you need help after the sale.
          </p>

          <div className="pt-3 flex flex-wrap gap-4">
            <Link href="/products" className="btn-primary rounded-full gap-2">
              <span>Shop Gadgets</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link href="/category" className="btn-outline rounded-full">
              View Categories
            </Link>
          </div>
        </div>

        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-line/30 neon-box">
          <Image
            src="/images/placeholders/brand-story.jpg"
            alt={`${BRAND.name}: ${BRAND.tagline}`}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 50vw"
          />
        </div>
      </section>

      {/* Genuine & Warranty */}
      <section className="max-w-6xl mx-auto px-4 md:px-12 py-12 border-t border-line/30">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div id="genuine" className="rounded-2xl border border-line/30 bg-card p-6 sm:p-8 space-y-3 scroll-mt-28">
            <h2 className="font-heading text-xl sm:text-2xl font-bold text-ink">Genuine products, guaranteed</h2>
            <p className="font-sans text-xs sm:text-sm text-ink-soft leading-[1.7]">
              We buy only from authorised distributors and verified brands. Every unit ships sealed with its original box, accessories and invoice, so you can register it with the manufacturer the same day it arrives.
            </p>
          </div>
          <div id="warranty" className="rounded-2xl border border-line/30 bg-card p-6 sm:p-8 space-y-3 scroll-mt-28">
            <h2 className="font-heading text-xl sm:text-2xl font-bold text-ink">Warranty that actually works</h2>
            <p className="font-sans text-xs sm:text-sm text-ink-soft leading-[1.7]">
              Products carry the manufacturer&apos;s warranty or our own seller warranty, as shown on the product page. If something goes wrong, message us with your order number and we&apos;ll guide you through repair or replacement.
            </p>
          </div>
        </div>
      </section>

      {/* Pillars */}
      <section className="max-w-6xl mx-auto px-4 md:px-12 py-16 border-t border-line/30">
        <div className="text-center max-w-xl mx-auto mb-12">
          <span className="text-ink-soft uppercase tracking-[0.2em] text-xs font-sans font-semibold block mb-2">
            Why shop with us
          </span>
          <h2 className="font-heading text-2xl sm:text-3xl font-bold neon-text">The {BRAND.name} promise</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {PILLARS.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="rounded-2xl border border-line/30 bg-card p-6 flex flex-col items-center text-center gap-3 transition-shadow hover:neon-box"
            >
              <div className="w-12 h-12 rounded-full border border-ink/40 flex items-center justify-center text-ink mb-1">
                <Icon className="w-5 h-5 stroke-[1.75]" />
              </div>
              <h3 className="font-heading text-lg font-bold text-ink">{title}</h3>
              <p className="font-sans text-xs text-ink-soft leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
