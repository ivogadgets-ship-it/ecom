'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LogOut, X } from 'lucide-react';
import { createBrowserClient } from '@supabase/ssr';
import { BRAND } from '@/lib/brand';
import { NAV_GROUPS, isNavActive, visibleNavItems } from '@/components/admin/nav';

function cx(...classes: (string | false | null | undefined)[]) {
    return classes.filter(Boolean).join(' ');
}

interface SidebarProps {
    isOpen: boolean;
    onClose: () => void;
    permissions: string[] | null;
}

export default function Sidebar({ isOpen, onClose, permissions }: SidebarProps) {
    const pathname = usePathname();
    const router = useRouter();
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const handleLogout = async () => {
        setIsLoggingOut(true);
        const supabase = createBrowserClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
        );
        await supabase.auth.signOut();
        router.push('/login');
        router.refresh();
    };

    // Lock background scroll and allow Escape to close while the mobile drawer is open.
    useEffect(() => {
        if (!isOpen) return;
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = previous;
            window.removeEventListener('keydown', onKey);
        };
    }, [isOpen, onClose]);

    const items = visibleNavItems(permissions);

    return (
        <>
            {/* Mobile overlay */}
            <div
                aria-hidden="true"
                className={cx(
                    'fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] transition-opacity lg:hidden',
                    isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
                )}
                onClick={onClose}
            />

            <aside
                aria-label="Admin navigation"
                className={cx(
                    'fixed inset-y-0 left-0 z-50 flex w-[82vw] max-w-[300px] flex-col bg-white shadow-2xl transition-transform duration-300 ease-out',
                    'lg:z-30 lg:w-64 lg:max-w-none lg:translate-x-0 lg:border-r lg:border-gray-200 lg:shadow-none',
                    isOpen ? 'translate-x-0' : '-translate-x-full'
                )}
            >
                <div className="flex shrink-0 items-center justify-between bg-black px-5 pt-[env(safe-area-inset-top)]">
                    <div className="flex h-16 min-w-0 items-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/logo.png" alt={BRAND.name} className="h-9 w-auto max-w-full object-contain brightness-0 invert" />
                    </div>
                    <button
                        onClick={onClose}
                        aria-label="Close navigation"
                        className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-gray-300 hover:bg-white/10 lg:hidden"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <nav className="flex-1 overflow-y-auto overscroll-contain px-3 py-4">
                    {permissions === null ? (
                        <div className="space-y-3 p-2 animate-pulse">
                            {Array.from({ length: 6 }).map((_, i) => (
                                <div key={i} className="h-10 rounded-lg bg-gray-100" />
                            ))}
                        </div>
                    ) : (
                        NAV_GROUPS.map((group) => {
                            const groupItems = items.filter((item) => item.group === group);
                            if (groupItems.length === 0) return null;
                            return (
                                <div key={group} className="mb-4 last:mb-0">
                                    {group !== 'Overview' && (
                                        <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-gray-400">{group}</p>
                                    )}
                                    <div className="space-y-0.5">
                                        {groupItems.map((item) => {
                                            const Icon = item.icon;
                                            const active = isNavActive(pathname, item.href);
                                            return (
                                                <Link
                                                    key={item.href}
                                                    href={item.href}
                                                    prefetch={false}
                                                    onClick={onClose}
                                                    aria-current={active ? 'page' : undefined}
                                                    className={cx(
                                                        'group flex min-h-11 items-center rounded-xl px-3 py-2.5 text-[15px] transition-colors lg:min-h-0 lg:text-sm',
                                                        active ? 'bg-black text-white' : 'text-gray-700 hover:bg-gray-100 active:bg-gray-100'
                                                    )}
                                                >
                                                    <Icon className={cx('mr-3 h-5 w-5 shrink-0', active ? 'text-white' : 'text-gray-400 group-hover:text-gray-900')} />
                                                    <span className="font-medium">{item.name}</span>
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </nav>

                <div className="shrink-0 border-t border-gray-200 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                    <button
                        onClick={handleLogout}
                        disabled={isLoggingOut}
                        className="flex min-h-11 w-full items-center rounded-xl px-3 py-2.5 text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
                    >
                        <LogOut className="mr-3 h-5 w-5" />
                        <span className="font-medium">{isLoggingOut ? 'Logging out...' : 'Logout'}</span>
                    </button>
                </div>
            </aside>
        </>
    );
}
