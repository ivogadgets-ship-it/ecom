'use client';

import Image from 'next/image';
import { resolveDisplayImage } from '@/components/ui/ImagePlaceholder';
import { useEffect, useMemo, useState } from 'react';
import { getProductsByCategory, type CategoryBanner } from '@/lib/api/product';
import { getSubcategories } from '@/lib/api/home';
import type { Product, Category } from '@/lib/api/home';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductFilters } from '@/components/product/ProductFilters';
import type { ExtendedFilters } from '@/components/modals/FilterModal';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const PRODUCTS_PER_PAGE = 12;

interface CategoryShellProps {
  slug: string;
  initialData?: {
    products: Product[];
    categoryName: string;
    categoryBanner: CategoryBanner | null;
    subcategories: Category[];
  };
}

function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (p: number) => void;
}) {
  if (totalPages <= 1) return null;

  function getPages(): (number | '...')[] {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const pages: (number | '...')[] = [1];
    if (currentPage > 3) pages.push('...');
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (currentPage < totalPages - 2) pages.push('...');
    pages.push(totalPages);
    return pages;
  }

  return (
    <div className="mt-14 flex flex-col items-center gap-4">
      <p className="text-xs uppercase tracking-[0.22em] text-ink-muted font-sans">
        Page {currentPage} of {totalPages}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          aria-label="Previous page"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line/45 bg-card text-ink transition-all hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-30 shadow-xs"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5">
          {getPages().map((p, i) =>
            p === '...' ? (
              <span
                key={`ellipsis-${i}`}
                className="flex h-10 w-10 items-center justify-center text-sm text-ink-muted"
              >
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p as number)}
                aria-label={`Page ${p}`}
                aria-current={p === currentPage ? 'page' : undefined}
                className={`flex h-10 w-10 items-center justify-center rounded-full border text-xs font-sans font-semibold transition-all shadow-xs ${
                  p === currentPage
                    ? 'border-accent bg-accent text-surface'
                    : 'border-line/45 bg-card text-ink hover:border-accent hover:text-accent'
                }`}
              >
                {p}
              </button>
            )
          )}
        </div>

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          aria-label="Next page"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line/45 bg-card text-ink transition-all hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-30 shadow-xs"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function CategoryShell({ slug, initialData }: CategoryShellProps) {
  const [products, setProducts] = useState<Product[]>(initialData?.products ?? []);
  const [filtered, setFiltered] = useState<Product[]>(initialData?.products ?? []);
  const [categoryName, setCategoryName] = useState(initialData?.categoryName ?? '');
  const [categoryBanner, setCategoryBanner] = useState<CategoryBanner | null>(initialData?.categoryBanner ?? null);
  const [subcategories, setSubcategories] = useState<Category[]>(initialData?.subcategories ?? []);
  const [loading, setLoading] = useState(!initialData);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeFilters, setActiveFilters] = useState<ExtendedFilters>({
    priceRange: 'all',
    sizes: [],
    sort: 'featured',
    maxPrice: null,
  });

  useEffect(() => {
    // Server already rendered this category; no client round-trip needed.
    if (!slug || initialData) return;
    let cancelled = false;
    Promise.all([getProductsByCategory(slug), getSubcategories(slug)])
      .then(([{ products: prods, categoryName: name, categoryBanner: banner }, subs]) => {
        if (cancelled) return;
        setProducts(prods);
        setFiltered(prods);
        setCategoryName(name);
        setCategoryBanner(banner);
        setSubcategories(subs);
        setLoading(false);
      })
      .catch((err) => {
        console.error('CategoryShell fetch error:', err);
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, initialData]);

  const handleApplyFilters = (filters: ExtendedFilters) => {
    setActiveFilters(filters);
    let result = [...products];

    if (filters.maxPrice && filters.maxPrice > 0) {
      result = result.filter((p) => p.price <= filters.maxPrice!);
    }

    if (filters.priceRange === 'under-500') result = result.filter((p) => p.price < 500);
    else if (filters.priceRange === '500-1000') result = result.filter((p) => p.price >= 500 && p.price <= 1000);
    else if (filters.priceRange === 'over-1000') result = result.filter((p) => p.price > 1000);
    else if (filters.priceRange === 'under-1799') result = result.filter((p) => p.price <= 1799);
    else if (filters.priceRange === '1799-2000') result = result.filter((p) => p.price > 1799 && p.price <= 2000);
    else if (filters.priceRange === 'over-2000') result = result.filter((p) => p.price > 2000);

    if (filters.sort === 'price-asc') result.sort((a, b) => a.price - b.price);
    else if (filters.sort === 'price-desc') result.sort((a, b) => b.price - a.price);

    setFiltered(result);
    setCurrentPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * PRODUCTS_PER_PAGE;
  const paginated = useMemo(
    () => filtered.slice(pageStart, pageStart + PRODUCTS_PER_PAGE),
    [filtered, pageStart]
  );

  function handlePageChange(page: number) {
    const next = Math.min(totalPages, Math.max(1, page));
    setCurrentPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <main className="w-full bg-surface text-ink min-h-screen">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-12 py-8 md:py-12">
        {/* Category Banner */}
        {categoryBanner ? (
          <section className="relative mb-8 overflow-hidden rounded-2xl bg-card border border-line/45 shadow-sm">
            <div className="relative min-h-[240px] md:min-h-[320px]">
              {categoryBanner.bannerMobileImage &&
              categoryBanner.bannerMobileImage !== categoryBanner.bannerImage ? (
                <>
                  <Image
                    src={resolveDisplayImage(categoryBanner.bannerImage)}
                    alt={categoryBanner.bannerTitle}
                    fill
                    priority
                    fetchPriority="high"
                    className="hidden object-cover md:block"
                    sizes="(min-width: 768px) 100vw, 1px"
                  />
                  <Image
                    src={resolveDisplayImage(categoryBanner.bannerMobileImage)}
                    alt={categoryBanner.bannerTitle}
                    fill
                    priority
                    fetchPriority="high"
                    className="object-cover md:hidden"
                    sizes="(max-width: 767px) 100vw, 1px"
                  />
                </>
              ) : (
                <Image
                  src={resolveDisplayImage(categoryBanner.bannerImage)}
                  alt={categoryBanner.bannerTitle}
                  fill
                  priority
                  fetchPriority="high"
                  className="object-cover"
                  sizes="100vw"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 z-10 p-6 md:p-10">
                <div className="max-w-2xl space-y-2">
                  <span className="inline-flex border border-line/70 bg-surface/90 px-3 py-1 text-xs uppercase tracking-[0.2em] text-accent-strong rounded-full font-sans font-semibold">
                    {categoryBanner.bannerKicker || 'gadget.ivo Collection'}
                  </span>
                  <h1 className="text-3xl font-heading font-normal tracking-tight text-white md:text-5xl">
                    {categoryBanner.bannerTitle}
                  </h1>
                  {categoryBanner.bannerDescription ? (
                    <p className="max-w-xl text-xs sm:text-sm leading-relaxed text-white/90">
                      {categoryBanner.bannerDescription}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs font-sans text-ink-soft mb-5">
          <Link href="/" className="hover:text-accent transition-colors">Home</Link>
          <ChevronRight className="w-3 h-3 text-line" />
          <Link href="/category" className="hover:text-accent transition-colors">Collections</Link>
          <ChevronRight className="w-3 h-3 text-line" />
          <span className="text-ink font-medium">{categoryName}</span>
        </nav>

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line/40 pb-6 mb-6">
          <div>
            <h1 className="text-3xl md:text-5xl font-heading font-normal tracking-tight text-ink">
              {categoryName}
            </h1>
            <p className="text-ink-soft font-sans text-xs sm:text-sm mt-2">
              {loading ? (
                <span className="inline-block h-4 w-32 animate-pulse rounded bg-surface-2" />
              ) : (
                <>
                  Showing {filtered.length === 0 ? 0 : pageStart + 1}–{Math.min(pageStart + PRODUCTS_PER_PAGE, filtered.length)} of{' '}
                  {filtered.length} product{filtered.length !== 1 ? 's' : ''} · Genuine &amp; Warranty Backed
                </>
              )}
            </p>
          </div>
          <ProductFilters
            onApply={handleApplyFilters}
            value={activeFilters}
            productCount={loading ? undefined : filtered.length}
          />
        </div>

        {/* Subcategory pills */}
        {subcategories.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-7">
            <span className="rounded-full px-4 py-1.5 text-xs font-sans font-semibold border border-accent bg-accent text-surface shadow-xs">
              All
            </span>
            {subcategories.map((sub) => (
              <Link
                key={sub.id}
                href={`/category/${sub.slug}`}
                className="rounded-full px-4 py-1.5 text-xs font-sans font-medium border border-line/45 bg-card text-ink hover:border-accent hover:text-accent transition-all shadow-xs"
              >
                {sub.name}
              </Link>
            ))}
          </div>
        )}

        {/* Products Grid with crisp 1:1 Square Product Images */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-6">
            {Array(8).fill(0).map((_, i) => (
              <div key={i} className="rounded-2xl border border-line/30 bg-card p-2 sm:p-3 space-y-2.5 shadow-xs">
                <div className="aspect-square animate-pulse rounded-xl bg-surface-2/60" />
                <div className="h-4 w-3/4 animate-pulse rounded bg-surface-2/50" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-surface-2/50" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center text-ink-soft rounded-2xl border border-line/45 bg-card shadow-xs">
            <p className="mb-4 text-2xl font-heading text-ink">No products in this category</p>
            <Link
              href="/category"
              className="inline-flex rounded-full bg-accent px-6 py-2.5 text-xs font-sans font-semibold uppercase tracking-[0.14em] text-surface hover:bg-accent-strong transition-colors"
            >
              Browse all collections
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-7 md:gap-5">
              {paginated.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </>
        )}
      </div>
    </main>
  );
}
