'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Heart, ShoppingCart, Star } from 'lucide-react';
import { useCartStore } from '@/store/cartStore';
import { useUserStore } from '@/store/userStore';
import { toggleWishlistProduct } from '@/lib/api/wishlist';

interface ProductCardProps {
  product: {
    id: string;
    slug: string;
    name: string;
    price: number;
    original_price?: number;
    image: string;
    stock: number;
    allow_preorder: boolean;
    rating?: number;
    review_count?: number;
    variantId?: string;
    is_free_delivery?: boolean;
    material?: string;
  };
}

export function ProductCard({ product }: ProductCardProps) {
  const isSoldOut = product.stock === 0;
  const discount =
    product.original_price && product.original_price > product.price
      ? Math.round(((product.original_price - product.price) / product.original_price) * 100)
      : 0;

  const addItem = useCartStore((state) => state.addItem);
  const { user, setAuthModalOpen } = useUserStore();
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [addedAnimation, setAddedAnimation] = useState(false);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isSoldOut) return;

    addItem({
      id: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      image: product.image,
      quantity: 1,
      stock: product.stock,
      variantId: product.variantId,
      is_free_delivery: product.is_free_delivery,
    });

    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 1200);
  };

  const handleToggleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    try {
      setWishlistLoading(true);
      const res = await toggleWishlistProduct(user, product.id);
      setIsWishlisted(res.isWishlisted);
    } catch {
      // Ignore transient toggle error
    } finally {
      setWishlistLoading(false);
    }
  };

  return (
    <article className="group flex flex-col justify-between min-w-0 rounded-2xl bg-card border border-line/40 p-2 sm:p-3 shadow-xs transition-all duration-300 hover:border-accent/55 hover:shadow-sm">
      {/* Crisp 1:1 Square Product Frame inside Rounded Card */}
      <div>
        <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-surface-2/45 border border-line/25">
          <Link href={`/product/${product.slug}`} className="relative block h-full w-full">
            <Image
              src={product.image}
              alt={product.name}
              fill
              className={`object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105 ${
                isSoldOut ? 'opacity-55 grayscale-[30%]' : ''
              }`}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            />
          </Link>

          {/* Top-Left Minimal Pill Badges */}
          <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 z-10 pointer-events-none">
            {discount > 0 && !isSoldOut && (
              <span className="rounded-full bg-accent text-surface text-[10px] font-sans font-semibold uppercase tracking-[0.1em] px-2.5 py-0.5 shadow-xs">
                {discount}% OFF
              </span>
            )}
            {isSoldOut && (
              <span className="rounded-full bg-ink text-surface text-[10px] font-sans font-semibold uppercase tracking-[0.1em] px-2.5 py-0.5 shadow-xs">
                SOLD OUT
              </span>
            )}
          </div>

          {/* Wishlist Heart Top-Right */}
          <button
            type="button"
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            onClick={handleToggleWishlist}
            disabled={wishlistLoading}
            className="absolute top-2.5 right-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-surface/90 text-ink border border-line/30 shadow-xs backdrop-blur-sm transition-all duration-200 hover:scale-110 hover:text-accent"
          >
            <Heart
              className={`h-3.5 w-3.5 transition-colors ${
                isWishlisted ? 'fill-accent text-accent' : 'text-ink'
              }`}
            />
          </button>
        </div>

        {/* Title + Price & Rating */}
        <div className="pt-2.5 px-0.5 min-w-0">
          <Link
            href={`/product/${product.slug}`}
            className="block group-hover:text-accent transition-colors"
          >
            <h3 className="font-sans text-xs sm:text-[13px] font-medium text-ink leading-[1.35] line-clamp-2 min-h-[2.4rem]">
              {product.name}
            </h3>
          </Link>

          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mt-1">
            <div className="flex items-baseline gap-1.5">
              <span className="font-sans text-sm sm:text-[15px] font-semibold text-ink tabular-nums">
                ₹{product.price.toLocaleString('en-IN')}
              </span>
              {Boolean(product.original_price && product.original_price > product.price) && (
                <span className="font-sans text-[11px] text-ink-muted line-through tabular-nums">
                  ₹{product.original_price!.toLocaleString('en-IN')}
                </span>
              )}
            </div>
            {(product.rating ?? 0) > 0 && (
              <div className="flex items-center gap-0.5 text-[11px] font-sans text-ink-soft">
                <Star className="w-3 h-3 fill-line text-line" />
                <span className="font-medium text-ink">{product.rating}</span>
                {product.review_count ? <span className="text-ink-muted">({product.review_count})</span> : null}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Montserrat SemiBold Royal Burgundy Pill CTA */}
      <button
        type="button"
        onClick={handleQuickAdd}
        disabled={isSoldOut}
        className={`mt-2.5 w-full rounded-full py-2.5 px-2.5 sm:px-3 text-[10px] sm:text-[11px] font-sans font-semibold uppercase tracking-[0.08em] sm:tracking-[0.1em] flex items-center justify-center gap-1.5 sm:gap-2 transition-all shadow-xs ${
          isSoldOut
            ? 'bg-surface-2/75 text-ink-muted cursor-not-allowed'
            : addedAnimation
              ? 'bg-ink text-surface'
              : 'bg-accent hover:bg-accent-strong text-surface'
        }`}
      >
        <ShoppingCart className="h-3.5 w-3.5" />
        <span>{isSoldOut ? 'Sold Out' : addedAnimation ? 'Added to Bag' : 'Add to Cart'}</span>
      </button>
    </article>
  );
}
