"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Share2, Star, Truck, BadgeCheck, ShieldCheck, RotateCcw } from "lucide-react";
import { Product } from "@/lib/api/home";
import { ProductActions } from "@/components/product/ProductActions";
import { NoticeBanner } from "@/components/ui/NoticeBanner";

type OptionSchema = { name: string; values: string[] };
type OptionValueState = {
  disabled: boolean;
  badge?: string;
  reason?: string;
};

function formatVariantLabel(options: Record<string, string> = {}) {
  const entries = Object.entries(options);
  if (entries.length === 0) return undefined;
  return entries.map(([name, value]) => `${name}: ${value}`).join(' / ');
}

function getOptionImage(variants: Product["variants"], optionName: string, optionValue: string, fallbackImage?: string) {
  const variant = variants?.find((v) => v.options?.[optionName] === optionValue && v.images && v.images.length > 0);
  return variant?.images?.[0] || fallbackImage;
}

function resolveVariant(variants: Product["variants"] = [], selected: Record<string, string>) {
  return variants.find((v) => {
    const opts = v.options || {};
    return Object.keys(selected).every((key) => opts[key] === selected[key]);
  });
}

function getOptionValueState(
  variants: Product["variants"] = [],
  selected: Record<string, string>,
  optionName: string,
  optionValue: string
): OptionValueState {
  const matchingVariants = variants.filter((variant) => {
    const options = variant.options || {};
    if (options[optionName] !== optionValue) return false;

    return Object.entries(selected).every(([key, value]) => {
      if (key === optionName) return true;
      return options[key] === value;
    });
  });

  if (matchingVariants.length === 0) {
    return {
      disabled: true,
      badge: "Unavailable",
      reason: "This option combination does not exist.",
    };
  }

  const hasInStockVariant = matchingVariants.some((variant) => (variant.stock || 0) > 0);
  if (hasInStockVariant) {
    return { disabled: false };
  }

  return {
    disabled: true,
    badge: "Sold Out",
    reason: "This option is currently out of stock.",
  };
}

export default function VariantSelectorShell({
  product,
  optionSchema,
  initialSelection,
}: {
  product: Product;
  optionSchema: OptionSchema[];
  initialSelection: Record<string, string>;
}) {
  const [selected, setSelected] = useState<Record<string, string>>(initialSelection);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [shareState, setShareState] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const selectedVariant = useMemo(
    () => resolveVariant(product.variants, selected),
    [product.variants, selected]
  );

  const isUnavailable = optionSchema.length > 0 && !selectedVariant;
  const allowPreorder = false;
  const isSoldOut = !isUnavailable && (selectedVariant?.stock ?? product.stock ?? 0) === 0 && !allowPreorder;
  const isPreorder = !isUnavailable && (selectedVariant?.stock ?? product.stock ?? 0) === 0 && allowPreorder;
  const price = selectedVariant?.price ?? product.price ?? 0;
  const compareAt = selectedVariant?.compare_at_price ?? product.original_price;
  const discount = compareAt && compareAt > price ? Math.round(((compareAt - price) / compareAt) * 100) : 0;
  const images =
    selectedVariant?.images && selectedVariant.images.length > 0
      ? selectedVariant.images
      : product.images && product.images.length > 0
        ? product.images
        : [product.image];
  const activeImage = images[activeImageIndex] || images[0];
  const currentStock = selectedVariant?.stock ?? product.stock ?? 0;
  const selectedVariantLabel =
    selectedVariant?.title && selectedVariant.title !== 'Default Variant'
      ? selectedVariant.title
      : formatVariantLabel(selectedVariant?.options);

  const [isSharing, setIsSharing] = useState(false);

  useEffect(() => {
    setActiveImageIndex(0);
    setShareState(null);
  }, [product.id]);

  useEffect(() => {
    setActiveImageIndex(0);
  }, [selectedVariant?.id]);

  async function handleShare() {
    if (isSharing) return;

    const shareUrl = window.location.href;
    const shareText = [product.brand, selectedVariantLabel, `₹${price.toFixed(0)}`]
      .filter(Boolean)
      .join(" • ");

    setIsSharing(true);
    try {
      if (navigator.share) {
        await navigator.share({
          title: product.name,
          text: shareText || product.name,
          url: shareUrl,
        });
        setShareState({
          tone: "success",
          message: `${product.name} is ready to share.`,
        });
        return;
      }

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setShareState({
          tone: "success",
          message: "Product link copied to clipboard.",
        });
        return;
      }

      throw new Error("Sharing is not supported in this browser.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      setShareState({
        tone: "error",
        message:
          error instanceof Error && error.message
            ? error.message
            : "Could not share this product right now.",
      });
    } finally {
      setIsSharing(false);
    }
  }

  return (
    <main className="w-full bg-surface text-ink min-h-screen">
      <div className="max-w-7xl mx-auto px-4 md:px-12 py-10 md:py-16">
        <style>{`
          @keyframes fadeImage {
            from { opacity: 0; transform: scale(0.98); }
            to { opacity: 1; transform: scale(1); }
          }
          .animate-fade-image {
            animation: fadeImage 0.35s ease-out forwards;
          }
        `}</style>

        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-ink-soft mb-8 font-sans">
          <Link href="/" className="hover:text-accent transition-colors">Home</Link>
          <ChevronRight className="w-3 h-3 text-line" />
          <Link href="/products" className="hover:text-accent transition-colors">Gadgets</Link>
          <ChevronRight className="w-3 h-3 text-line" />
          <span className="text-ink font-medium truncate">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-16">
          {/* Left: Crisp 1:1 Square Product Gallery */}
          <div className="space-y-3">
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-surface-2/40 border border-line/45 shadow-sm">
              <Image
                key={activeImage}
                src={activeImage}
                alt={product.name}
                fill
                className="object-cover animate-fade-image"
                sizes="(max-width: 768px) 100vw, 50vw"
                priority
                fetchPriority="high"
              />
              {discount > 0 && !isSoldOut && (
                <span className="absolute top-4 left-4 bg-accent text-surface text-[10px] font-sans font-semibold uppercase tracking-[0.14em] px-3 py-1 rounded-full shadow-sm z-10">
                  {discount}% OFF
                </span>
              )}
              {isSoldOut && (
                <span className="absolute top-4 left-4 bg-ink text-surface text-[10px] font-sans font-semibold uppercase tracking-[0.14em] px-3 py-1 rounded-full shadow-sm z-10">
                  SOLD OUT
                </span>
              )}
            </div>

            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-2.5">
                {images.map((img, i) => {
                  const isActive = i === activeImageIndex;

                  return (
                    <button
                      key={`${img}-${i}`}
                      type="button"
                      onClick={() => setActiveImageIndex(i)}
                      className={`relative aspect-square overflow-hidden rounded-xl bg-card transition-all ${
                        isActive
                          ? "border-2 border-accent shadow-sm"
                          : "border border-line/40 hover:border-accent/70"
                      }`}
                      aria-label={`View image ${i + 1} of ${images.length}`}
                    >
                      <Image
                        src={img}
                        alt={`${product.name} view ${i + 1}`}
                        fill
                        className="object-cover"
                        sizes="100px"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Product Details */}
          <div className="flex flex-col">
            <span className="text-accent text-xs font-sans uppercase tracking-[0.2em] font-semibold mb-1.5">
              {product.brand || 'gadget.ivo'}
            </span>

            <h1 className="text-2xl md:text-4xl font-heading font-normal tracking-tight text-ink leading-tight mb-3">
              {product.name}
            </h1>

            {(product.rating ?? 0) > 0 && (
              <div className="flex items-center gap-2 mb-4">
                <div className="flex items-center text-line">
                  {Array(5)
                    .fill(0)
                    .map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${i < Math.round(product.rating!) ? "fill-current" : "text-surface-2"}`}
                      />
                    ))}
                </div>
                <span className="text-ink-soft font-sans text-xs">
                  {product.rating} ({product.review_count || 1} verified customer reviews)
                </span>
              </div>
            )}

            {/* Price */}
            <div className="flex items-baseline gap-3 mb-5 pb-5 border-b border-line/40">
              <span className="font-sans text-3xl font-bold text-ink tabular-nums">
                ₹{price.toLocaleString('en-IN')}
              </span>
              {compareAt != null && compareAt > price && (
                <span className="font-sans text-base text-ink-muted line-through tabular-nums">
                  ₹{compareAt.toLocaleString('en-IN')}
                </span>
              )}
              {discount > 0 && (
                <span className="font-sans text-accent-strong text-xs font-semibold uppercase tracking-wider bg-surface-2 px-2.5 py-0.5 rounded">
                  Save ₹{(compareAt! - price).toLocaleString('en-IN')}
                </span>
              )}
            </div>

            {/* Benefits Pills */}
            <div className="flex flex-wrap items-center gap-2.5 mb-6">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line/45 bg-surface-2/70 px-3 py-1 text-[11px] font-sans font-medium text-ink">
                <Truck className="h-3.5 w-3.5 text-accent" />
                Free Shipping Above ₹999
              </span>
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 rounded-full border border-line/45 bg-card px-3 py-1 text-[11px] font-sans font-semibold text-ink-soft transition-colors hover:border-accent hover:text-accent"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share
              </button>
            </div>

            {shareState ? (
              <NoticeBanner
                tone={shareState.tone}
                className="mb-6"
                onDismiss={() => setShareState(null)}
              >
                {shareState.message}
              </NoticeBanner>
            ) : null}

            {/* Variant options */}
            {optionSchema.length > 0 && (
              <div className="space-y-4 mb-6">
                {optionSchema.map((opt) => (
                  <div key={opt.name} className="flex flex-col gap-2">
                    <label className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-soft font-sans">
                      {opt.name}
                    </label>
                    <div className="flex flex-wrap gap-2.5">
                      {opt.values.map((val) => {
                        const active = selected[opt.name] === val;
                        const optionState = getOptionValueState(product.variants, selected, opt.name, val);
                        const optionImage = getOptionImage(product.variants, opt.name, val, product.image);
                        return (
                          <span key={val} title={optionState.reason} className="inline-flex">
                            <button
                              type="button"
                              disabled={optionState.disabled}
                              aria-label={optionState.reason ? `${val} - ${optionState.reason}` : val}
                              onClick={() => setSelected((prev) => ({ ...prev, [opt.name]: val }))}
                              className={`px-3.5 py-2 border text-sm font-sans font-semibold rounded-xl transition-all duration-200 ${
                                optionState.disabled
                                  ? "border-surface-2 bg-surface-2/40 text-ink-muted cursor-not-allowed opacity-60"
                                  : active
                                    ? "border-accent text-ink bg-card ring-1 ring-accent shadow-xs"
                                    : "border-line/50 bg-card/85 text-ink-soft hover:border-accent hover:text-ink"
                              }`}
                            >
                              <span className="flex items-center gap-3">
                                {optionImage && (
                                  <span className="relative w-8 h-8 overflow-hidden rounded-lg flex-shrink-0 border border-line/40">
                                    <Image src={optionImage} alt={val} fill className="object-cover" sizes="32px" />
                                  </span>
                                )}
                                <span className="flex flex-col items-start gap-1">
                                  <span>{val}</span>
                                  {optionState.badge && (
                                    <span className="rounded-full px-2 py-0.5 text-[10px] uppercase tracking-widest bg-surface-2 text-ink-muted">
                                      {optionState.badge}
                                    </span>
                                  )}
                                </span>
                              </span>
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Stock & Actions */}
            <div className="mb-6">
              <div className="flex items-center gap-2 text-sm text-ink-soft font-sans mb-6">
                <div
                  className={`w-2 h-2 rounded-full ${
                    isUnavailable ? "bg-ink-muted" : isSoldOut ? "bg-accent" : isPreorder ? "bg-line" : "bg-[#2C6E49]"
                  }`}
                />
                {isUnavailable
                  ? "This combination is unavailable"
                  : isSoldOut
                    ? "Currently out of stock"
                    : isPreorder
                      ? "Available for Preorder — Ships in 3 weeks"
                      : currentStock <= 5
                        ? `Only ${currentStock} left in stock!`
                        : "In Stock"}
              </div>

              <ProductActions
                product={product}
                isStickyMobile
                selectedVariant={{
                  id: selectedVariant?.id,
                  price,
                  stock: isUnavailable ? 0 : currentStock,
                  allowPreorder,
                  label: selectedVariantLabel,
                  image: images[0] || product.image,
                }}
              />
            </div>

            {/* Trust Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8 py-5 border-y border-line/30 bg-card rounded-2xl px-4">
              {[
                { Icon: BadgeCheck, title: "100% Genuine", sub: "Sealed & original" },
                { Icon: ShieldCheck, title: "Warranty", sub: "Brand / seller backed" },
                { Icon: Truck, title: "Fast Delivery", sub: "Pan-India shipping" },
                { Icon: RotateCcw, title: "Easy Replacement", sub: "DOA & defects" },
              ].map(({ Icon, title, sub }) => (
                <div key={title} className="flex flex-col items-center gap-1.5 text-center">
                  <Icon className="w-5 h-5 text-ink stroke-[1.6]" />
                  <span className="text-[11px] font-sans font-semibold text-ink">{title}</span>
                  <span className="text-[10px] text-ink-soft">{sub}</span>
                </div>
              ))}
            </div>

            {/* Product Details */}
            <div className="space-y-4 text-sm font-sans">
              <div className="pb-4 border-b border-line/35">
                <h3 className="font-heading tracking-[0.06em] text-sm uppercase mb-2 text-ink">About This Product</h3>
                <p className="text-ink-soft leading-relaxed text-xs sm:text-sm">
                  {product.description || "Genuine product, quality-checked before dispatch and shipped in original sealed packaging."}
                </p>
              </div>

              <div className="pb-4 border-b border-line/35">
                <h3 className="font-heading tracking-[0.06em] text-sm uppercase mb-2 text-ink">Key Specifications</h3>
                <p className="text-ink-soft text-xs sm:text-sm leading-relaxed">
                  {product.material || "See the product images and description for full specifications."}
                </p>
              </div>

              <div className="pb-4 border-b border-line/35">
                <h3 className="font-heading tracking-[0.06em] text-sm uppercase mb-2 text-ink">Warranty &amp; Care</h3>
                <p className="text-ink-soft text-xs sm:text-sm leading-relaxed">
                  {product.care_instructions || "Covered by brand or seller warranty against manufacturing defects. Use a certified charger and keep away from moisture beyond the rated IP level."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
