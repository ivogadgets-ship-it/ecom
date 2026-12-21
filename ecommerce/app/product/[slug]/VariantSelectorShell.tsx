"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Share2, Star, CheckCircle2 } from "lucide-react";
import { Product } from "@/lib/api/home";
import { ProductActions } from "@/components/product/ProductActions";
import { NoticeBanner } from "@/components/ui/NoticeBanner";
import { resolveDisplayImage } from "@/components/ui/ImagePlaceholder";
import { ProductReviews } from "@/components/product/ProductReviews";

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
  const [activeTab, setActiveTab] = useState<"description" | "specifications" | "reviews">("description");

  useEffect(() => {
    setActiveImageIndex(0);
    setShareState(null);
    if (window.location.hash === '#reviews') {
      setActiveTab('reviews');
      return;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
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
      <div className="max-w-7xl mx-auto px-4 md:px-12 pt-6 md:pt-10 pb-12 md:pb-16">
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

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12">
          {/* Left: Vertical Thumbnails + Main Product Image */}
          <div className="md:col-span-6 flex flex-col-reverse sm:flex-row gap-3">
            {images.length > 1 && (
              <div className="flex sm:flex-col gap-2.5 sm:w-20 shrink-0 overflow-x-auto sm:overflow-visible">
                {images.map((img, i) => {
                  const isActive = i === activeImageIndex;

                  return (
                    <button
                      key={`${img}-${i}`}
                      type="button"
                      onClick={() => setActiveImageIndex(i)}
                      className={`relative aspect-square w-16 sm:w-20 shrink-0 overflow-hidden rounded-xl bg-card transition-all ${
                        isActive
                          ? "border-2 border-accent shadow-sm"
                          : "border border-line/40 hover:border-accent/70"
                      }`}
                      aria-label={`View image ${i + 1} of ${images.length}`}
                    >
                      <Image
                        src={resolveDisplayImage(img)}
                        alt={`${product.name} view ${i + 1}`}
                        fill
                        className="object-cover"
                        sizes="80px"
                      />
                    </button>
                  );
                })}
              </div>
            )}

            <div className="relative flex-1 aspect-square w-full overflow-hidden rounded-2xl bg-card border border-line/40 shadow-xs">
              <Image
                key={activeImage}
                src={resolveDisplayImage(activeImage)}
                alt={product.name}
                fill
                className="object-cover animate-fade-image"
                sizes="(max-width: 768px) 100vw, 45vw"
                priority
                fetchPriority="high"
              />
              {isSoldOut && (
                <span className="absolute top-4 left-4 bg-ink text-surface text-[10px] font-sans font-bold uppercase tracking-[0.12em] px-3 py-1 rounded-full shadow-sm z-10">
                  SOLD OUT
                </span>
              )}
            </div>
          </div>

          {/* Right: Product Details */}
          <div className="md:col-span-6 flex flex-col">
            <div className="flex items-center justify-between gap-3 mb-1.5">
              <span className="text-accent text-xs font-sans uppercase tracking-[0.18em] font-semibold">
                {product.brand || 'gadget.ivo'}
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

            <h1 className="text-2xl md:text-3xl font-heading font-bold tracking-tight text-ink leading-tight mb-2.5">
              {product.name}
            </h1>

            {(product.rating ?? 0) > 0 && (
              <div className="flex items-center gap-2 mb-4">
                <div className="flex items-center text-gold">
                  {Array(5)
                    .fill(0)
                    .map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${i < Math.round(product.rating!) ? "fill-current" : "text-line/40"}`}
                      />
                    ))}
                </div>
                <span className="text-ink-soft font-sans text-xs">
                  ({product.review_count || 1} reviews)
                </span>
              </div>
            )}

            {/* Price + Olive Discount Badge */}
            <div className="flex flex-wrap items-center gap-3 mb-5 pb-5 border-b border-line/40">
              <span className="font-sans text-3xl font-bold text-ink tabular-nums">
                ₹{price.toLocaleString('en-IN')}
              </span>
              {compareAt != null && compareAt > price && (
                <span className="font-sans text-base text-ink-muted line-through tabular-nums">
                  ₹{compareAt.toLocaleString('en-IN')}
                </span>
              )}
              {discount > 0 && (
                <span className="rounded-full bg-badge text-white text-[11px] font-sans font-bold uppercase tracking-[0.06em] px-3 py-1">
                  {discount}% OFF
                </span>
              )}
            </div>

            {/* Key Highlights */}
            <ul className="space-y-2 mb-5 text-xs sm:text-sm font-sans text-ink-soft">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-badge shrink-0" />
                <span>100% Genuine &amp; Sealed Packaging</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-badge shrink-0" />
                <span>Brand / Seller Warranty Backed</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-badge shrink-0" />
                <span>Fast Pan-India Delivery &amp; Easy Replacement</span>
              </li>
            </ul>

            {shareState ? (
              <NoticeBanner
                tone={shareState.tone}
                className="mb-5"
                onDismiss={() => setShareState(null)}
              >
                {shareState.message}
              </NoticeBanner>
            ) : null}

            {/* Variant options */}
            {optionSchema.length > 0 && (
              <div className="space-y-5 mb-6">
                {optionSchema.map((opt) => {
                  const selectedValue = selected[opt.name];
                  const isColorLike = /colou?r|finish|shade|style|design|edition|pattern/i.test(opt.name);
                  const optionImages = opt.values.map((val) =>
                    getOptionImage(product.variants, opt.name, val, undefined)
                  );
                  const hasAnyOptionImage = optionImages.some(Boolean);
                  const hasDistinctImages = new Set(optionImages.filter(Boolean)).size > 1;
                  const renderAsImageSwatches = isColorLike || hasDistinctImages || (hasAnyOptionImage && opt.values.length > 1);

                  return (
                    <div key={opt.name} className="flex flex-col gap-2.5">
                      <div className="text-sm font-sans text-ink">
                        <span className="font-bold">{opt.name}:</span>{" "}
                        <span className="font-normal text-ink-soft">{selectedValue || "Select"}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {opt.values.map((val) => {
                          const active = selectedValue === val;
                          const optionState = getOptionValueState(product.variants, selected, opt.name, val);
                          const optionImage = getOptionImage(product.variants, opt.name, val, product.image);
                          const isOutOfStockOrUnavailable = optionState.disabled;
                          const tooltipText = optionState.reason
                            ? `${val} (${optionState.badge || "Unavailable"}) — ${optionState.reason}`
                            : val;

                          if (renderAsImageSwatches && optionImage) {
                            return (
                              <button
                                key={val}
                                type="button"
                                title={tooltipText}
                                aria-label={tooltipText}
                                aria-pressed={active}
                                onClick={() => setSelected((prev) => ({ ...prev, [opt.name]: val }))}
                                className={`group relative h-14 w-14 sm:h-16 sm:w-16 rounded-full p-0.5 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 ${
                                  active
                                    ? "border-2 border-ink shadow-xs"
                                    : "border border-line/60 hover:border-ink/60"
                                }`}
                              >
                                <span className="relative block h-full w-full overflow-hidden rounded-full bg-card">
                                  <Image
                                    src={resolveDisplayImage(optionImage)}
                                    alt={val}
                                    fill
                                    className={`object-cover object-center transition-all duration-200 ${
                                      isOutOfStockOrUnavailable ? "opacity-55 grayscale-[20%]" : "group-hover:scale-105"
                                    }`}
                                    sizes="64px"
                                  />
                                  {isOutOfStockOrUnavailable && (
                                    <span
                                      aria-hidden="true"
                                      className="pointer-events-none absolute inset-0 flex items-center justify-center"
                                    >
                                      <span
                                        className={`block h-[2px] w-[140%] -rotate-45 rounded-full ${
                                          active ? "bg-ink/85" : "bg-ink/35"
                                        }`}
                                      />
                                    </span>
                                  )}
                                </span>
                              </button>
                            );
                          }

                          return (
                            <button
                              key={val}
                              type="button"
                              title={tooltipText}
                              aria-label={tooltipText}
                              aria-pressed={active}
                              onClick={() => setSelected((prev) => ({ ...prev, [opt.name]: val }))}
                              className={`relative overflow-hidden rounded-full border px-4 py-2 text-sm font-sans font-semibold transition-all duration-200 ${
                                isOutOfStockOrUnavailable
                                  ? active
                                    ? "border-2 border-ink bg-surface-2/40 text-ink-muted line-through"
                                    : "border-line/50 bg-surface-2/30 text-ink-muted line-through opacity-75 hover:border-ink/50"
                                  : active
                                    ? "border-2 border-ink bg-card text-ink shadow-xs"
                                    : "border-line/60 bg-card/85 text-ink-soft hover:border-ink/60 hover:text-ink"
                              }`}
                            >
                              {val}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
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
                      : "Limited Stock"}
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

          </div>
        </div>

        {/* Bottom Tabs: Description | Specifications | Reviews */}
        <div className="mt-10 rounded-2xl border border-line/40 bg-card p-6 sm:p-8 shadow-xs">
          <div className="flex items-center gap-6 border-b border-line/35 mb-5">
            {(
              [
                { id: "description", label: "Description" },
                { id: "specifications", label: "Specifications" },
                { id: "reviews", label: `Reviews (${product.review_count || 0})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3 text-xs sm:text-sm font-sans font-semibold transition-colors border-b-2 -mb-[1px] ${
                  activeTab === tab.id
                    ? "border-accent text-accent"
                    : "border-transparent text-ink-soft hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "description" && (
            <p className="text-ink-soft leading-relaxed text-xs sm:text-sm font-sans">
              {product.description || "Genuine product, quality-checked before dispatch and shipped in original sealed packaging."}
            </p>
          )}
          {activeTab === "specifications" && (
            <p className="text-ink-soft leading-relaxed text-xs sm:text-sm font-sans">
              {product.material || "See the product images and description for full specifications."}
            </p>
          )}
          {activeTab === "reviews" && (
            <ProductReviews productId={product.id} productName={product.name} />
          )}
        </div>
      </div>
    </main>
  );
}
