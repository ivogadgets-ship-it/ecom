/* eslint-disable @typescript-eslint/no-explicit-any */
import { supabase } from '../supabase';
import { Product, FALLBACK_CATEGORIES } from './home';
import { projectProductRow, SELLABLE_VARIANT_SELECT, type ProductRowLike } from './sellable-variants';

type CategoryBannerRow = {
  id: string;
  name: string;
  parent_id: string | null;
  image_url: string | null;
  sort_order: number;
  banner_kicker?: string | null;
  banner_title?: string | null;
  banner_description?: string | null;
  banner_image_url?: string | null;
  banner_mobile_image_url?: string | null;
};

async function getCategoryBannerRowBySlug(slug: string): Promise<CategoryBannerRow | null> {
  // Single query — banner columns are part of the live schema
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, parent_id, image_url, sort_order, banner_kicker, banner_title, banner_description, banner_image_url, banner_mobile_image_url')
    .eq('slug', slug)
    .single();

  if (error) {
    console.error('getCategoryBannerRowBySlug error:', error.message);
    return null;
  }

  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    parent_id: data.parent_id ?? null,
    image_url: data.image_url ?? null,
    sort_order: Number(data.sort_order ?? 0),
    banner_kicker: (data as any).banner_kicker ?? null,
    banner_title: (data as any).banner_title ?? null,
    banner_description: (data as any).banner_description ?? null,
    banner_image_url: (data as any).banner_image_url ?? null,
    banner_mobile_image_url: (data as any).banner_mobile_image_url ?? null,
  };
}

export type CategoryBanner = {
  id: string;
  name: string;
  bannerKicker: string;
  bannerTitle: string;
  bannerDescription: string;
  bannerImage: string;
  bannerMobileImage: string;
};

export const FALLBACK_PRODUCTS: Product[] = [
  {
    id: 'ivo-buds-pro',
    name: "ivo Buds Pro Wireless Earbuds",
    slug: 'ivo-buds-pro',
    price: 1999,
    original_price: 3499,
    image: '/images/placeholders/prod-earbuds.svg',
    images: ['/images/placeholders/prod-earbuds.svg', '/images/placeholders/cat-audio.svg'],
    stock: 25,
    allow_preorder: false,
    is_free_delivery: true,
    is_bestseller: true,
    brand: 'gadget.ivo',
    categoryId: 'cat-audio',
    material: "Bluetooth 5.3 \u00b7 ENC mics \u00b7 40h total playback \u00b7 USB-C fast charging",
    care_instructions: '6-month warranty against manufacturing defects. Keep away from water beyond the rated IP level and use a certified charger.',
    description: "True-wireless earbuds with punchy bass, environmental noise cancellation for clear calls, and a pocket-size case that delivers up to 40 hours of playback.",
    features: ["Bluetooth 5.3", "Up to 40h Battery", "ENC Call Clarity", "IPX5 Sweat Resistant"],
    variants: [
      {
        id: 'var-ivo-buds-pro',
        title: "Black",
        price: 1999,
        compare_at_price: 3499,
        stock: 25,
        options: { "Colour": "Black" },
        images: ['/images/placeholders/prod-earbuds.svg'],
      },
    ],
  },
  {
    id: 'ivo-fit-smartwatch',
    name: "ivo Fit Smartwatch",
    slug: 'ivo-fit-smartwatch',
    price: 2499,
    original_price: 4999,
    image: '/images/placeholders/prod-smartwatch.svg',
    images: ['/images/placeholders/prod-smartwatch.svg', '/images/placeholders/cat-wearables.svg'],
    stock: 25,
    allow_preorder: false,
    is_free_delivery: true,
    is_bestseller: true,
    brand: 'gadget.ivo',
    categoryId: 'cat-wearables',
    material: "1.85\" AMOLED \u00b7 Bluetooth calling \u00b7 SpO2 & heart-rate \u00b7 7-day battery",
    care_instructions: '6-month warranty against manufacturing defects. Keep away from water beyond the rated IP level and use a certified charger.',
    description: "A bright AMOLED smartwatch with Bluetooth calling, 100+ sports modes, heart-rate and SpO2 tracking, and a battery that lasts a full week.",
    features: ["1.85\" AMOLED Display", "Bluetooth Calling", "Heart-rate & SpO2", "IP68 Water Resistant"],
    variants: [
      {
        id: 'var-ivo-fit-smartwatch',
        title: "Black Silicone",
        price: 2499,
        compare_at_price: 4999,
        stock: 25,
        options: { "Strap": "Black Silicone" },
        images: ['/images/placeholders/prod-smartwatch.svg'],
      },
    ],
  },
  {
    id: '20w-usb-c-fast-charger',
    name: "20W USB-C Fast Charger",
    slug: '20w-usb-c-fast-charger',
    price: 699,
    original_price: 999,
    image: '/images/placeholders/prod-charger.svg',
    images: ['/images/placeholders/prod-charger.svg', '/images/placeholders/cat-power.svg'],
    stock: 25,
    allow_preorder: false,
    is_free_delivery: true,
    is_bestseller: true,
    brand: 'gadget.ivo',
    categoryId: 'cat-power',
    material: "20W PD 3.0 \u00b7 USB-C \u00b7 BIS certified \u00b7 Over-heat protection",
    care_instructions: '6-month warranty against manufacturing defects. Keep away from water beyond the rated IP level and use a certified charger.',
    description: "Compact 20W Power Delivery wall adapter that fast-charges compatible phones to 50% in about 30 minutes, with built-in surge and over-heat protection.",
    features: ["20W Power Delivery", "BIS Certified", "Compact Design", "Multi-layer Protection"],
    variants: [
      {
        id: 'var-20w-usb-c-fast-charger',
        title: "White",
        price: 699,
        compare_at_price: 999,
        stock: 25,
        options: { "Colour": "White" },
        images: ['/images/placeholders/prod-charger.svg'],
      },
    ],
  },
  {
    id: '10000mah-power-bank',
    name: "10000mAh Slim Power Bank",
    slug: '10000mah-power-bank',
    price: 1299,
    original_price: 1999,
    image: '/images/placeholders/prod-powerbank.svg',
    images: ['/images/placeholders/prod-powerbank.svg', '/images/placeholders/cat-power.svg'],
    stock: 25,
    allow_preorder: false,
    is_free_delivery: true,
    is_bestseller: false,
    brand: 'gadget.ivo',
    categoryId: 'cat-power',
    material: "10000mAh \u00b7 22.5W fast charge \u00b7 USB-C in/out \u00b7 Dual output",
    care_instructions: '6-month warranty against manufacturing defects. Keep away from water beyond the rated IP level and use a certified charger.',
    description: "Slim aluminium power bank with 22.5W fast charging and dual outputs, so you can charge your phone and earbuds together on the go.",
    features: ["22.5W Fast Charging", "USB-C Input & Output", "Charge 2 Devices", "Slim Aluminium Body"],
    variants: [
      {
        id: 'var-10000mah-power-bank',
        title: "Graphite",
        price: 1299,
        compare_at_price: 1999,
        stock: 25,
        options: { "Colour": "Graphite" },
        images: ['/images/placeholders/prod-powerbank.svg'],
      },
    ],
  },
  {
    id: 'boom-mini-bluetooth-speaker',
    name: "Boom Mini Bluetooth Speaker",
    slug: 'boom-mini-bluetooth-speaker',
    price: 1499,
    original_price: 2499,
    image: '/images/placeholders/prod-speaker.svg',
    images: ['/images/placeholders/prod-speaker.svg', '/images/placeholders/cat-audio.svg'],
    stock: 25,
    allow_preorder: false,
    is_free_delivery: true,
    is_bestseller: false,
    brand: 'gadget.ivo',
    categoryId: 'cat-audio',
    material: "10W output \u00b7 Bluetooth 5.3 \u00b7 12h playback \u00b7 IPX6",
    care_instructions: '6-month warranty against manufacturing defects. Keep away from water beyond the rated IP level and use a certified charger.',
    description: "Pocket-size speaker with 10W of room-filling sound, rich bass and IPX6 splash resistance. Pair two for stereo.",
    features: ["10W Stereo Sound", "12h Playback", "IPX6 Splash Proof", "TWS Stereo Pairing"],
    variants: [
      {
        id: 'var-boom-mini-bluetooth-speaker',
        title: "Black",
        price: 1499,
        compare_at_price: 2499,
        stock: 25,
        options: { "Colour": "Black" },
        images: ['/images/placeholders/prod-speaker.svg'],
      },
    ],
  },
  {
    id: 'magnetic-clear-case',
    name: "Magnetic Clear Phone Case",
    slug: 'magnetic-clear-case',
    price: 499,
    original_price: 799,
    image: '/images/placeholders/prod-case.svg',
    images: ['/images/placeholders/prod-case.svg', '/images/placeholders/cat-accessories.svg'],
    stock: 25,
    allow_preorder: false,
    is_free_delivery: true,
    is_bestseller: false,
    brand: 'gadget.ivo',
    categoryId: 'cat-accessories',
    material: "Anti-yellowing TPU + PC \u00b7 Built-in magnet ring \u00b7 Raised camera lip",
    care_instructions: '6-month warranty against manufacturing defects. Keep away from water beyond the rated IP level and use a certified charger.',
    description: "Crystal-clear protective case with a built-in magnetic ring for wireless chargers and car mounts, shock-absorbing corners and a raised camera lip.",
    features: ["Anti-Yellowing", "Magnetic Ring", "Drop Protection", "Raised Camera Lip"],
    variants: [
      {
        id: 'var-magnetic-clear-case',
        title: "Select at checkout",
        price: 499,
        compare_at_price: 799,
        stock: 25,
        options: { "Model": "Select at checkout" },
        images: ['/images/placeholders/prod-case.svg'],
      },
    ],
  },
  {
    id: 'braided-usb-c-cable',
    name: "Braided USB-C to USB-C Cable (1m)",
    slug: 'braided-usb-c-cable',
    price: 349,
    original_price: 599,
    image: '/images/placeholders/prod-cable.svg',
    images: ['/images/placeholders/prod-cable.svg', '/images/placeholders/cat-accessories.svg'],
    stock: 25,
    allow_preorder: false,
    is_free_delivery: true,
    is_bestseller: false,
    brand: 'gadget.ivo',
    categoryId: 'cat-accessories',
    material: "60W PD \u00b7 480Mbps data \u00b7 Nylon braided \u00b7 10,000+ bend tested",
    care_instructions: '6-month warranty against manufacturing defects. Keep away from water beyond the rated IP level and use a certified charger.',
    description: "Tough nylon-braided cable rated for 60W fast charging and data sync, tested for over 10,000 bends.",
    features: ["60W Fast Charging", "Nylon Braided", "10,000+ Bend Tested", "Data Sync"],
    variants: [
      {
        id: 'var-braided-usb-c-cable',
        title: "1m",
        price: 349,
        compare_at_price: 599,
        stock: 25,
        options: { "Length": "1m" },
        images: ['/images/placeholders/prod-cable.svg'],
      },
    ],
  },
];

export async function getProducts(categorySlug?: string, search?: string, limit?: number): Promise<Product[]> {
  let query = supabase
    .from('products')
    .select(`
      id,
      title,
      slug,
      is_free_delivery,
      material,
      collection,
      rating,
      review_count,
      brand,
      product_variants (
        ${SELLABLE_VARIANT_SELECT}
      ),
      product_media ( media_url, position ),
      categories ( id, slug, parent_id )
    `)
    .eq('status', 'active');

  if (categorySlug) {
    // Fetch the category id safely, then include its children
    const { data: cat } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', categorySlug)
      .single();

    if (cat?.id) {
      const { data: children } = await supabase
        .from('categories')
        .select('id')
        .eq('parent_id', cat.id);
      const ids = [cat.id, ...(children || []).map((c: any) => c.id)];
      query = query.in('category_id', ids);
    } else {
      query = query.eq('categories.slug', categorySlug);
    }
  }

  const searchTerm = search?.trim().replace(/[,%]/g, ' ');

  if (searchTerm) {
    const withHyphen = searchTerm.replace(/\s+/g, '-');
    const withSpace = searchTerm.replace(/-+/g, ' ');

    const patterns = [...new Set([searchTerm, withHyphen, withSpace])];

    const orClauses = patterns.flatMap((term) => {
      const p = `%${term}%`;
      return [
        `title.ilike.${p}`,
        `brand.ilike.${p}`,
        `material.ilike.${p}`,
        `collection.ilike.${p}`,
      ];
    });

    query = query.or(orClauses.join(','));
  }

  if (limit && limit > 0) {
    query = query.order('created_at', { ascending: false }).limit(limit);
  }

  const { data, error } = await query;

  if (error || !data || data.length === 0) {
    if (categorySlug) {
      const normalized = categorySlug.trim().toLowerCase();
      const matchedCat = FALLBACK_CATEGORIES.find((c) => c.slug === normalized);
      return FALLBACK_PRODUCTS.filter((p) =>
        matchedCat
          ? p.categoryId === matchedCat.id
          : p.slug.includes(normalized) || p.name.toLowerCase().includes(normalized)
      );
    }
    return limit ? FALLBACK_PRODUCTS.slice(0, limit) : FALLBACK_PRODUCTS;
  }

  return data.map((p: Record<string, any>) => projectProductRow(p as ProductRowLike));
}

export async function getAllProductSlugs(): Promise<{slug: string}[]> {
  const { data, error } = await supabase
    .from('products')
    .select('slug')
    .eq('status', 'active');
    
  const dbSlugs = (!error && data) ? (data as {slug: string}[]) : [];
  const signatureSlugs = FALLBACK_PRODUCTS.map(p => ({ slug: p.slug }));
  
  const allMap = new Map<string, { slug: string }>();
  signatureSlugs.forEach(s => allMap.set(s.slug, s));
  dbSlugs.forEach(s => allMap.set(s.slug, s));
  
  return Array.from(allMap.values());
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const normalizedSlug = slug.trim().toLowerCase();
  const { data, error } = await supabase
    .from('products')
    .select(`
      id,
      title,
      slug,
      description,
      material,
      care_instructions,
      features,
      is_free_delivery,
      rating,
      review_count,
      brand,
      collection,
      gender,
      return_policy,
      categories ( id, name, slug, parent_id ),
      product_variants (
        ${SELLABLE_VARIANT_SELECT}
      ),
      product_media ( media_url, position )
    `)
    .eq('slug', normalizedSlug)
    .single();

  if (!error && data) {
    return projectProductRow(data as ProductRowLike);
  }

  const fallback = FALLBACK_PRODUCTS.find(p => p.slug === normalizedSlug);
  return fallback || null;
}

// Fetch products under a category AND all its subcategories
export async function getProductsByCategory(categorySlug: string): Promise<{ products: Product[]; categoryName: string; categoryBanner: CategoryBanner | null }> {
  // 1. Find the category
  const catData = await getCategoryBannerRowBySlug(categorySlug);

  if (!catData) {
    const normalized = categorySlug.trim().toLowerCase();
    const fallbackCat = FALLBACK_CATEGORIES.find((c) => c.slug === normalized);
    if (!fallbackCat) return { products: [], categoryName: '', categoryBanner: null };

    const fallbackProducts = FALLBACK_PRODUCTS.filter((p) => p.categoryId === fallbackCat.id);
    return {
      products: fallbackProducts,
      categoryName: fallbackCat.name,
      categoryBanner: {
        id: fallbackCat.id,
        name: fallbackCat.name,
        bannerKicker: fallbackCat.bannerKicker || 'gadget.ivo Collection',
        bannerTitle: fallbackCat.bannerTitle || fallbackCat.name,
        bannerDescription: fallbackCat.bannerDescription || `Explore everything in ${fallbackCat.name}.`,
        bannerImage: fallbackCat.bannerImage || fallbackCat.image,
        bannerMobileImage: fallbackCat.bannerMobileImage || fallbackCat.image,
      },
    };
  }

  // 2. Collect all valid category IDs (category itself + all its children)
  const { data: allCats } = await supabase
    .from('categories')
    .select('id')
    .eq('parent_id', catData.id);

  const catIds = [catData.id, ...(allCats || []).map(c => c.id)];

  // 3. Fetch products in those categories
  const { data, error } = await supabase
    .from('products')
    .select(`
      id, title, slug, is_free_delivery, rating, review_count, brand,
      product_variants (
        ${SELLABLE_VARIANT_SELECT}
      ),
      product_media ( media_url, position ),
      category_id
    `)
    .in('category_id', catIds)
    .eq('status', 'active');

  if (error || !data) {
    return {
      products: [],
      categoryName: catData.name,
      categoryBanner: {
        id: catData.id,
        name: catData.name,
        bannerKicker: catData.banner_kicker || 'Collection',
        bannerTitle: catData.banner_title || catData.name,
        bannerDescription: catData.banner_description || `Explore everything in ${catData.name}.`,
        bannerImage: catData.banner_image_url || catData.image_url || '/images/placeholders/category-fallback.svg',
        bannerMobileImage: catData.banner_mobile_image_url || catData.banner_image_url || catData.image_url || '/images/placeholders/category-fallback.svg',
      },
    };
  }

  const products = data.map((p: Record<string, any>) => projectProductRow(p as ProductRowLike));

  return {
    products,
    categoryName: catData.name,
    categoryBanner: {
      id: catData.id,
      name: catData.name,
      bannerKicker: catData.banner_kicker || 'Collection',
      bannerTitle: catData.banner_title || catData.name,
      bannerDescription: catData.banner_description || `Explore everything in ${catData.name}.`,
      bannerImage: catData.banner_image_url || catData.image_url || (products.length > 0 ? products[0].image : '/images/placeholders/category-fallback.svg'),
      bannerMobileImage: catData.banner_mobile_image_url || catData.banner_image_url || catData.image_url || (products.length > 0 ? products[0].image : '/images/placeholders/category-fallback.svg'),
    },
  };
}
