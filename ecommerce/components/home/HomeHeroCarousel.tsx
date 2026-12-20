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
  const [paused, setPaused] = useState(false);

  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;

  useEffect(() => {
    if (slides.length <= 1 || paused) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, 6000);

    return () => window.clearInterval(timer);
  }, [slides.length, safeIndex, paused]);

  const activeSlide = slides[safeIndex] || slides[0];
  if (!activeSlide) return null;

  return (
    <section
      className="relative w-full overflow-hidden bg-[#111827] min-h-[440px] sm:min-h-[540px] lg:min-h-[620px] xl:min-h-[680px] flex items-end sm:items-center"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Full-bleed background banner images */}
      {slides.map((slide, index) => {
        const isFirst = index === 0;
        const hasDistinctMobileImage =
          Boolean(slide.mobileImageUrl) && slide.mobileImageUrl !== slide.imageUrl;

        return (
          <div
            key={slide.id}
            className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
              index === safeIndex ? 'opacity-100' : 'pointer-events-none opacity-0'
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
                  sizes="100vw"
                />
                <Image
                  src={resolveDisplayImage(slide.mobileImageUrl)}
                  alt={slide.title}
                  fill
                  priority={isFirst}
                  fetchPriority={isFirst ? 'high' : 'low'}
                  loading={isFirst ? undefined : 'lazy'}
                  className="object-cover object-center md:hidden"
                  sizes="100vw"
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
                sizes="100vw"
              />
            )}
          </div>
        );
      })}

      {/* Soft light gradient scrim for high contrast with navy & terracotta text */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#faf8f5]/90 via-[#faf8f5]/55 to-transparent sm:bg-gradient-to-r sm:from-[#faf8f5]/90 sm:via-[#faf8f5]/50 sm:to-transparent"
      />

      {/* Overlaid Hero Copy */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16">
        <div className="flex flex-col items-start text-left max-w-xl space-y-4 sm:space-y-5">
          {activeSlide.badgeText ? (
            <span className="inline-flex items-center rounded-full bg-[#102B50]/10 backdrop-blur-sm border border-[#102B50]/20 px-3.5 py-1 text-[10px] sm:text-[11px] font-sans font-bold uppercase tracking-[0.18em] text-[#102B50]">
              {activeSlide.badgeText}
            </span>
          ) : null}

          <h1 className="font-heading text-3xl sm:text-5xl lg:text-[56px] font-bold leading-[1.08] tracking-tight text-[#102B50]">
            {activeSlide.title}
            {activeSlide.highlightText ? (
              <>
                <br />
                <span className="text-[#A65F43]">{activeSlide.highlightText}</span>
              </>
            ) : null}
          </h1>

          {activeSlide.description ? (
            <p className="font-sans text-xs sm:text-sm md:text-base text-[#102B50]/85 leading-relaxed max-w-md">
              {activeSlide.description}
            </p>
          ) : null}

          {(activeSlide.ctaLabel && activeSlide.ctaHref) ||
          (activeSlide.secondaryCtaLabel && activeSlide.secondaryCtaHref) ? (
            <div className="pt-1 flex flex-wrap items-center gap-3">
              {activeSlide.ctaLabel && activeSlide.ctaHref ? (
                <Link
                  href={activeSlide.ctaHref}
                  className="inline-flex items-center gap-2 rounded-full bg-[#102B50] hover:bg-[#0b1f3a] text-white px-7 py-3 text-xs sm:text-sm font-sans font-semibold transition-all shadow-md hover:-translate-y-0.5"
                >
                  <span>{activeSlide.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : null}
              {activeSlide.secondaryCtaLabel && activeSlide.secondaryCtaHref ? (
                <Link
                  href={activeSlide.secondaryCtaHref}
                  className="inline-flex items-center gap-2 rounded-full border border-[#102B50]/30 bg-white/75 hover:bg-white backdrop-blur-sm text-[#102B50] px-6 py-3 text-xs sm:text-sm font-sans font-semibold transition-colors"
                >
                  <span>{activeSlide.secondaryCtaLabel}</span>
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {/* Edge Prev / Next Arrows */}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => setActiveIndex((current) => (current - 1 + slides.length) % slides.length)}
            className="hidden sm:flex absolute left-4 lg:left-6 top-1/2 -translate-y-1/2 z-20 h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/30 hover:bg-black/55 backdrop-blur-sm text-white transition-colors"
            aria-label="Previous slide"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setActiveIndex((current) => (current + 1) % slides.length)}
            className="hidden sm:flex absolute right-4 lg:right-6 top-1/2 -translate-y-1/2 z-20 h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/30 hover:bg-black/55 backdrop-blur-sm text-white transition-colors"
            aria-label="Next slide"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          {/* Centered Bottom Slide Dots */}
          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
            {slides.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Go to slide ${index + 1}`}
                className={`h-2 rounded-full transition-all ${
                  index === safeIndex
                    ? 'w-7 bg-white'
                    : 'w-2 bg-white/45 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
