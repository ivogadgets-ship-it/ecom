
import { getCachedCategories, getCachedProducts } from '@/lib/server/catalog';
import { ProductsClient } from './ProductsClient';

// Rendered per request because ProductsClient reads the URL's search params,
// but the catalogue data itself comes from the 5-minute tagged cache, so the
// database is not hit on every visit.
export const dynamic = 'force-dynamic';

export default async function AllProductsPage() {
  const [products, categories] = await Promise.all([getCachedProducts(), getCachedCategories()]);

  return <ProductsClient initialProducts={products} initialCategories={categories} />;
}
