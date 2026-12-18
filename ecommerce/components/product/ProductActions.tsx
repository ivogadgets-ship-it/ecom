'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Heart, Minus, Plus } from 'lucide-react';
import { AddToCartButton } from './AddToCartButton';
import { Product } from '@/lib/api/home';
import { NoticeBanner } from '@/components/ui/NoticeBanner';
import { useCartStore } from '@/store/cartStore';
import { useUserStore } from '@/store/userStore';
import { isProductWishlisted, toggleWishlistProduct } from '@/lib/api/wishlist';

interface ProductActionsProps {
  product: Product;
  isStickyMobile?: boolean;
  selectedVariant?: {
    id?: string;
    price?: number;
    stock?: number;
    allowPreorder?: boolean;
    label?: string;
    image?: string;
  } | null;
}

export function ProductActions({ product, isStickyMobile, selectedVariant }: ProductActionsProps) {
  const router = useRouter();
  const addItem = useCartStore((state) => state.addItem);
  const { user, setAuthModalOpen } = useUserStore();
  const effectivePrice = selectedVariant?.price ?? product.price;
  const effectiveStock = selectedVariant?.stock ?? product.stock;
  const effectiveVariantId = selectedVariant?.id ?? product.variantId;
  const allowPreorder = selectedVariant?.allowPreorder ?? product.allow_preorder;
  const isPreorder = effectiveStock === 0 && allowPreorder;
  const maxSelectableQuantity = effectiveStock > 0 ? effectiveStock : allowPreorder ? 10 : 1;
  const [quantity, setQuantity] = useState(1);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [wishlistNotice, setWishlistNotice] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    setQuantity(1);
  }, [effectiveVariantId]);

  useEffect(() => {
    let cancelled = false;

    async function loadWishlistState() {
      if (!user) {
        if (!cancelled) setIsWishlisted(false);
        return;
      }

      try {
        const saved = await isProductWishlisted(user, product.id);
        if (!cancelled) {
          setIsWishlisted(saved);
        }
      } catch {
        if (!cancelled) {
          setIsWishlisted(false);
        }
      }
    }

    loadWishlistState();

    return () => {
      cancelled = true;
    };
  }, [user, product.id]);

  const decrementQuantity = () => setQuantity((current) => Math.max(1, current - 1));
  const incrementQuantity = () => setQuantity((current) => Math.min(maxSelectableQuantity, current + 1));

  async function handleWishlist() {
    setWishlistNotice(null);

    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    setWishlistLoading(true);

    try {
      const result = await toggleWishlistProduct(user, product.id);
      setIsWishlisted(result.isWishlisted);

      // Meta Pixel AddToWishlist Tracking
      if (result.isWishlisted && typeof window !== 'undefined') {
        const fbq = (window as Window & { fbq?: (event: string, action: string, params?: object) => void }).fbq;
        if (fbq) {
          fbq('track', 'AddToWishlist', {
            content_name: product.name,
            content_ids: [product.id],
            content_type: 'product',
            value: product.price,
            currency: 'INR'
          });
        }
      }

      setWishlistNotice({
        tone: 'success',
        message: result.isWishlisted ? 'Saved to wishlist.' : 'Removed from wishlist.',
      });
    } catch (error) {
      setWishlistNotice({
        tone: 'error',
        message: error instanceof Error ? error.message : 'Could not update wishlist.',
      });
    } finally {
      setWishlistLoading(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-4">
        {wishlistNotice ? (
          <NoticeBanner tone={wishlistNotice.tone} onDismiss={() => setWishlistNotice(null)}>
            {wishlistNotice.message}
          </NoticeBanner>
        ) : null}

        {isPreorder ? (
          <NoticeBanner tone="info">
            <span className="font-medium text-ink">This product is available on preorder.</span>{' '}
            Reserve it now and we will contact you when it is ready to ship.
          </NoticeBanner>
        ) : null}

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center rounded-full border border-line/60 bg-card px-1">
            <button
              type="button"
              onClick={decrementQuantity}
              disabled={quantity <= 1}
              className="p-2.5 text-ink-soft transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Decrease quantity"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-8 text-center text-sm font-semibold text-ink tabular-nums">{quantity}</span>
            <button
              type="button"
              onClick={incrementQuantity}
              disabled={quantity >= maxSelectableQuantity}
              className="p-2.5 text-ink-soft transition-colors hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Increase quantity"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleWishlist}
            disabled={wishlistLoading}
            aria-label={isWishlisted ? 'Saved to wishlist' : 'Add to wishlist'}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
              isWishlisted ? 'border-accent text-accent bg-surface-2' : 'border-line/60 bg-card text-ink hover:border-accent hover:text-accent'
            } disabled:opacity-60`}
          >
            <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>

          <span className="text-xs font-sans text-ink-soft">
            {effectiveStock > 0 ? `${effectiveStock} in stock` : allowPreorder ? 'Preorder' : 'Out of stock'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <AddToCartButton
            product={product}
            selectedSize={null}
            quantity={quantity}
            selectedVariantId={effectiveVariantId}
            selectedVariantPrice={effectivePrice}
            selectedVariantStock={effectiveStock}
            selectedVariantAllowPreorder={selectedVariant?.allowPreorder}
            selectedVariantLabel={selectedVariant?.label}
            selectedVariantImage={selectedVariant?.image}
          />
          <button
            type="button"
            disabled={effectiveStock === 0 && !allowPreorder}
            onClick={() => {
              addItem({
                id: product.id,
                slug: product.slug,
                name: product.name,
                price: effectivePrice,
                image: selectedVariant?.image || product.image,
                quantity,
                stock: effectiveStock ?? undefined,
                variantId: effectiveVariantId || undefined,
                variantLabel: selectedVariant?.label || undefined,
                is_free_delivery: product.is_free_delivery,
              });
              router.push('/checkout');
            }}
            className="w-full rounded-full py-3.5 px-6 bg-accent hover:bg-accent-strong text-white text-xs font-sans font-semibold tracking-[0.14em] uppercase transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Buy Now
          </button>
        </div>
      </div>

      {isStickyMobile && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-surface/95 backdrop-blur-md border-t border-line/45 z-[90] flex items-center gap-4 md:hidden animate-in slide-in-from-bottom-full duration-300">
          <div className="flex-1 min-w-0">
            <span className="block text-[11px] font-sans text-ink-soft truncate">{product.name}</span>
            <span className="block font-sans font-semibold text-ink tabular-nums">₹{effectivePrice.toLocaleString('en-IN')} × {quantity}</span>
          </div>
          <div className="flex-1">
             <AddToCartButton
               product={product}
               selectedSize={null}
               quantity={quantity}
               selectedVariantId={effectiveVariantId}
               selectedVariantPrice={effectivePrice}
               selectedVariantStock={effectiveStock}
               selectedVariantAllowPreorder={selectedVariant?.allowPreorder}
               selectedVariantLabel={selectedVariant?.label}
               selectedVariantImage={selectedVariant?.image}
             />
          </div>
        </div>
      )}
    </>
  );
}
