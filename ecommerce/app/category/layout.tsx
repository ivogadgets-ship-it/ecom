import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Collections',
  description:
    'Explore every gadget category at gadget.ivo: smartphones, audio, wearables, chargers and accessories.',
  alternates: {
    canonical: '/category',
  },
  openGraph: {
    title: 'Collections | gadget.ivo',
    description:
      'Explore every gadget category at gadget.ivo.',
    url: '/category',
    type: 'website',
  },
};

export default function CategoryLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
