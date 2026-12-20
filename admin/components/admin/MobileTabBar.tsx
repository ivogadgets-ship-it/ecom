'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import { isNavActive, tabBarItems, visibleNavItems } from '@/components/admin/nav';

interface MobileTabBarProps {
    permissions: string[] | null;
    onMore: () => void;
}

/** Thumb-reach bottom navigation for phones; hidden from lg upwards where the sidebar is pinned. */
export default function MobileTabBar({ permissions, onMore }: MobileTabBarProps) {
    const pathname = usePathname();
    const items = visibleNavItems(permissions);
    const tabs = tabBarItems(items);
    const moreActive = !tabs.some((tab) => isNavActive(pathname, tab.href));

    return (
        <nav
            aria-label="Primary"
            className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-white/85 lg:hidden"
        >
            <ul className="mx-auto grid h-16 max-w-lg grid-cols-5">
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const active = isNavActive(pathname, tab.href);
                    return (
                        <li key={tab.href}>
                            <Link
                                href={tab.href}
                                aria-current={active ? 'page' : undefined}
                                className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                                    active ? 'text-black' : 'text-gray-400 active:text-gray-700'
                                }`}
                            >
                                <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${active ? 'bg-gray-900/[0.07]' : ''}`}>
                                    <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.25 : 1.75} />
                                </span>
                                {tab.short ?? tab.name}
                            </Link>
                        </li>
                    );
                })}
                <li className={tabs.length < 4 ? `col-start-5` : undefined}>
                    <button
                        type="button"
                        onClick={onMore}
                        className={`flex h-full w-full flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                            moreActive ? 'text-black' : 'text-gray-400 active:text-gray-700'
                        }`}
                    >
                        <span className={`flex h-7 w-12 items-center justify-center rounded-full ${moreActive ? 'bg-gray-900/[0.07]' : ''}`}>
                            <Menu className="h-[22px] w-[22px]" strokeWidth={moreActive ? 2.25 : 1.75} />
                        </span>
                        More
                    </button>
                </li>
            </ul>
        </nav>
    );
}
