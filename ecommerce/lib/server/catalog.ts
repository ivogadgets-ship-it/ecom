import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { getCategories, getFeaturedProducts, getSubcategories } from '@/lib/api/home';
import { getProductBySlug, getProducts, getProductsByCategory } from '@/lib/api/product';
import { getHomeBannerSettings } from '@/lib/server/app-settings';

/**
 * Server-side cached catalogue reads.
 *
 * The loaders in lib/api are shared with client components, so caching is
 * layered on here instead. Data is cached for CATALOG_REVALIDATE seconds and
 * refreshed immediately when the admin calls /api/revalidate (see
 * app/api/revalidate/route.ts) or when an order is paid.
 *
 * unstable_cache caches across requests; React cache() de-duplicates calls
 * within one render (e.g. generateMetadata + page).
 */

export const CATALOG_TAG = 'catalog';
export const SETTINGS_TAG = 'settings';
const CATALOG_REVALIDATE = 300;

export const getCachedCategories = cache(
  unstable_cache(() => getCategories(), ['catalog:categories'], {
    tags: [CATALOG_TAG],
    revalidate: CATALOG_REVALIDATE,
  })
);

export const getCachedProducts = cache(
  unstable_cache(
    (categorySlug?: string, search?: string) => getProducts(categorySlug, search),
    ['catalog:products'],
    { tags: [CATALOG_TAG], revalidate: CATALOG_REVALIDATE }
  )
);

/** Featured products for the homepage Bestsellers section. */
export const getCachedFeaturedProducts = cache(
  unstable_cache((limit: number) => getFeaturedProducts(limit), ['catalog:featured-products'], {
    tags: [CATALOG_TAG],
    revalidate: CATALOG_REVALIDATE,
  })
);

/** Newest products for the homepage strip; avoids loading the whole catalogue. */
export const getCachedHomeProducts = cache(
  unstable_cache((limit: number) => getProducts(undefined, undefined, limit), ['catalog:home-products'], {
    tags: [CATALOG_TAG],
    revalidate: CATALOG_REVALIDATE,
  })
);

export const getCachedProductBySlug = cache(
  unstable_cache((slug: string) => getProductBySlug(slug), ['catalog:product'], {
    tags: [CATALOG_TAG],
    revalidate: CATALOG_REVALIDATE,
  })
);

export const getCachedProductsByCategory = cache(
  unstable_cache((slug: string) => getProductsByCategory(slug), ['catalog:category-products'], {
    tags: [CATALOG_TAG],
    revalidate: CATALOG_REVALIDATE,
  })
);

export const getCachedSubcategories = cache(
  unstable_cache((slug: string) => getSubcategories(slug), ['catalog:subcategories'], {
    tags: [CATALOG_TAG],
    revalidate: CATALOG_REVALIDATE,
  })
);

export const getCachedHomeBannerSettings = cache(
  unstable_cache(() => getHomeBannerSettings(), ['settings:home-banner'], {
    tags: [SETTINGS_TAG],
    revalidate: CATALOG_REVALIDATE,
  })
);
