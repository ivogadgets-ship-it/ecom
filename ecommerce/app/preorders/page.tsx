import Link from 'next/link';

export default function PreordersPage() {
  return (
    <main className="w-full bg-surface text-ink min-h-[70vh] flex flex-col items-center justify-center py-24 px-4 text-center">
      <span className="text-accent uppercase tracking-[0.22em] text-xs font-sans font-semibold mb-2.5 block">
        Online Storefront
      </span>
      <h1 className="text-3xl sm:text-4xl font-heading text-ink mb-3">
        Preorders Unavailable
      </h1>
      <p className="text-xs sm:text-sm font-sans text-ink-soft max-w-md mb-7 leading-relaxed">
        Preorders are no longer offered. All available gadgets can be purchased directly while in stock.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/products"
          className="rounded-full bg-accent hover:bg-accent-strong text-surface px-7 py-3 text-xs sm:text-[13px] font-sans font-semibold tracking-wider transition-colors shadow-sm"
        >
          Browse gadgets
        </Link>
        <Link
          href="/orders"
          className="rounded-full border border-line/65 bg-card text-ink hover:border-accent hover:text-accent px-7 py-3 text-xs sm:text-[13px] font-sans font-semibold tracking-wider transition-colors"
        >
          My orders
        </Link>
      </div>
    </main>
  );
}
