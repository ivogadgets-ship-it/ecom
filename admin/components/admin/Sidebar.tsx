'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getMyPermissions } from '@/lib/actions/user-actions';
import { ERP_FEATURES } from '@/lib/features';
import { LayoutDashboard, ShoppingBag, Users, Settings, Package, FileText, LogOut, X, Folder, Truck, ClipboardList, CreditCard, Clock3, BadgePercent, ImagePlus, ShoppingCart } from 'lucide-react';
import { createBrowserClient } from '@supabase/ssr';
import { BRAND } from '@/lib/brand';

// Simple utility if @/lib/utils doesn't exist
function classNames(...classes: string[]) {
    return classes.filter(Boolean).join(' ');
}

// Map menu items to required permissions and feature flags
// If permission is null, it's visible to everyone (or basic auth)
const menuItems = [
    { name: 'Dashboard', href: '/admin', icon: LayoutDashboard, permission: 'view_dashboard', enabled: true },
    { name: 'Products', href: '/admin/products', icon: Package, permission: 'manage_products', enabled: true },
    { name: 'Categories', href: '/admin/categories', icon: Folder, permission: 'manage_products', enabled: true },
    { name: 'Suppliers', href: '/admin/suppliers', icon: Truck, permission: 'manage_suppliers', enabled: ERP_FEATURES.suppliers },
    { name: 'Purchase Orders', href: '/admin/purchase-orders', icon: ClipboardList, permission: 'manage_suppliers', enabled: ERP_FEATURES.purchaseOrders },
    { name: 'Orders', href: '/admin/orders', icon: ShoppingBag, permission: 'manage_orders', enabled: true },
    { name: 'Abandoned Checkouts', href: '/admin/abandoned-checkouts', icon: ShoppingCart, permission: 'manage_orders', enabled: ERP_FEATURES.abandonedCheckouts },
    { name: 'Preorders', href: '/admin/preorders', icon: Clock3, permission: 'manage_orders', enabled: ERP_FEATURES.preorders },
    { name: 'Inventory', href: '/admin/inventory', icon: FileText, permission: 'manage_inventory', enabled: ERP_FEATURES.inventory },
    { name: 'POS', href: '/admin/pos', icon: CreditCard, permission: 'access_pos', enabled: ERP_FEATURES.pos },
    { name: 'Customers', href: '/admin/customers', icon: Users, permission: 'manage_customers', enabled: true },
    { name: 'Reviews', href: '/admin/reviews', icon: FileText, permission: 'manage_reviews', enabled: true },
    { name: 'Users', href: '/admin/users', icon: Users, permission: 'manage_users', enabled: ERP_FEATURES.users },
    { name: 'Finance', href: '/admin/finance', icon: FileText, permission: 'manage_finance', enabled: ERP_FEATURES.finance },
    { name: 'Coupons', href: '/admin/coupons', icon: BadgePercent, permission: 'manage_settings', enabled: ERP_FEATURES.coupons },
    { name: 'Banners', href: '/admin/banners', icon: ImagePlus, permission: 'manage_settings', enabled: ERP_FEATURES.banners },
    { name: 'Settings', href: '/admin/settings', icon: Settings, permission: 'manage_settings', enabled: ERP_FEATURES.settings },
].filter((item) => item.enabled);

interface SidebarProps {
    isOpen: boolean;
    onClose: () => void;
    permissions?: string[];
}

export default function Sidebar({ isOpen, onClose, permissions: initialPermissions }: SidebarProps) {
    const pathname = usePathname();
    const router = useRouter();
    const [permissions, setPermissions] = useState<string[] | null>(initialPermissions ?? null);
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const handleLogout = async () => {
        setIsLoggingOut(true);
        await supabase.auth.signOut();
        router.push('/login');
        router.refresh();
    };

    useEffect(() => {
        if (initialPermissions && initialPermissions.length > 0) {
            setPermissions(initialPermissions);
            return;
        }

        // Fallback: Fetch permissions if not provided by server layout
        getMyPermissions().then(res => {
            if (res.success && res.data) {
                setPermissions(res.data);
            } else {
                setPermissions([]);
            }
        });
    }, [initialPermissions]);

    // Filter items
    const filteredItems = menuItems.filter(item => {
        if (!permissions) return true; // Show all while loading? Or hide? 
        // Let's show all briefly or skeleton. showing all might expose links that error.
        // Better to wait or show nothing. 
        // Actually, for better UX, maybe we assume if permissions is null, we are loading.
        // But to avoid flashing restricted items, let's return false if permissions is not null.

        // Wait, if !permissions (null), we are loading. 
        // If we return true, everything shows.
        // If we return false, nothing shows.
        // Let's show nothing until loaded (safest).
        // BUT logic correction:
        if (permissions === null) return false;

        if (!item.permission) return true; // Public items
        return permissions.includes(item.permission);
    });

    return (
        <>
            {/* Mobile Overlay */}
            <div
                className={classNames(
                    "fixed inset-0 z-20 bg-black/50 transition-opacity lg:hidden",
                    isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
                )}
                onClick={onClose}
            />

            {/* Sidebar */}
            <aside
                className={classNames(
                    "fixed top-0 left-0 z-30 h-full w-64 bg-white border-r border-gray-200 transition-transform duration-300 ease-in-out lg:translate-x-0",
                    isOpen ? "translate-x-0" : "-translate-x-full"
                )}
            >
                <div className="h-16 flex items-center justify-between px-5 bg-black border-b border-black">
                    <div className="flex items-center gap-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/logo.png" alt="gadget.ivo" className="h-12 w-auto object-contain" />
                        <h1 className="text-lg font-bold text-white tracking-tight [text-shadow:0_0_8px_rgba(255,255,255,0.55)]">{BRAND.name}</h1>
                    </div>
                    <button onClick={onClose} className="lg:hidden p-1 text-gray-300 hover:bg-white/10 rounded-md">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
                    {permissions === null ? (
                        <div className="p-4 space-y-4 animate-pulse">
                            <div className="h-8 bg-gray-100 rounded"></div>
                            <div className="h-8 bg-gray-100 rounded"></div>
                            <div className="h-8 bg-gray-100 rounded"></div>
                        </div>
                    ) : (
                        filteredItems.map((item) => {
                            const Icon = item.icon;
                            const isActive = pathname === item.href;
                            return (
                                <Link
                                    key={item.name}
                                    href={item.href}
                                    prefetch={false}
                                    onClick={() => onClose()} // Close on mobile navigation
                                    className={classNames(
                                        "flex items-center px-4 py-2 rounded-lg transition-colors group",
                                        isActive
                                            ? "bg-black text-white"
                                            : "text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                                    )}
                                >
                                    <Icon className={classNames("w-5 h-5 mr-3", isActive ? "text-white" : "text-gray-400 group-hover:text-gray-900")} />
                                    <span className="font-medium">{item.name}</span>
                                </Link>
                            );
                        })
                    )}
                </nav>

                <div className="p-4 border-t border-gray-200">
                    <button
                        onClick={handleLogout}
                        disabled={isLoggingOut}
                        className="flex items-center w-full px-4 py-2 text-red-600 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50"
                    >
                        <LogOut className="w-5 h-5 mr-3" />
                        <span className="font-medium">{isLoggingOut ? 'Logging out...' : 'Logout'}</span>
                    </button>
                </div>
            </aside>
        </>
    );
}
