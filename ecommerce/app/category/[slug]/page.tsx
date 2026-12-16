import type { Metadata } from 'next';
import {
  getCachedCategories,
  getCachedProductsByCategory,
  getCachedSubcategories,
} from '@/lib/server/catalog';
import CategoryShell from './CategoryShell';

// ISR: each page is rendered on its first visit, then cached for 5 minutes and
// refreshed on demand via /api/revalidate.
export const revalidate = 300;

export async function generateStaticParams() {
  return [];
}

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;

  // Try to find the category name from the categories list
  let categoryName = slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  try {
    const categories = await getCachedCategories();
    const allCategories = [
      ...categories,
      ...categories.flatMap((c) => c.subcategories || []),
    ];
    const match = allCategories.find((c) => c.slug === slug);
    if (match) categoryName = match.name;
  } catch {
    // fallback to slug-derived name
  }

  const title = categoryName;
  const description = `Shop genuine ${categoryName} at gadget.ivo. Warranty-backed and shipped fast across India.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/category/${slug}`,
    },
    openGraph: {
      title: `${categoryName} | gadget.ivo`,
      description,
      url: `/category/${slug}`,
      type: 'website',
    },
  };
}

export default async function CategorySlugPage({ params }: PageProps) {
  const { slug } = await params;
  const [{ products, categoryName, categoryBanner }, subcategories] = await Promise.all([
    getCachedProductsByCategory(slug),
    getCachedSubcategories(slug),
  ]);

  return (
    <CategoryShell
      key={slug}
      slug={slug}
      initialData={{ products, categoryName, categoryBanner, subcategories }}
    />
  );
}
