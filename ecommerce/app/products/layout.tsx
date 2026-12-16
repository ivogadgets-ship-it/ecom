import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'All Products',
  description:
    'Browse every gadget at gadget.ivo: smartphones, earbuds, smartwatches, chargers and accessories. Filter by category and price.',
  alternates: {
    canonical: '/products',
  },
  openGraph: {
    title: 'All Products | gadget.ivo',
    description:
      'Browse every gadget at gadget.ivo.',
    url: '/products',
    type: 'website',
  },
};

export default function ProductsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
