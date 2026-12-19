'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { HomepageSlide } from '@/lib/server/app-settings';
import { resolveDisplayImage } from '@/components/ui/ImagePlaceholder';

type HomeHeroCarouselProps = {
  slides: HomepageSlide[];
};

export function HomeHeroCarousel({ slides }: HomeHeroCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, 6000);

    return () => window.clearInterval(timer);
  }, [slides.length]);

  const activeSlide = slides[activeIndex] || slides[0];

  return (
    <section className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-12 pt-5 sm:pt-7 pb-2">
      <div className="relative w-full rounded-3xl bg-gradient-to-br from-[#f7f3ea] via-[#f4efe3] to-[#e6ede0] border border-line/45 overflow-hidden shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-10 px-6 sm:px-10 lg:px-14 py-8 sm:py-12">
          {/* Left: Hero Copy */}
          <div className="lg:col-span-6 flex flex-col items-start text-left space-y-4 sm:space-y-5 z-10 order-2 lg:order-1">
            {activeSlide.badgeText ? (
              <span className="inline-flex items-center rounded-full bg-accent/10 px-3 py-1 text-[10px] sm:text-[11px] font-sans font-bold uppercase tracking-[0.18em] text-accent">
                {activeSlide.badgeText}
              </span>
            ) : null}

            <h1 className="font-heading text-3xl sm:text-5xl lg:text-[54px] font-bold leading-[1.08] tracking-tight text-accent">
              {activeSlide.title}
              {activeSlide.highlightText ? (
                <>
                  <br />
                  <span className="text-gold">{activeSlide.highlightText}</span>
                </>
              ) : null}
            </h1>

            {activeSlide.description ? (
              <p className="font-sans text-xs sm:text-sm text-ink-soft leading-relaxed max-w-md">
                {activeSlide.description}
              </p>
            ) : null}

            {(activeSlide.ctaLabel && activeSlide.ctaHref) ||
            (activeSlide.secondaryCtaLabel && activeSlide.secondaryCtaHref) ? (
              <div className="pt-1 flex flex-wrap items-center gap-3">
                {activeSlide.ctaLabel && activeSlide.ctaHref ? (
                  <Link
                    href={activeSlide.ctaHref}
                    className="inline-flex items-center gap-2 rounded-full bg-accent hover:bg-accent-strong text-white px-7 py-3 text-xs sm:text-sm font-sans font-semibold transition-all shadow-sm hover:-translate-y-0.5"
                  >
                    <span>{activeSlide.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                ) : null}
                {activeSlide.secondaryCtaLabel && activeSlide.secondaryCtaHref ? (
                  <Link
                    href={activeSlide.secondaryCtaHref}
                    className="inline-flex items-center gap-2 rounded-full border border-line bg-card/85 hover:bg-card text-ink px-6 py-3 text-xs sm:text-sm font-sans font-semibold transition-colors"
                  >
                    <span>{activeSlide.secondaryCtaLabel}</span>
                  </Link>
                ) : null}
              </div>
            ) : null}

            {slides.length > 1 && (
              <div className="flex items-center gap-3 pt-2">
                <div className="flex items-center gap-1.5">
                  {slides.map((slide, index) => (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => setActiveIndex(index)}
                      aria-label={`Go to slide ${index + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        index === activeIndex ? 'w-6 bg-accent' : 'w-2 bg-line/70 hover:bg-accent/50'
                      }`}
                    />
                  ))}
                </div>
                <div className="hidden sm:flex items-center gap-1.5 ml-2">
                  <button
                    type="button"
                    onClick={() => setActiveIndex((current) => (current - 1 + slides.length) % slides.length)}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-line/60 bg-card text-ink hover:border-accent hover:text-accent transition-colors"
                    aria-label="Previous slide"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIndex((current) => (current + 1) % slides.length)}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-line/60 bg-card text-ink hover:border-accent hover:text-accent transition-colors"
                    aria-label="Next slide"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Crisp Framed Editorial Hero Media */}
          <div className="lg:col-span-6 order-1 lg:order-2">
            <div className="relative aspect-[4/3] sm:aspect-[16/11] w-full overflow-hidden rounded-2xl border border-line/35 bg-card shadow-sm">
            {slides.map((slide, index) => {
              const isFirst = index === 0;
              const hasDistinctMobileImage =
                Boolean(slide.mobileImageUrl) && slide.mobileImageUrl !== slide.imageUrl;

              return (
                <div
                  key={slide.id}
                  className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                    index === activeIndex ? 'opacity-100' : 'pointer-events-none opacity-0'
                  }`}
                >
                  {hasDistinctMobileImage ? (
                    <>
                      <Image
                        src={resolveDisplayImage(slide.imageUrl)}
                        alt={slide.title}
                        fill
                        priority={isFirst}
                        fetchPriority={isFirst ? 'high' : 'low'}
                        loading={isFirst ? undefined : 'lazy'}
                        className="hidden object-cover object-center md:block"
                        sizes="(min-width: 1024px) 50vw, 1px"
                      />
                      <Image
                        src={resolveDisplayImage(slide.mobileImageUrl)}
                        alt={slide.title}
                        fill
                        priority={isFirst}
                        fetchPriority={isFirst ? 'high' : 'low'}
                        loading={isFirst ? undefined : 'lazy'}
                        className="object-cover object-center md:hidden"
                        sizes="(max-width: 1023px) 100vw, 1px"
                      />
                    </>
                  ) : (
                    <Image
                      src={resolveDisplayImage(slide.imageUrl)}
                      alt={slide.title}
                      fill
                      priority={isFirst}
                      fetchPriority={isFirst ? 'high' : 'low'}
                      loading={isFirst ? undefined : 'lazy'}
                      className="object-cover object-center"
                      sizes="(max-width: 1024px) 100vw, 50vw"
                    />
                  )}
                </div>
              );
            })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
