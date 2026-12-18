import type { Metadata } from 'next';
import Link from 'next/link';
import Script from 'next/script';
import Image from 'next/image';
import { BadgeCheck, ShieldCheck, Truck, RotateCcw, ArrowRight } from 'lucide-react';
import { BRAND } from '@/lib/brand';
import { DEFAULT_SITE_URL, getSiteUrl } from '@/lib/server/site-url';
import { resolveCategoryShowcaseCards } from '@/lib/server/app-settings';
import {
  getCachedCategories,
  getCachedHomeBannerSettings,
  getCachedHomeProducts,
} from '@/lib/server/catalog';
import { HomeHeroCarousel } from '@/components/home/HomeHeroCarousel';
import { ProductCard } from '@/components/product/ProductCard';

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
  { icon: BadgeCheck, title: '100% Genuine', subtitle: 'Sealed, original products' },
  { icon: ShieldCheck, title: 'Warranty Backed', subtitle: 'Brand or seller warranty' },
  { icon: Truck, title: 'Fast Delivery', subtitle: 'Shipped across India' },
  { icon: RotateCcw, title: 'Easy Replacement', subtitle: 'For DOA or defective units' },
];

function SectionHeader({
  title,
  rightAction,
}: {
  title: string;
  rightAction?: React.ReactNode;
}) {
  return (
    <div className="relative flex items-center justify-center my-3 sm:my-5">
      <div className="flex items-center gap-3 sm:gap-4 text-center">
        <span className="h-[1px] w-10 sm:w-20 bg-gradient-to-r from-transparent via-line to-line" />
        <h2 className="font-heading text-xl sm:text-[28px] lg:text-[32px] font-bold neon-text tracking-tight">
          {title}
        </h2>
        <span className="h-[1px] w-10 sm:w-20 bg-gradient-to-l from-transparent via-line to-line" />
      </div>
      {rightAction && (
        <div className="hidden sm:block sm:absolute right-0 top-1/2 -translate-y-1/2">
          {rightAction}
        </div>
      )}
    </div>
  );
}

export default async function Home() {
  const [bannerSettings, categories, products] = await Promise.all([
    getCachedHomeBannerSettings(),
    getCachedCategories(),
    getCachedHomeProducts(8),
  ]);

  const collectionCards = resolveCategoryShowcaseCards(
    bannerSettings.categoryShowcase,
    categories
  );

  const bestsellers = products;
  const storyImage =
    bannerSettings.promiseImageUrl || '/images/placeholders/brand-story.jpg';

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

        {/* ─── 2. SHOP BY CATEGORY (CRISP 1:1 SQUARE PHOTO SHAPE + OLD UI) */}
        <section className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-12 pt-7 sm:pt-10 pb-3">
          <SectionHeader title={bannerSettings.categoryShowcase.sectionTitle} />

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 mt-5">
            {collectionCards.map((cat) => (
              <Link
                key={cat.name}
                href={cat.href}
                className="group flex flex-col items-start min-w-0 rounded-2xl bg-card border border-line/40 p-2 sm:p-3 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-accent/55 hover:shadow-sm"
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-surface-2/45 border border-line/25">
                  <Image
                    src={cat.image}
                    alt={cat.name}
                    fill
                    className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
                    sizes="(max-width: 640px) 50vw, 25vw"
                  />
                </div>
                <div className="mt-2.5 flex items-center gap-1.5 font-heading text-sm sm:text-[17px] text-ink group-hover:text-accent transition-colors">
                  <span>{cat.name}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-accent transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ─── 3. BRAND BENEFITS STRIP ───────────────────────────────── */}
        <section className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-12 py-5 sm:py-6">
          <div className="rounded-2xl bg-card border border-line/30 px-5 sm:px-8 py-5 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {BENEFITS.map(({ icon: Icon, title, subtitle }) => (
              <div key={title} className="flex items-center gap-3">
                <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-ink stroke-[1.6] shrink-0" />
                <div className="flex flex-col">
                  <span className="font-sans text-xs sm:text-[13px] font-semibold text-ink">{title}</span>
                  <span className="text-[10px] sm:text-[11px] text-ink-soft">{subtitle}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ─── 4. BESTSELLERS / FEATURED COLLECTION (SQUARE PRODUCT IMAGES + OLD UI FUSION) */}
        <section className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-12 pt-4 sm:pt-6 pb-4">
          <SectionHeader
            title="Bestsellers"
            rightAction={
              <Link
                href="/products"
                className="inline-flex items-center gap-1 text-xs font-sans font-semibold text-accent hover:text-accent-strong transition-colors underline underline-offset-4"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            }
          />

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-7 sm:gap-5 mt-5">
            {bestsellers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          <div className="mt-8 flex justify-center sm:hidden">
            <Link
              href="/products"
              className="inline-flex items-center gap-2 rounded-full bg-accent hover:bg-accent-strong text-surface px-7 py-2.5 text-xs font-sans font-semibold uppercase tracking-[0.14em]"
            >
              <span>View All Gadgets</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>

        {/* ─── 5. NEW ARRIVALS CAMPAIGN BANNER ────────────────────────── */}
        <section className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-12 py-6 sm:py-8">
          <div className="grid grid-cols-1 md:grid-cols-12 items-center overflow-hidden rounded-2xl bg-surface-2/80 border border-line/45 shadow-xs">
            <div className="md:col-span-6 relative aspect-square sm:aspect-[4/3] w-full h-full">
              <Image
                src={storyImage}
                alt={bannerSettings.promiseTitle}
                fill
                className="object-cover object-center"
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            </div>

            <div className="md:col-span-6 flex flex-col items-start justify-center p-6 sm:p-10 lg:p-14 space-y-3.5">
              {bannerSettings.promiseKickerText ? (
                <span className="text-[10px] sm:text-[11px] font-sans font-semibold uppercase tracking-[0.22em] text-accent">
                  {bannerSettings.promiseKickerText}
                </span>
              ) : null}
              <h2 className="font-heading text-2xl sm:text-4xl font-normal leading-snug text-ink">
                {bannerSettings.promiseTitle}
              </h2>
              {bannerSettings.promiseDescription ? (
                <p className="font-sans text-xs sm:text-sm text-ink-soft leading-relaxed max-w-md">
                  {bannerSettings.promiseDescription}
                </p>
              ) : null}
              {(bannerSettings.promiseCtaLabel && bannerSettings.promiseCtaHref) ||
              (bannerSettings.promiseSecondaryCtaLabel && bannerSettings.promiseSecondaryCtaHref) ? (
                <div className="pt-2 flex flex-wrap gap-3">
                  {bannerSettings.promiseCtaLabel && bannerSettings.promiseCtaHref ? (
                    <Link
                      href={bannerSettings.promiseCtaHref}
                      className="inline-flex items-center gap-2 rounded-full bg-accent hover:bg-accent-strong text-surface px-7 py-3 text-xs font-sans font-semibold uppercase tracking-[0.14em] transition-all shadow-sm"
                    >
                      <span>{bannerSettings.promiseCtaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  ) : null}
                  {bannerSettings.promiseSecondaryCtaLabel && bannerSettings.promiseSecondaryCtaHref ? (
                    <Link
                      href={bannerSettings.promiseSecondaryCtaHref}
                      className="inline-flex items-center rounded-full border border-line bg-surface/80 hover:bg-surface text-ink px-6 py-3 text-xs font-sans font-semibold uppercase tracking-[0.14em] transition-colors"
                    >
                      {bannerSettings.promiseSecondaryCtaLabel}
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </section>

      </main>
    </>
  );
}
