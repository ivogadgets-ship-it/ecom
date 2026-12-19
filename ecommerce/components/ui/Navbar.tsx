'use client';

import Link from 'next/link';
import Image from 'next/image';
import { ShoppingBag, Menu, Search, User, Heart, X } from 'lucide-react';
import { useCartStore } from '@/store/cartStore';
import { useState, useEffect, useSyncExternalStore } from 'react';
import { cn } from '@/lib/utils';
import { SearchModal } from './SearchModal';
import { CartDrawer } from './CartDrawer';
import { useUserStore } from '@/store/userStore';
import { supabase } from '@/lib/supabase';
import { usePathname, useRouter } from 'next/navigation';
import { MarqueeStrip } from './MarqueeStrip';
import { AnnouncementBar } from '@/components/home/AnnouncementBar';
import type { HomeBannerSettings } from '@/lib/server/app-settings';
import { BRAND } from '@/lib/brand';

function subscribeToCartHydration(callback: () => void) {
  const unsubscribeHydrate = useCartStore.persist.onHydrate(callback);
  const unsubscribeFinishHydration = useCartStore.persist.onFinishHydration(callback);

  return () => {
    unsubscribeHydrate();
    unsubscribeFinishHydration();
  };
}

type NavbarProps = {
  announcement?: HomeBannerSettings['announcement'];
};

export function Navbar({ announcement }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, setUser, setSession, setAuthModalOpen } = useUserStore();
  const router = useRouter();
  const pathname = usePathname();

  const cartItemsCount = useCartStore((state) =>
    state.items.reduce((acc, item) => acc + item.quantity, 0)
  );
  const cartHydrated = useSyncExternalStore(
    subscribeToCartHydration,
    () => useCartStore.persist.hasHydrated(),
    () => false
  );
  const visibleCartItemsCount = cartHydrated ? cartItemsCount : 0;

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) return;
    setSession(null);
    setUser(null);
    setMobileMenuOpen(false);
    router.push('/');
    router.refresh();
  };

  return (
    <>
      <header className="sticky top-0 z-50 w-full transition-all duration-300">
        {announcement?.enabled && announcement.text.trim() ? (
          <AnnouncementBar
            text={announcement.text}
            linkLabel={announcement.linkLabel}
            linkHref={announcement.linkHref}
            background={announcement.background}
            textColor={announcement.textColor}
          />
        ) : (
          <MarqueeStrip />
        )}

        <div
          className={cn(
            'w-full transition-all duration-300 border-b border-line/35',
            scrolled
              ? 'bg-surface/95 backdrop-blur-md py-3 shadow-[0_4px_20px_rgba(39,29,30,0.06)]'
              : 'bg-surface py-3.5 sm:py-4'
          )}
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-12">
            {/* Left: Brand Logo & Mobile Trigger */}
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <button
                type="button"
                aria-label="Open mobile navigation"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden text-ink hover:text-accent p-1"
              >
                <Menu className="w-5 h-5" />
              </button>

              <Link
                href="/"
                className="group flex items-center leading-none transition-opacity hover:opacity-90"
              >
                <BrandLockup size="lg" priority />
              </Link>
            </div>

            {/* Center: Navigation Links */}
            <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
              <Link
                href="/"
                aria-current={pathname === '/' ? 'page' : undefined}
                className={cn(
                  'whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-sans font-semibold transition-colors',
                  pathname === '/'
                    ? 'bg-accent text-white'
                    : 'text-ink hover:text-accent hover:bg-surface-2'
                )}
              >
                Home
              </Link>

              <Link
                href="/products"
                aria-current={pathname === '/products' ? 'page' : undefined}
                className={cn(
                  'whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-sans font-semibold transition-colors',
                  pathname === '/products'
                    ? 'bg-accent text-white'
                    : 'text-ink hover:text-accent hover:bg-surface-2'
                )}
              >
                Shop All
              </Link>

              <Link
                href="/about"
                aria-current={pathname === '/about' ? 'page' : undefined}
                className={cn(
                  'whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-sans font-semibold transition-colors',
                  pathname === '/about'
                    ? 'bg-accent text-white'
                    : 'text-ink hover:text-accent hover:bg-surface-2'
                )}
              >
                About Us
              </Link>

              <Link
                href="/wishlist"
                aria-current={pathname === '/wishlist' ? 'page' : undefined}
                className={cn(
                  'whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-sans font-semibold transition-colors',
                  pathname === '/wishlist'
                    ? 'bg-accent text-white'
                    : 'text-ink hover:text-accent hover:bg-surface-2'
                )}
              >
                Wishlist
              </Link>

              <Link
                href="/orders"
                aria-current={pathname === '/orders' ? 'page' : undefined}
                className={cn(
                  'whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-sans font-semibold transition-colors',
                  pathname === '/orders'
                    ? 'bg-accent text-white'
                    : 'text-ink hover:text-accent hover:bg-surface-2'
                )}
              >
                Track Your Order
              </Link>

              <Link
                href="/contact"
                aria-current={pathname === '/contact' ? 'page' : undefined}
                className={cn(
                  'whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-sans font-semibold transition-colors',
                  pathname === '/contact'
                    ? 'bg-accent text-white'
                    : 'text-ink hover:text-accent hover:bg-surface-2'
                )}
              >
                Contact Us
              </Link>
            </nav>

            {/* Right: Inline Search Pill + Utility Icons */}
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="hidden md:flex items-center gap-2 rounded-full border border-line/60 bg-surface-2/70 hover:bg-card px-4 py-1.5 text-xs font-sans text-ink-muted hover:text-ink transition-colors w-48 lg:w-56"
                aria-label="Search products"
              >
                <Search className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                <span className="truncate">Search products...</span>
              </button>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                title="Search products"
                aria-label="Search products"
                className="md:hidden text-ink hover:text-accent transition-colors p-1"
              >
                <Search className="w-4 h-4 sm:w-5 sm:h-5 stroke-[1.75]" />
              </button>

              {user ? (
                <Link
                  href="/profile"
                  aria-label="My Account"
                  className="text-ink hover:text-accent transition-colors p-1"
                >
                  <User className="w-4 h-4 sm:w-5 sm:h-5 stroke-[1.75]" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  aria-label="Sign In"
                  className="text-ink hover:text-accent transition-colors p-1"
                >
                  <User className="w-4 h-4 sm:w-5 sm:h-5 stroke-[1.75]" />
                </button>
              )}

              <Link
                href="/wishlist"
                aria-label="Wishlist"
                className="relative text-ink hover:text-accent transition-colors p-1"
              >
                <Heart className="w-4 h-4 sm:w-5 sm:h-5 stroke-[1.75]" />
              </Link>

              <button
                type="button"
                onClick={() => setCartOpen(true)}
                aria-label="Shopping Bag"
                className="relative text-ink hover:text-accent transition-colors p-1"
              >
                <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 stroke-[1.75]" />
                <span className="absolute -top-1 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-sans font-semibold text-surface tabular-nums">
                  {visibleCartItemsCount}
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      <div
        className={cn(
          'fixed inset-0 z-[70] bg-black/55 backdrop-blur-sm transition-opacity duration-300 lg:hidden',
          mobileMenuOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        )}
        onClick={() => setMobileMenuOpen(false)}
      />

      <aside
        aria-label="Mobile navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-[80] w-[85vw] max-w-sm bg-surface border-r border-line/45 p-6 transition-transform duration-300 lg:hidden overflow-y-auto',
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center justify-between border-b border-line/35 pb-4">
          <Link href="/" onClick={() => setMobileMenuOpen(false)}>
<BrandLockup size="sm" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
            className="p-2 text-ink hover:text-accent"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="mt-6 space-y-2 font-sans text-sm font-medium">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2.5 text-ink hover:text-accent border-b border-surface-2"
          >
            Home
          </Link>
          <Link
            href="/products"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2.5 text-ink hover:text-accent border-b border-surface-2"
          >
            Shop All
          </Link>
          <Link
            href="/about"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2.5 text-ink hover:text-accent border-b border-surface-2"
          >
            About Us
          </Link>
          <Link
            href="/wishlist"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2.5 text-ink hover:text-accent border-b border-surface-2"
          >
            Wishlist
          </Link>
          <Link
            href="/orders"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2.5 text-ink hover:text-accent border-b border-surface-2"
          >
            Track Your Order
          </Link>
          <Link
            href="/contact"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2.5 text-ink hover:text-accent border-b border-surface-2"
          >
            Contact Us
          </Link>
          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              className="block py-2.5 text-xs text-accent font-semibold uppercase tracking-wider"
            >
              Sign Out
            </button>
          )}
        </nav>
      </aside>

      <SearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}

function BrandLockup({ size, priority = false }: { size: 'sm' | 'lg'; priority?: boolean }) {
  const logoSize = size === 'lg' ? 'h-11 sm:h-14 w-auto' : 'h-10 w-auto';
  return (
    <span className="flex items-center gap-2.5">
      <Image
        src="/logo.png"
        alt={BRAND.name}
        width={220}
        height={60}
        priority={priority}
        unoptimized
        className={`${logoSize} object-contain`}
      />
    </span>
  );
}
