import Image from 'next/image';
import Link from 'next/link';
import { Instagram, Mail, Truck } from 'lucide-react';
import { AnalyticsPreferencesButton } from './AnalyticsPreferencesButton';
import { BRAND, whatsappLink } from '@/lib/brand';

const SHOP_LINKS = [
  { href: '/products', label: 'Shop All Gadgets' },
  { href: '/category/smartphones', label: 'Smartphones' },
  { href: '/category/audio', label: 'Earbuds & Speakers' },
  { href: '/category/wearables', label: 'Smartwatches & Bands' },
  { href: '/category/power', label: 'Chargers & Power Banks' },
  { href: '/category/accessories', label: 'Accessories' },
];

const ABOUT_LINKS = [
  { href: '/about', label: 'About gadget.ivo' },
  { href: '/about#genuine', label: 'Genuine Products' },
  { href: '/about#warranty', label: 'Warranty Support' },
];

const CARE_LINKS = [
  { href: '/contact', label: 'Contact Support' },
  { href: '/orders', label: 'Track Your Order' },
  { href: '/shipping-policy', label: 'Shipping & Delivery' },
  { href: '/refund-policy', label: 'Returns & Replacements' },
  { href: '/terms-of-service', label: 'Terms of Service' },
  { href: '/privacy-policy', label: 'Privacy Policy' },
];

function LinkColumn({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div className="space-y-4">
      <h4 className="font-sans text-xs font-bold uppercase tracking-[0.2em] text-ink neon-text">{title}</h4>
      <ul className="space-y-2.5 font-sans text-xs text-ink-soft">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="hover:text-ink transition-colors">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="mt-10 border-t border-line/30 bg-surface text-ink">
      <div className="max-w-7xl mx-auto py-12 px-6 lg:px-12">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-10 lg:gap-12">
          {/* Brand Column */}
          <div className="md:col-span-2 space-y-4">
            <Link href="/" className="inline-block">
              <Image
                src="/logo.png"
                alt={BRAND.name}
                width={202}
                height={108}
                className="h-16 sm:h-20 w-auto object-contain"
              />
            </Link>

            <p className="font-sans text-xs sm:text-sm text-ink-soft max-w-sm leading-relaxed">
              {BRAND.tagline}. Genuine, warranty-backed gadgets delivered across India.
            </p>

            <div className="pt-2 flex flex-col gap-3 font-sans text-xs text-ink">
              <a
                href={BRAND.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 hover:text-accent transition-colors w-fit"
              >
                <Instagram className="w-4 h-4" />
                <span className="tracking-wide">{BRAND.instagram} on Instagram</span>
              </a>
              <a
                href={whatsappLink()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 hover:text-accent transition-colors w-fit"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                </svg>
                <span className="tracking-wide">{BRAND.whatsappDisplay} (WhatsApp Support)</span>
              </a>
              <a
                href={`mailto:${BRAND.email}`}
                className="flex items-center gap-2.5 hover:text-accent transition-colors w-fit"
              >
                <Mail className="w-4 h-4" />
                <span className="tracking-wide">{BRAND.email}</span>
              </a>
              <span className="flex items-center gap-2.5 w-fit">
                <Truck className="w-4 h-4" />
                <span className="tracking-wide">Pan-India Express Delivery</span>
              </span>
            </div>
          </div>

          <LinkColumn title="Shop" links={SHOP_LINKS} />
          <LinkColumn title="Why gadget.ivo" links={ABOUT_LINKS} />
          <LinkColumn title="Customer Care" links={CARE_LINKS} />
        </div>

        {/* Bottom Bar */}
        <div className="mt-14 pt-8 border-t border-line/30 flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-sans text-ink-soft">
          <p>&copy; {new Date().getFullYear()} {BRAND.name}. {BRAND.tagline}. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-6">
            <Link href="/privacy-policy" className="hover:text-ink transition-colors">
              Privacy
            </Link>
            <Link href="/terms-of-service" className="hover:text-ink transition-colors">
              Terms
            </Link>
            <Link href="/refund-policy" className="hover:text-ink transition-colors">
              Returns
            </Link>
            <AnalyticsPreferencesButton />
          </div>
        </div>
      </div>
    </footer>
  );
}
