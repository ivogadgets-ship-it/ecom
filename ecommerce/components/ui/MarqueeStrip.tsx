'use client';

import { Truck, ShieldCheck, RotateCcw, Sparkles } from 'lucide-react';

export function MarqueeStrip() {
  return (
    <div
      className="w-full bg-[#0f2942] text-white text-[11px] sm:text-xs font-sans py-2 px-4 sm:px-6 lg:px-12"
      aria-label="Store announcement"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-white/90">
          <span className="inline-flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-[#f2b749] shrink-0" />
            <span>Free Shipping across India</span>
          </span>
          <span className="hidden sm:inline text-white/35">|</span>
          <span className="hidden sm:inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#f2b749] shrink-0" />
            <span>Secure Payments</span>
          </span>
          <span className="hidden md:inline text-white/35">|</span>
          <span className="hidden md:inline-flex items-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5 text-[#f2b749] shrink-0" />
            <span>Easy Returns</span>
          </span>
        </div>

        <div className="hidden sm:inline-flex items-center gap-1.5 font-medium text-white/95 shrink-0">
          <Sparkles className="w-3.5 h-3.5 text-[#f2b749]" />
          <span>Shop Smart. Live Better.</span>
        </div>
      </div>
    </div>
  );
}
