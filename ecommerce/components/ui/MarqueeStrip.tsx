'use client';

import { ChevronLeft, ChevronRight, Package, Sparkles } from 'lucide-react';
import { useState } from 'react';

const MESSAGES = [
  {
    text: 'Free Shipping on Orders Above ₹999',
    extra: '100% Genuine • Warranty Backed • Sealed Packaging',
  },
  {
    text: 'Fast Pan-India Express Delivery',
    extra: 'Easy Replacement for DOA / Defective Units',
  },
];

export function MarqueeStrip() {
  const [index, setIndex] = useState(0);

  const current = MESSAGES[index];

  return (
    <div
      className="w-full bg-surface text-ink text-[11px] sm:text-xs font-sans tracking-wide py-2 px-4 border-b border-line/25"
      aria-label="Store announcement"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIndex((prev) => (prev - 1 + MESSAGES.length) % MESSAGES.length)}
          className="text-ink-muted hover:text-ink transition-colors p-1 shrink-0"
          aria-label="Previous announcement"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center px-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-[11px] sm:text-xs">
            <Package className="w-3.5 h-3.5 text-ink shrink-0" />
            <span>{current.text}</span>
          </span>
          <span className="hidden sm:inline text-ink-muted">|</span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-ink-soft font-normal text-[11px] sm:text-xs">
            <Sparkles className="w-3 h-3 text-ink shrink-0" />
            <span>{current.extra}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIndex((prev) => (prev + 1) % MESSAGES.length)}
          className="text-ink-muted hover:text-ink transition-colors p-1 shrink-0"
          aria-label="Next announcement"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
