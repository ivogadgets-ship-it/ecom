import Image from 'next/image';
import Link from 'next/link';
import { Instagram, Mail, Send, MessageCircle } from 'lucide-react';
import { AnalyticsPreferencesButton } from './AnalyticsPreferencesButton';
import { BRAND, whatsappLink } from '@/lib/brand';

const QUICK_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/products', label: 'Products' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];

const CARE_LINKS = [
  { href: '/orders', label: 'Track Order' },
  { href: '/shipping-policy', label: 'Shipping Policy' },
  { href: '/refund-policy', label: 'Returns & Refunds' },
  { href: '/contact', label: 'Support' },
];

function LinkColumn({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div className="space-y-4">
      <h4 className="font-sans text-xs font-bold uppercase tracking-[0.14em] text-white">{title}</h4>
      <ul className="space-y-2.5 font-sans text-xs text-white/75">
        {links.map((link) => (
          <li key={link.href + link.label}>
            <Link href={link.href} className="hover:text-white transition-colors">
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
    <footer className="mt-12 bg-[#0f2942] text-white">
      <div className="max-w-7xl mx-auto py-12 px-6 lg:px-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12">
          {/* Brand Column */}
          <div className="md:col-span-4 space-y-4">
            <Link href="/" className="inline-flex items-center">
              <Image
                src="/logo.png"
                alt={BRAND.name}
                width={260}
                height={130}
                unoptimized
                className="h-14 sm:h-16 w-auto object-contain brightness-0 invert"
              />
            </Link>

            <p className="font-sans text-xs sm:text-sm text-white/75 max-w-xs leading-relaxed">
              {BRAND.tagline}. Genuine, warranty-backed gadgets delivered across India.
            </p>
          </div>

          <div className="md:col-span-2">
            <LinkColumn title="Quick Links" links={QUICK_LINKS} />
          </div>

          <div className="md:col-span-2">
            <LinkColumn title="Customer Care" links={CARE_LINKS} />
          </div>

          {/* Stay Connected */}
          <div className="md:col-span-4 space-y-4">
            <h4 className="font-sans text-xs font-bold uppercase tracking-[0.14em] text-white">
              Stay Connected
            </h4>

            <div className="flex items-center gap-3">
              <a
                href={BRAND.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 text-white/85 hover:bg-white/10 hover:text-white transition-colors"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href={whatsappLink()}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 text-white/85 hover:bg-white/10 hover:text-white transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
              </a>
              <a
                href={`mailto:${BRAND.email}`}
                aria-label="Email"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 text-white/85 hover:bg-white/10 hover:text-white transition-colors"
              >
                <Mail className="w-4 h-4" />
              </a>
            </div>

            <form
              action="/contact"
              method="get"
              className="flex items-center overflow-hidden rounded-lg bg-white/10 border border-white/20 max-w-xs"
            >
              <input
                type="email"
                name="email"
                placeholder="Enter your email"
                aria-label="Enter your email"
                className="w-full bg-transparent px-3.5 py-2 text-xs text-white placeholder:text-white/55 outline-none"
              />
              <button
                type="submit"
                aria-label="Subscribe"
                className="bg-white text-[#0f2942] px-3 py-2.5 hover:bg-white/90 transition-colors shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-10 pt-6 border-t border-white/15 flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-sans text-white/70">
          <p>&copy; {new Date().getFullYear()} {BRAND.name}. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-6">
            <Link href="/privacy-policy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms-of-service" className="hover:text-white transition-colors">
              Terms &amp; Conditions
            </Link>
            <AnalyticsPreferencesButton />
          </div>
        </div>
      </div>
    </footer>
  );
}
