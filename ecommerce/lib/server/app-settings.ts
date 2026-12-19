import { createClient } from '@supabase/supabase-js';
import {
  DEFAULT_SHIPPING_SETTINGS,
  normalizeShippingSettings,
  type ShippingSettings,
} from '@/lib/shipping';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

type AppSettingsRow = {
  free_shipping_threshold?: number | string | null;
  kerala_shipping_charge?: number | string | null;
  other_states_shipping_charge?: number | string | null;
  homepage_slides?: unknown;
  announcement_bar_enabled?: boolean | null;
  announcement_text?: string | null;
  announcement_link_label?: string | null;
  announcement_link_href?: string | null;
  announcement_background?: string | null;
  announcement_text_color?: string | null;
  promise_kicker_text?: string | null;
  promise_title?: string | null;
  promise_description?: string | null;
  promise_image_url?: string | null;
  promise_cta_label?: string | null;
  promise_cta_href?: string | null;
  promise_secondary_cta_label?: string | null;
  promise_secondary_cta_href?: string | null;
  category_showcase?: unknown;
  hero_badge_text?: string | null;
  hero_title?: string | null;
  hero_highlight_text?: string | null;
  hero_description?: string | null;
  hero_cta_label?: string | null;
  hero_cta_href?: string | null;
  hero_image_url?: string | null;
};

export type HomepageSlide = {
  id: string;
  badgeText: string;
  title: string;
  highlightText: string;
  description: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  imageUrl: string;
  mobileImageUrl: string;
};

export type CategoryShowcaseMode = 'categories_with_promo' | 'categories_only' | 'custom_cards';

export type CategoryShowcaseCard = {
  name: string;
  href: string;
  description: string;
  image: string;
};

export type CategoryShowcaseSettings = {
  sectionTitle: string;
  mode: CategoryShowcaseMode;
  promoCard: CategoryShowcaseCard;
  customCards: CategoryShowcaseCard[];
};

export type HomeBannerSettings = {
  slides: HomepageSlide[];
  announcement: {
    enabled: boolean;
    text: string;
    linkLabel: string;
    linkHref: string;
    background: string;
    textColor: string;
  };
  promiseKickerText: string;
  promiseTitle: string;
  promiseDescription: string;
  promiseImageUrl: string;
  promiseCtaLabel: string;
  promiseCtaHref: string;
  promiseSecondaryCtaLabel: string;
  promiseSecondaryCtaHref: string;
  categoryShowcase: CategoryShowcaseSettings;
};

const DEFAULT_SLIDES: HomepageSlide[] = [
  {
    id: 'hero-1',
    badgeText: 'COMPLETE GADGET SHOP',
    title: 'Tech You Can Trust',
    highlightText: 'Genuine. Warranty Backed.',
    description: 'Smartphones, earbuds, smartwatches, chargers and accessories, sealed, genuine and shipped fast across India.',
    ctaLabel: 'Shop Gadgets',
    ctaHref: '/products',
    secondaryCtaLabel: 'Categories',
    secondaryCtaHref: '/category',
    imageUrl: '/images/landscape-placeholder.svg',
    mobileImageUrl: '/images/landscape-placeholder.svg',
  },
  {
    id: 'hero-2',
    badgeText: 'NEW ARRIVALS',
    title: 'Sound That Moves',
    highlightText: 'All-Day Battery.',
    description: 'True-wireless earbuds and Bluetooth speakers with deep bass, clear calls and fast charging.',
    ctaLabel: 'Explore Bestsellers',
    ctaHref: '/products',
    secondaryCtaLabel: 'Categories',
    secondaryCtaHref: '/category',
    imageUrl: '/images/landscape-placeholder.svg',
    mobileImageUrl: '/images/landscape-placeholder.svg',
  }
];

export const DEFAULT_HOME_BANNER_SETTINGS: HomeBannerSettings = {
  slides: DEFAULT_SLIDES,
  announcement: {
    enabled: false,
    text: '',
    linkLabel: '',
    linkHref: '',
    background: 'var(--accent-strong)',
    textColor: 'var(--surface-primary)',
  },
  promiseKickerText: 'The gadget.ivo Promise',
  promiseTitle: 'Genuine Gadgets. Real Support.',
  promiseDescription: 'Every product at gadget.ivo is sourced from authorised distributors, quality-checked before dispatch and backed by warranty. Have a question? Our team is one WhatsApp message away.',
  promiseImageUrl: '/images/landscape-placeholder.svg',
  promiseCtaLabel: 'Shop New Arrivals',
  promiseCtaHref: '/products?sort=new',
  promiseSecondaryCtaLabel: 'Our Story',
  promiseSecondaryCtaHref: '/about',
  categoryShowcase: {
    sectionTitle: 'Shop by Category',
    mode: 'categories_only',
    promoCard: {
      name: 'Under ₹999',
      href: '/products?maxPrice=999',
      description: 'Chargers, cables, cases and everyday add-ons under ₹999.',
      image: '/images/landscape-placeholder.svg',
    },
    customCards: [
      {
        name: 'Audio',
        href: '/category/audio',
        description: 'True-wireless earbuds, neckbands and Bluetooth speakers.',
        image: '/images/landscape-placeholder.svg',
      },
      {
        name: 'Wearables',
        href: '/category/wearables',
        description: 'Smartwatches and fitness bands with health tracking.',
        image: '/images/landscape-placeholder.svg',
      },
      {
        name: 'Chargers & Power',
        href: '/category/power',
        description: 'Fast chargers, power banks and cables.',
        image: '/images/landscape-placeholder.svg',
      },
      {
        name: 'Accessories',
        href: '/category/accessories',
        description: 'Cases, screen guards, stands and more.',
        image: '/images/landscape-placeholder.svg',
      },
    ],
  },
};

function normalizeShowcaseCard(
  row: Partial<CategoryShowcaseCard> | undefined,
  fallback: CategoryShowcaseCard
): CategoryShowcaseCard {
  return {
    name: pickEditableText(row?.name, fallback.name),
    href: pickEditableText(row?.href, fallback.href),
    description: pickEditableText(row?.description, fallback.description),
    image: normalizeText(row?.image, fallback.image),
  };
}

function parseCategoryShowcase(raw: unknown): CategoryShowcaseSettings {
  const defaults = DEFAULT_HOME_BANNER_SETTINGS.categoryShowcase;
  let obj: Partial<CategoryShowcaseSettings> | null = null;

  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    obj = raw as Partial<CategoryShowcaseSettings>;
  } else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        obj = parsed as Partial<CategoryShowcaseSettings>;
      }
    } catch {
      obj = null;
    }
  }

  const rawMode = obj?.mode;
  const mode: CategoryShowcaseMode =
    rawMode === 'categories_with_promo' || rawMode === 'categories_only' || rawMode === 'custom_cards'
      ? rawMode
      : defaults.mode;

  const rawCustomCards = Array.isArray(obj?.customCards) ? obj.customCards : [];
  const customCards = defaults.customCards.map((fallbackCard, index) => {
    const candidate = rawCustomCards[index];
    return normalizeShowcaseCard(
      candidate && typeof candidate === 'object' ? (candidate as Partial<CategoryShowcaseCard>) : undefined,
      fallbackCard
    );
  });

  const promoSource =
    obj?.promoCard && typeof obj.promoCard === 'object'
      ? (obj.promoCard as Partial<CategoryShowcaseCard>)
      : undefined;

  return {
    sectionTitle: normalizeText(obj?.sectionTitle, defaults.sectionTitle),
    mode,
    promoCard: normalizeShowcaseCard(promoSource, defaults.promoCard),
    customCards,
  };
}

type ShowcaseSourceCategory = {
  name: string;
  slug: string;
  image: string;
  bannerDescription?: string;
};

export function resolveCategoryShowcaseCards(
  showcase: CategoryShowcaseSettings,
  categories: ReadonlyArray<ShowcaseSourceCategory>
): CategoryShowcaseCard[] {
  const categoryCards: CategoryShowcaseCard[] = categories.map((cat) => {
    const href = `/category/${cat.slug}`;
    const matchingCustom = showcase.customCards.find(
      (card) => card.href === href || card.name.toLowerCase() === cat.name.toLowerCase()
    );
    const hasRealImage =
      cat.image &&
      !cat.image.includes('/images/placeholders/') &&
      !cat.image.includes('landscape-placeholder.svg');
    return {
      name: cat.name,
      href,
      description: cat.bannerDescription?.trim() || matchingCustom?.description || '',
      image: hasRealImage ? cat.image : (matchingCustom?.image || cat.image),
    };
  });

  if (showcase.mode === 'categories_only') {
    return categoryCards.slice(0, 4);
  }

  if (showcase.mode === 'custom_cards') {
    const validCustom = showcase.customCards.filter((card) => card.name && card.href);
    return (validCustom.length > 0 ? validCustom : DEFAULT_HOME_BANNER_SETTINGS.categoryShowcase.customCards).slice(0, 4);
  }

  if (showcase.promoCard.name && showcase.promoCard.href) {
    return [...categoryCards.slice(0, 3), showcase.promoCard].slice(0, 4);
  }

  return categoryCards.slice(0, 4);
}

function normalizeText(value: string | null | undefined, fallback = '') {
  return value?.trim() || fallback;
}

// Keep explicit empty strings ("") saved by ERP admins so optional elements can be hidden,
// while still applying defaults when a key is null/undefined on older rows.
function pickEditableText(value: string | null | undefined, fallback = '') {
  if (typeof value === 'string') {
    return value.trim();
  }
  return fallback;
}

function normalizeSlide(row: Partial<HomepageSlide>, index: number): HomepageSlide {
  const imageUrl = normalizeText(row.imageUrl, DEFAULT_SLIDES[0].imageUrl);
  return {
    id: normalizeText(row.id, `hero-${index + 1}`),
    badgeText: pickEditableText(row.badgeText, DEFAULT_SLIDES[0].badgeText),
    title: normalizeText(row.title, DEFAULT_SLIDES[0].title),
    highlightText: pickEditableText(row.highlightText, ''),
    description: pickEditableText(row.description, ''),
    ctaLabel: pickEditableText(row.ctaLabel, DEFAULT_SLIDES[0].ctaLabel),
    ctaHref: pickEditableText(row.ctaHref, DEFAULT_SLIDES[0].ctaHref),
    secondaryCtaLabel: pickEditableText(row.secondaryCtaLabel, DEFAULT_SLIDES[0].secondaryCtaLabel),
    secondaryCtaHref: pickEditableText(row.secondaryCtaHref, DEFAULT_SLIDES[0].secondaryCtaHref),
    imageUrl,
    mobileImageUrl: normalizeText(row.mobileImageUrl, imageUrl),
  };
}

function parseSlides(raw: unknown, row?: AppSettingsRow | null): HomepageSlide[] {
  const parsed = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? (() => {
          try {
            const data = JSON.parse(raw);
            return Array.isArray(data) ? data : [];
          } catch {
            return [];
          }
        })()
      : [];

  if (parsed.length === 0) {
    return [
      normalizeSlide({
        id: 'hero-1',
        badgeText: row?.hero_badge_text ?? undefined,
        title: row?.hero_title ?? undefined,
        highlightText: row?.hero_highlight_text ?? undefined,
        description: row?.hero_description ?? undefined,
        ctaLabel: row?.hero_cta_label ?? undefined,
        ctaHref: row?.hero_cta_href ?? undefined,
        imageUrl: row?.hero_image_url ?? undefined,
        mobileImageUrl: row?.hero_image_url ?? undefined,
      }, 0),
    ];
  }

  return parsed.slice(0, 5).map((slide, index) => normalizeSlide((slide || {}) as Partial<HomepageSlide>, index));
}

export async function getShippingSettings(): Promise<ShippingSettings> {
  try {
    const { data, error } = await supabaseAdmin
      .from('app_settings')
      .select('free_shipping_threshold, kerala_shipping_charge, other_states_shipping_charge')
      .limit(1)
      .maybeSingle<AppSettingsRow>();

    if (error || !data) {
      return DEFAULT_SHIPPING_SETTINGS;
    }

    return normalizeShippingSettings({
      freeShippingThreshold: data.free_shipping_threshold == null ? undefined : Number(data.free_shipping_threshold),
      keralaShippingCharge: data.kerala_shipping_charge == null ? undefined : Number(data.kerala_shipping_charge),
      otherStatesShippingCharge: data.other_states_shipping_charge == null ? undefined : Number(data.other_states_shipping_charge),
    });
  } catch {
    return DEFAULT_SHIPPING_SETTINGS;
  }
}

export async function getHomeBannerSettings(): Promise<HomeBannerSettings> {
  try {
    // Select '*' on singleton app_settings so storefronts remain functional before and after CTA column migrations.
    const { data, error } = await supabaseAdmin
      .from('app_settings')
      .select('*')
      .limit(1)
      .maybeSingle<AppSettingsRow>();

    if (error || !data) {
      return DEFAULT_HOME_BANNER_SETTINGS;
    }

    return {
      slides: parseSlides(data.homepage_slides, data),
      announcement: {
        enabled: data.announcement_bar_enabled ?? DEFAULT_HOME_BANNER_SETTINGS.announcement.enabled,
        text: normalizeText(data.announcement_text),
        linkLabel: normalizeText(data.announcement_link_label),
        linkHref: normalizeText(data.announcement_link_href),
        background: normalizeText(data.announcement_background, DEFAULT_HOME_BANNER_SETTINGS.announcement.background),
        textColor: normalizeText(data.announcement_text_color, DEFAULT_HOME_BANNER_SETTINGS.announcement.textColor),
      },
      promiseKickerText: pickEditableText(data.promise_kicker_text, DEFAULT_HOME_BANNER_SETTINGS.promiseKickerText),
      promiseTitle: normalizeText(data.promise_title, DEFAULT_HOME_BANNER_SETTINGS.promiseTitle),
      promiseDescription: pickEditableText(data.promise_description, DEFAULT_HOME_BANNER_SETTINGS.promiseDescription),
      promiseImageUrl: normalizeText(data.promise_image_url, DEFAULT_HOME_BANNER_SETTINGS.promiseImageUrl),
      promiseCtaLabel: pickEditableText(data.promise_cta_label, DEFAULT_HOME_BANNER_SETTINGS.promiseCtaLabel),
      promiseCtaHref: pickEditableText(data.promise_cta_href, DEFAULT_HOME_BANNER_SETTINGS.promiseCtaHref),
      promiseSecondaryCtaLabel: pickEditableText(
        data.promise_secondary_cta_label,
        DEFAULT_HOME_BANNER_SETTINGS.promiseSecondaryCtaLabel
      ),
      promiseSecondaryCtaHref: pickEditableText(
        data.promise_secondary_cta_href,
        DEFAULT_HOME_BANNER_SETTINGS.promiseSecondaryCtaHref
      ),
      categoryShowcase: parseCategoryShowcase(data.category_showcase),
    };
  } catch {
    return DEFAULT_HOME_BANNER_SETTINGS;
  }
}
