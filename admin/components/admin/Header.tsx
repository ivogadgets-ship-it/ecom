'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronLeft, Menu } from 'lucide-react';
import { NAV_ITEMS } from '@/components/admin/nav';

interface HeaderProps {
    onMenuClick: () => void;
}

function titleCase(segment: string) {
    return segment
        .split('-')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

export default function Header({ onMenuClick }: HeaderProps) {
    const pathname = usePathname();

    const { title, backHref } = useMemo(() => {
        const segments = pathname.split('/').filter(Boolean);
        if (segments.length <= 1) return { title: 'Dashboard', backHref: null as string | null };

        const sectionHref = `/${segments.slice(0, 2).join('/')}`;
        const section = NAV_ITEMS.find((item) => item.href === sectionHref)?.name ?? titleCase(segments[1]);

        if (segments.length === 2) return { title: section, backHref: null };

        // Nested page (detail / new / edit): show a back button to the parent list.
        const last = segments[segments.length - 1];
        const subtitle = last === 'new' ? `New ${section.replace(/s$/, '').toLowerCase()}` : section;
        return {
            title: subtitle.charAt(0).toUpperCase() + subtitle.slice(1),
            backHref: `/${segments.slice(0, -1).join('/')}`,
        };
    }, [pathname]);

    return (
        <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-white/85">
            <div className="flex h-14 items-center justify-between gap-2 px-2 sm:px-4 lg:h-16 lg:px-6">
                <div className="flex min-w-0 items-center">
                    {backHref ? (
                        <Link
                            href={backHref}
                            aria-label="Back"
                            className="mr-1 flex h-11 w-11 items-center justify-center rounded-full text-gray-700 hover:bg-gray-100 lg:hidden"
                        >
                            <ChevronLeft className="h-6 w-6" />
                        </Link>
                    ) : (
                        <span className="w-2 lg:hidden" />
                    )}
                    <div className="min-w-0">
                        <p className="hidden text-[11px] font-semibold uppercase tracking-[0.22em] text-gray-400 lg:block">Admin</p>
                        <h2 className="truncate text-lg font-semibold text-gray-900 lg:text-xl">{title}</h2>
                    </div>
                </div>

                <div className="flex items-center gap-1">
                    <button
                        onClick={onMenuClick}
                        aria-label="Open navigation"
                        className="flex h-11 w-11 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100 lg:hidden"
                    >
                        <Menu className="h-6 w-6" />
                    </button>
                    <div className="hidden h-8 w-8 items-center justify-center rounded-full bg-gray-200 font-bold text-gray-900 lg:flex">
                        A
                    </div>
                </div>
            </div>
        </header>
    );
}
