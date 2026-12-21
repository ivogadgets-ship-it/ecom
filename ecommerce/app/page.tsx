import type { Metadata } from 'next';
import Link from 'next/link';
import Script from 'next/script';
import Image from 'next/image';
import { BadgeCheck, ShieldCheck, Truck, RotateCcw, ArrowRight, Star } from 'lucide-react';
import { BRAND } from '@/lib/brand';
import { DEFAULT_SITE_URL, getSiteUrl } from '@/lib/server/site-url';
import { resolveCategoryShowcaseCards } from '@/lib/server/app-settings';
import {
  getCachedCategories,
  getCachedFeaturedProducts,
  getCachedHomeBannerSettings,
} from '@/lib/server/catalog';
import { HomeHeroCarousel } from '@/components/home/HomeHeroCarousel';
import { ProductCard } from '@/components/product/ProductCard';
import { resolveDisplayImage } from '@/components/ui/ImagePlaceholder';

// ISR: cached for 5 minutes, refreshed on demand via /api/revalidate.
export const revalidate = 300;

const SITE_URL = getSiteUrl() || DEFAULT_SITE_URL;

export const metadata: Metadata = {
  title: {
    absolute: `${BRAND.name} | ${BRAND.tagline}`,
  },
  description: BRAND.description,
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: `${BRAND.name} | ${BRAND.tagline}`,
    description: BRAND.description,
    url: '/',
  },
};

const organizationJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: BRAND.name,
  url: SITE_URL,
  logo: `${SITE_URL}/logo.png`,
  sameAs: [BRAND.instagramUrl],
  contactPoint: [
    {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: BRAND.email,
      availableLanguage: ['English', 'Malayalam', 'Hindi'],
    },
  ],
};

const BENEFITS = [
  { icon: Truck, title: 'Fast Delivery', subtitle: 'Shipped across India' },
  { icon: ShieldCheck, title: 'Secure Shopping', subtitle: '100% Genuine & Verified' },
  { icon: BadgeCheck, title: 'Dedicated Support', subtitle: 'WhatsApp & Email help' },
  { icon: RotateCcw, title: 'Premium Quality', subtitle: 'Warranty backed units' },
];

const CUSTOMER_REVIEWS = [
  {
    name: 'Arjun Menon',
    city: 'Kochi',
    product: 'ANC Wireless Earbuds',
    rating: 5,
    quote: 'Original sealed box, super fast delivery within 2 days, and the sound quality is genuinely impressive.',
  },
  {
    name: 'Priya Nair',
    city: 'Bengaluru',
    product: 'AMOLED Smartwatch',
    rating: 5,
    quote: 'Easy UPI checkout and quick WhatsApp support when I had a question about strap sizing. Very happy!',
  },
  {
    name: 'Rahul Sharma',
    city: 'Mumbai',
    product: '65W GaN Fast Charger',
    rating: 5,
    quote: 'Charges both my laptop and phone cleanly without heating up. Great price compared to retail.',
  },
];

function SectionHeader({
  title,
  viewAllHref,
}: {
  title: string;
  viewAllHref?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className="font-heading text-xl sm:text-2xl lg:text-[26px] font-bold tracking-tight text-ink">
        {title}
      </h2>
      {viewAllHref ? (
        <Link
          href={viewAllHref}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-sans font-semibold text-accent hover:text-accent-strong transition-colors"
        >
          <span>View all</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      ) : null}
    </div>
  );
}

export default async function Home() {
  const [bannerSettings, categories, products] = await Promise.all([
    getCachedHomeBannerSettings(),
    getCachedCategories(),
    getCachedFeaturedProducts(8),
  ]);

  const collectionCards = resolveCategoryShowcaseCards(
    bannerSettings.categoryShowcase,
    categories
  );

  const bestsellers =
    products.length > 2 && products.length % 2 === 1 ? products.slice(0, -1) : products;
  const storyImage =
    bannerSettings.promiseImageUrl || '/images/landscape-placeholder.svg';

  return (
    <>
      <Script
        id="org-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />

      <main className="w-full bg-surface text-ink overflow-x-clip">
        {/* ─── 1. HERO CAROUSEL ─────────────────────────── */}
        <HomeHeroCarousel slides={bannerSettings.slides} />

        {/* ─── 2. SHOP BY CATEGORY ─────────────────────────────────── */}
        <section className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-12 pt-6 sm:pt-8 pb-3">
          <SectionHeader
            title={bannerSettings.categoryShowcase.sectionTitle || 'Shop by Category'}
            viewAllHref="/category"
          />

          <div className="flex items-start gap-3.5 sm:gap-6 mt-3 pt-2 overflow-x-auto pb-2 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {collectionCards.map((cat) => (
              <Link
                key={cat.name}
                href={cat.href}
                className="group flex flex-col items-center text-center w-[27%] min-w-[27%] sm:w-auto sm:min-w-[120px] lg:flex-1 shrink-0 snap-start transition-transform duration-300 hover:-translate-y-0.5"
              >
                <div className="relative h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-full bg-card border border-line/45 shadow-xs transition-all duration-300 group-hover:border-accent group-hover:shadow-sm">
                  <Image
                    src={resolveDisplayImage(cat.image)}
                    alt={cat.name}
                    fill
                    className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
                    sizes="96px"
                  />
                </div>
                <span className="mt-2 font-sans text-xs sm:text-[13px] font-semibold text-ink group-hover:text-accent transition-colors line-clamp-1">
                  {cat.name}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* ─── 3. BESTSELLERS ──────────────────────────────────────── */}
        {bestsellers.length > 0 ? (
          <section className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-12 pt-6 sm:pt-8 pb-4">
            <SectionHeader title="Bestsellers" viewAllHref="/products" />

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5 mt-4">
              {bestsellers.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            <div className="mt-7 flex justify-center">
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-full bg-accent hover:bg-accent-strong text-white px-8 py-3 text-xs sm:text-sm font-sans font-semibold transition-all shadow-sm"
              >
                <span>Shop All</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </section>
        ) : null}

        {/* ─── 4. TRUST / BENEFITS STRIP ───────────────────────────── */}
        <section className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-12 py-6 sm:py-8">
          <SectionHeader title="Why Gadgetivo" viewAllHref="/about" />
          <div className="mt-4 rounded-3xl bg-surface-2/85 border border-line/40 p-4 sm:p-6 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {BENEFITS.map(({ icon: Icon, title, subtitle }) => (
              <div
                key={title}
                className="flex flex-col items-center text-center gap-2 rounded-2xl bg-card/85 border border-line/30 p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-accent/40"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-accent/8 border border-accent/15 text-accent">
                  <Icon className="w-5 h-5 stroke-[1.75]" />
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-sans text-xs sm:text-sm font-bold text-ink">{title}</span>
                  <span className="text-[11px] text-ink-soft">{subtitle}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ─── 5. CUSTOMER REVIEWS ─────────────────────────────────── */}
        <section className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-12 py-5 sm:py-7">
          <SectionHeader title="Customer Reviews" viewAllHref="/products" />

          <div className="mt-4 flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {CUSTOMER_REVIEWS.map((review) => (
              <article
                key={review.name}
                className="flex flex-col justify-between w-[84%] min-w-[84%] sm:w-[60%] sm:min-w-[60%] md:w-auto md:min-w-0 shrink-0 snap-start rounded-2xl bg-card border border-line/40 p-5 shadow-xs transition-all hover:border-accent/45"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-0.5 text-gold">
                      {Array.from({ length: review.rating }).map((_, idx) => (
                        <Star key={idx} className="w-4 h-4 fill-current" />
                      ))}
                    </div>
                    <span className="shrink-0 rounded-full bg-badge/15 px-2.5 py-0.5 text-[10px] font-sans font-bold uppercase tracking-wider text-badge">
                      Verified Buyer
                    </span>
                  </div>
                  <p className="font-sans text-xs sm:text-sm text-ink-soft leading-relaxed">
                    &ldquo;{review.quote}&rdquo;
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-line/30 flex items-center justify-between gap-2 text-xs font-sans">
                  <span className="font-bold text-ink truncate">{review.name}</span>
                  <span className="text-ink-muted truncate">{review.city} · {review.product}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ─── 5. LIMITED TIME OFFER CAMPAIGN BANNER ───────────────── */}
        <section className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-12 py-5 sm:py-7">
          <div className="grid grid-cols-1 md:grid-cols-12 items-center overflow-hidden rounded-3xl bg-[#0f2942] text-white shadow-sm">
            <div className="md:col-span-6 flex flex-col items-start justify-center p-7 sm:p-10 lg:p-14 space-y-3.5">
              {bannerSettings.promiseKickerText ? (
                <span className="text-[11px] font-sans font-bold uppercase tracking-[0.2em] text-[#f2b749]">
                  {bannerSettings.promiseKickerText}
                </span>
              ) : null}
              <h2 className="font-heading text-2xl sm:text-4xl font-bold leading-snug text-white">
                {bannerSettings.promiseTitle}
              </h2>
              {bannerSettings.promiseDescription ? (
                <p className="font-sans text-xs sm:text-sm text-white/80 leading-relaxed max-w-md">
                  {bannerSettings.promiseDescription}
                </p>
              ) : null}
              {(bannerSettings.promiseCtaLabel && bannerSettings.promiseCtaHref) ||
              (bannerSettings.promiseSecondaryCtaLabel && bannerSettings.promiseSecondaryCtaHref) ? (
                <div className="pt-2 flex flex-wrap gap-3">
                  {bannerSettings.promiseCtaLabel && bannerSettings.promiseCtaHref ? (
                    <Link
                      href={bannerSettings.promiseCtaHref}
                      className="inline-flex items-center gap-2 rounded-full bg-white hover:bg-white/90 text-[#0f2942] px-6 py-2.5 text-xs sm:text-sm font-sans font-semibold transition-all shadow-sm"
                    >
                      <span>{bannerSettings.promiseCtaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  ) : null}
                  {bannerSettings.promiseSecondaryCtaLabel && bannerSettings.promiseSecondaryCtaHref ? (
                    <Link
                      href={bannerSettings.promiseSecondaryCtaHref}
                      className="inline-flex items-center rounded-full border border-white/30 bg-white/10 hover:bg-white/20 text-white px-6 py-2.5 text-xs sm:text-sm font-sans font-semibold transition-colors"
                    >
                      {bannerSettings.promiseSecondaryCtaLabel}
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="md:col-span-6 relative aspect-[4/3] sm:aspect-[16/10] w-full h-full">
              <Image
                src={resolveDisplayImage(storyImage)}
                alt={bannerSettings.promiseTitle}
                fill
                className="object-cover object-center"
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            </div>
          </div>
        </section>

      </main>
    </>
  );
}
