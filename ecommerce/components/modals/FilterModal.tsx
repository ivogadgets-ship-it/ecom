'use client';

import { X } from 'lucide-react';
import { useState } from 'react';
import type { Category } from '@/lib/api/home';

export interface ExtendedFilters {
  priceRange: string;
  sizes: string[];
  categoryId?: string;
  subcategoryId?: string;
  sort?: string;
  maxPrice?: number | null;
}

interface FilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (filters: ExtendedFilters) => void;
  categories?: Category[];
  initialFilters?: ExtendedFilters;
}

function FilterModalContent({
  onClose,
  onApply,
  categories,
  initialFilters,
}: Omit<FilterModalProps, 'isOpen'>) {
  const [priceRange, setPriceRange] = useState<string>(initialFilters?.priceRange || 'all');
  const [selectedCategory, setSelectedCategory] = useState<string>(initialFilters?.categoryId || '');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>(initialFilters?.subcategoryId || '');
  const [sort, setSort] = useState<string>(initialFilters?.sort || 'featured');
  const [maxPrice, setMaxPrice] = useState<number | null>(initialFilters?.maxPrice ?? null);

  const handleApply = () => {
    onApply({
      priceRange,
      sizes: [],
      categoryId: selectedCategory,
      subcategoryId: selectedSubcategory,
      sort,
      maxPrice,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex justify-end bg-black/55 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-sm h-full bg-surface border-l border-line/45 flex flex-col animate-in slide-in-from-right duration-300 shadow-2xl">
        <div className="flex items-center justify-between p-6 border-b border-line/35 bg-surface-2/55">
          <h2 className="text-2xl font-heading font-normal text-ink">Refine Collection</h2>
          <button
            type="button"
            aria-label="Close filters"
            onClick={onClose}
            className="p-2 rounded-full text-ink-soft hover:text-accent hover:bg-surface-2/70 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-7 text-sm font-sans">
          {/* Sort */}
          <div className="space-y-3">
            <label htmlFor="modal-sort" className="block text-xs font-semibold tracking-[0.18em] uppercase text-accent-strong">
              Sort By
            </label>
            <select
              id="modal-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-full bg-card border border-line/60 rounded-xl px-4 py-3 outline-none focus:border-accent text-xs font-medium text-ink"
            >
              <option value="featured">Featured</option>
              <option value="new">New Arrivals</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>

          {categories && categories.length > 0 && (
            <div className="space-y-4">
              <label htmlFor="modal-category" className="block text-xs font-semibold tracking-[0.18em] uppercase text-accent-strong">
                Category
              </label>
              <select
                id="modal-category"
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setSelectedSubcategory('');
                }}
                className="w-full bg-card border border-line/60 rounded-xl px-4 py-3 outline-none focus:border-accent text-xs font-medium text-ink"
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option value={cat.id} key={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              {selectedCategory && categories.find((c) => c.id === selectedCategory)?.subcategories?.length ? (
                <div className="pt-2">
                  <label htmlFor="modal-subcategory" className="block text-xs font-semibold tracking-[0.18em] uppercase text-accent-strong mb-3">
                    Subcategory
                  </label>
                  <select
                    id="modal-subcategory"
                    value={selectedSubcategory}
                    onChange={(e) => setSelectedSubcategory(e.target.value)}
                    className="w-full bg-card border border-line/60 rounded-xl px-4 py-3 outline-none focus:border-accent text-xs font-medium text-ink"
                  >
                    <option value="">All Subcategories</option>
                    {categories
                      .find((c) => c.id === selectedCategory)
                      ?.subcategories?.map((sub) => (
                        <option value={sub.id} key={sub.id}>
                          {sub.name}
                        </option>
                      ))}
                  </select>
                </div>
              ) : null}
            </div>
          )}

          {/* Price Filter */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold tracking-[0.18em] uppercase text-accent-strong">Price Range</h3>
            <div className="space-y-2.5">
              {[
                { id: 'all', label: 'All Prices' },
                { id: 'under-1799', label: 'Under ₹1,799' },
                { id: '1799-2000', label: '₹1,800 – ₹2,000' },
                { id: 'over-2000', label: 'Above ₹2,000' },
              ].map((option) => {
                const isSelected =
                  option.id === 'under-1799'
                    ? maxPrice === 1799 || priceRange === 'under-1799'
                    : !maxPrice && priceRange === option.id;

                return (
                  <label
                    key={option.id}
                    className={`flex items-center gap-3 cursor-pointer rounded-xl border px-4 py-3 transition-all ${
                      isSelected
                        ? 'border-accent bg-card text-ink font-medium'
                        : 'border-line/45 bg-card/70 text-ink-soft hover:border-accent/60'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                        isSelected ? 'border-accent' : 'border-line'
                      }`}
                    >
                      {isSelected && <div className="w-2 h-2 rounded-full bg-accent" />}
                    </div>
                    <input
                      type="radio"
                      className="sr-only"
                      checked={isSelected}
                      onChange={() => {
                        if (option.id === 'under-1799') {
                          setMaxPrice(1799);
                          setPriceRange('all');
                        } else {
                          setMaxPrice(null);
                          setPriceRange(option.id);
                        }
                      }}
                    />
                    <span className="text-xs sm:text-sm">{option.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-line/35 bg-card flex gap-3">
          <button
            type="button"
            onClick={() => {
              setPriceRange('all');
              setSelectedCategory('');
              setSelectedSubcategory('');
              setSort('featured');
              setMaxPrice(null);
            }}
            className="w-1/3 rounded-full py-3.5 text-xs font-semibold tracking-[0.14em] uppercase border border-line text-ink-soft hover:bg-surface-2/60 transition-colors"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="flex-1 rounded-full py-3.5 text-xs font-semibold tracking-[0.16em] uppercase bg-accent hover:bg-accent-strong text-surface transition-colors shadow-sm"
          >
            Show Results
          </button>
        </div>
      </div>
    </div>
  );
}

export function FilterModal({ isOpen, onClose, onApply, categories, initialFilters }: FilterModalProps) {
  if (!isOpen) return null;

  return (
    <FilterModalContent
      onClose={onClose}
      onApply={onApply}
      categories={categories}
      initialFilters={initialFilters}
    />
  );
}
