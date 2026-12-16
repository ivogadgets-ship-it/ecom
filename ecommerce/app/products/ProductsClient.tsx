'use client';

import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { Product, Category } from '@/lib/api/home';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductFilters } from '@/components/product/ProductFilters';
import type { ExtendedFilters } from '@/components/modals/FilterModal';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

const DEFAULT_FILTERS: ExtendedFilters = {
  priceRange: 'all',
  sizes: [],
  sort: 'featured',
  maxPrice: null,
};

const PRODUCTS_PER_PAGE = 12;

function normalizeForSearch(value: string) {
  return value
    .toLowerCase()
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesSearch(product: Product, query: string) {
  if (!query) return true;
  const normalizedQuery = normalizeForSearch(query);
  const searchableText = normalizeForSearch(
    [
      product.name,
      product.brand,
      product.material,
      product.collection,
      ...(product.variants?.flatMap((v) => Object.values(v.options || {})) || []),
    ]
      .filter(Boolean)
      .join(' ')
  );
  return searchableText.includes(normalizedQuery);
}

function matchesSelectedSizes(product: Product, sizes: string[]) {
  if (sizes.length === 0) return true;
  return (
    product.variants?.some((v) =>
      Object.values(v.options || {}).some((val) => sizes.includes(String(val).toUpperCase()))
    ) ?? false
  );
}

function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  function getPageNumbers() {
    const pages: (number | '...')[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('...');
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (currentPage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  }

  const pages = getPageNumbers();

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
          {pages.map((p, i) =>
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
                aria-label={`Go to page ${p}`}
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

export function ProductsClient({
  initialProducts,
  initialCategories,
}: {
  initialProducts: Product[];
  initialCategories: Category[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [products] = useState<Product[]>(initialProducts);
  const [categories] = useState<Category[]>(initialCategories);
  const [searchText, setSearchText] = useState(() => searchParams.get('search') || '');
  const [filters, setFilters] = useState<ExtendedFilters>(() => {
    const categorySlugParam = searchParams.get('category')?.trim().toLowerCase() || '';
    const subcategorySlugParam = searchParams.get('subcategory')?.trim().toLowerCase() || '';
    const sortParam = searchParams.get('sort')?.trim() || 'featured';
    const maxPriceParam = Number(searchParams.get('maxPrice'));

    const matchedCategory = categorySlugParam
      ? initialCategories.find(
          (cat) => cat.slug.toLowerCase() === categorySlugParam || cat.id === categorySlugParam
        )
      : undefined;
    const matchedSubcategory =
      matchedCategory && subcategorySlugParam
        ? matchedCategory.subcategories?.find(
            (sub) => sub.slug.toLowerCase() === subcategorySlugParam || sub.id === subcategorySlugParam
          )
        : undefined;

    return {
      priceRange: 'all',
      sizes: [],
      categoryId: matchedCategory?.id || '',
      subcategoryId: matchedSubcategory?.id || '',
      sort: sortParam,
      maxPrice: Number.isFinite(maxPriceParam) && maxPriceParam > 0 ? maxPriceParam : null,
    };
  });
  const [filtersResetKey, setFiltersResetKey] = useState(0);
  const [currentPage, setCurrentPage] = useState(() => Math.max(1, Number(searchParams.get('page') || 1)));

  const deferredSearchText = useDeferredValue(searchText);
  const activeCategoryObj = useMemo(
    () => categories.find((cat) => cat.id === filters.categoryId),
    [categories, filters.categoryId]
  );

  function updateParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === '') {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    }
    const nextUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
    router.replace(nextUrl, { scroll: false });
  }

  useEffect(() => {
    const query = searchParams.get('search');
    if (query && query.trim().length >= 2) {
      if (typeof window !== 'undefined') {
        const fbq = (window as Window & { fbq?: (event: string, action: string, params?: object) => void }).fbq;
        if (fbq) {
          fbq('track', 'Search', {
            search_string: query.trim(),
          });
        }
      }
    }
  }, [searchParams]);

  const filtered = useMemo(() => {
    let result = [...products];

    if (deferredSearchText.trim()) {
      result = result.filter((p) => matchesSearch(p, deferredSearchText));
    }

    if (filters.categoryId) {
      result = result.filter(
        (p) => p.categoryId === filters.categoryId || p.parentCategoryId === filters.categoryId
      );
    }

    if (filters.subcategoryId) {
      result = result.filter((p) => p.categoryId === filters.subcategoryId);
    }

    if (filters.sizes.length > 0) {
      result = result.filter((p) => matchesSelectedSizes(p, filters.sizes));
    }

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

    return result;
  }, [deferredSearchText, filters, products]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * PRODUCTS_PER_PAGE;
  const pageEnd = pageStart + PRODUCTS_PER_PAGE;
  const paginated = filtered.slice(pageStart, pageEnd);

  function handlePageChange(page: number) {
    const next = Math.min(totalPages, Math.max(1, page));
    setCurrentPage(next);
    updateParams({ page: next === 1 ? null : String(next) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const syncFilterUrl = (nextFilters: ExtendedFilters) => {
    const cat = categories.find((c) => c.id === nextFilters.categoryId);
    const sub = cat?.subcategories?.find((s) => s.id === nextFilters.subcategoryId);
    updateParams({
      category: cat?.slug || null,
      subcategory: sub?.slug || null,
      sort: nextFilters.sort && nextFilters.sort !== 'featured' ? nextFilters.sort : null,
      maxPrice: nextFilters.maxPrice ? String(nextFilters.maxPrice) : null,
      page: null,
    });
  };

  const handleApplyFilters = (nextFilters: ExtendedFilters) => {
    setFilters(nextFilters);
    setCurrentPage(1);
    syncFilterUrl(nextFilters);
  };

  const handleCategorySelect = (categoryId: string) => {
    const nextFilters: ExtendedFilters = {
      ...filters,
      categoryId,
      subcategoryId: '',
    };
    setFilters(nextFilters);
    setCurrentPage(1);
    syncFilterUrl(nextFilters);
  };

  const handleSubcategorySelect = (subcategoryId: string) => {
    const nextFilters: ExtendedFilters = {
      ...filters,
      subcategoryId,
    };
    setFilters(nextFilters);
    setCurrentPage(1);
    syncFilterUrl(nextFilters);
  };

  const handleClearAll = () => {
    setFilters({ ...DEFAULT_FILTERS, categoryId: '', subcategoryId: '', maxPrice: null });
    setSearchText('');
    setFiltersResetKey((k) => k + 1);
    setCurrentPage(1);
    updateParams({ search: null, category: null, subcategory: null, sort: null, maxPrice: null, page: null });
  };

  const pageHeading = filters.maxPrice
    ? `Under ₹${filters.maxPrice.toLocaleString('en-IN')}`
    : activeCategoryObj
      ? activeCategoryObj.name
      : 'All Gadgets';

  return (
    <main className="w-full bg-surface text-ink min-h-screen">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-12 py-8 sm:py-12">
        {/* Breadcrumb */}
        <nav className="mb-5 flex items-center gap-2 text-xs font-sans text-ink-soft">
          <Link href="/" className="transition-colors hover:text-accent">Home</Link>
          <ChevronRight className="w-3 h-3 text-line" />
          <span className="text-ink font-medium">All Gadgets</span>
        </nav>

        {/* Header + Filters */}
        <div className="mb-8 flex flex-col gap-5 border-b border-line/40 pb-7">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="text-accent text-xs font-sans uppercase tracking-[0.22em] font-semibold block mb-1">
                {activeCategoryObj ? `${activeCategoryObj.name} Collection` : 'The Complete Catalogue'}
              </span>
              <h1 className="text-3xl md:text-5xl font-heading font-normal tracking-tight text-ink">
                {pageHeading}
              </h1>
              <p className="mt-2 text-xs sm:text-sm font-sans text-ink-soft">
                Showing {filtered.length === 0 ? 0 : pageStart + 1}–{Math.min(pageEnd, filtered.length)} of{' '}
                {filtered.length} product{filtered.length !== 1 ? 's' : ''}
                {searchText.trim() ? ` for "${searchText.trim()}"` : ''} · Genuine &amp; Warranty Backed
              </p>
            </div>
            <ProductFilters
              key={filtersResetKey}
              onApply={handleApplyFilters}
              categories={categories}
              value={filters}
              productCount={filtered.length}
            />
          </div>

          {/* Search bar */}
          <div className="rounded-2xl border border-line/45 bg-card p-3.5 shadow-xs">
            <div className="flex items-center gap-3">
              <Search className="h-4 w-4 shrink-0 text-accent" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => {
                  const nextSearch = e.target.value;
                  setSearchText(nextSearch);
                  setCurrentPage(1);
                  updateParams({ search: nextSearch.trim() || null, page: null });
                }}
                placeholder="Search earbuds, smartwatches, chargers, power banks..."
                className="w-full bg-transparent text-xs sm:text-sm font-sans outline-none placeholder:text-ink-muted text-ink"
              />
              {searchText || filters.categoryId || filters.subcategoryId || filters.maxPrice || (filters.priceRange && filters.priceRange !== 'all') ? (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="rounded-full border border-line/45 p-1.5 text-ink-soft transition-colors hover:border-accent hover:text-accent"
                  aria-label="Clear search and filters"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>

          {/* Category Filter Strip */}
          {categories.length > 0 && (
            <div className="space-y-2.5" role="region" aria-label="Category filter">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCategorySelect('')}
                  aria-pressed={!filters.categoryId && !filters.maxPrice}
                  className={`rounded-full px-4 py-2 text-xs font-sans font-semibold transition-all ${
                    !filters.categoryId && !filters.maxPrice
                      ? 'bg-accent text-surface shadow-xs border border-accent'
                      : 'bg-card text-ink border border-line/45 hover:border-accent hover:bg-surface-2/50'
                  }`}
                >
                  All Gadgets
                </button>
                {categories.map((cat) => {
                  const isActive = filters.categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategorySelect(cat.id)}
                      aria-pressed={isActive}
                      className={`rounded-full px-4 py-2 text-xs font-sans font-semibold transition-all ${
                        isActive
                          ? 'bg-accent text-surface shadow-xs border border-accent'
                          : 'bg-card text-ink border border-line/45 hover:border-accent hover:bg-surface-2/50'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
                {filters.maxPrice ? (
                  <button
                    type="button"
                    onClick={() => handleApplyFilters({ ...filters, maxPrice: null })}
                    className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-sans font-semibold bg-accent text-surface border border-accent"
                  >
                    <span>Under ₹{filters.maxPrice.toLocaleString('en-IN')}</span>
                    <X className="w-3 h-3" />
                  </button>
                ) : null}
              </div>

              {activeCategoryObj?.subcategories && activeCategoryObj.subcategories.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] font-sans uppercase tracking-[0.16em] text-ink-muted mr-1">
                    Refine:
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSubcategorySelect('')}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-sans font-medium transition-all ${
                      !filters.subcategoryId
                        ? 'bg-surface-2 text-ink border border-accent'
                        : 'bg-card text-ink-soft border border-line/45 hover:border-accent'
                    }`}
                  >
                    All {activeCategoryObj.name}
                  </button>
                  {activeCategoryObj.subcategories.map((sub) => {
                    const isSubActive = filters.subcategoryId === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleSubcategorySelect(sub.id)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-sans font-medium transition-all ${
                          isSubActive
                            ? 'bg-surface-2 text-ink border border-accent'
                            : 'bg-card text-ink-soft border border-line/45 hover:border-accent'
                        }`}
                      >
                        {sub.name}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Crisp 2-col Mobile / 4-col Desktop Square Image Product Grid */}
        {filtered.length === 0 ? (
          <div className="border border-line/45 bg-card rounded-2xl py-24 text-center text-ink-soft shadow-sm">
            <p className="mb-2 text-xl font-heading text-ink">No gadgets found</p>
            <p className="mb-6 text-xs text-ink-muted">Try adjusting your search or filters to explore more of our collection.</p>
            <button
              type="button"
              onClick={handleClearAll}
              className="rounded-full bg-accent text-surface px-6 py-2.5 text-xs font-sans font-semibold uppercase tracking-wide transition-colors hover:bg-accent-strong"
            >
              Clear Search &amp; Filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 gap-y-7 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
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
