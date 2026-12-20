import {
    LayoutDashboard, ShoppingBag, Users, Settings, Package, Folder, Truck, ClipboardList,
    CreditCard, Clock3, BadgePercent, ImagePlus, ShoppingCart, Boxes, Star, UserCog, Wallet,
    type LucideIcon,
} from 'lucide-react';
import { ERP_FEATURES } from '@/lib/features';

export type NavItem = {
    name: string;
    /** Short label for the mobile tab bar. */
    short?: string;
    href: string;
    icon: LucideIcon;
    permission: string | null;
    group: 'Overview' | 'Sales' | 'Catalog' | 'People' | 'Store';
};

const allItems: (NavItem & { enabled: boolean })[] = [
    { name: 'Dashboard', short: 'Home', href: '/admin', icon: LayoutDashboard, permission: 'view_dashboard', group: 'Overview', enabled: true },
    { name: 'Orders', href: '/admin/orders', icon: ShoppingBag, permission: 'manage_orders', group: 'Sales', enabled: true },
    { name: 'Abandoned Checkouts', short: 'Carts', href: '/admin/abandoned-checkouts', icon: ShoppingCart, permission: 'manage_orders', group: 'Sales', enabled: ERP_FEATURES.abandonedCheckouts },
    { name: 'Preorders', href: '/admin/preorders', icon: Clock3, permission: 'manage_orders', group: 'Sales', enabled: ERP_FEATURES.preorders },
    { name: 'POS', href: '/admin/pos', icon: CreditCard, permission: 'access_pos', group: 'Sales', enabled: ERP_FEATURES.pos },
    { name: 'Coupons', href: '/admin/coupons', icon: BadgePercent, permission: 'manage_settings', group: 'Sales', enabled: ERP_FEATURES.coupons },
    { name: 'Products', href: '/admin/products', icon: Package, permission: 'manage_products', group: 'Catalog', enabled: true },
    { name: 'Categories', href: '/admin/categories', icon: Folder, permission: 'manage_products', group: 'Catalog', enabled: true },
    { name: 'Inventory', short: 'Stock', href: '/admin/inventory', icon: Boxes, permission: 'manage_inventory', group: 'Catalog', enabled: ERP_FEATURES.inventory },
    { name: 'Suppliers', href: '/admin/suppliers', icon: Truck, permission: 'manage_suppliers', group: 'Catalog', enabled: ERP_FEATURES.suppliers },
    { name: 'Purchase Orders', href: '/admin/purchase-orders', icon: ClipboardList, permission: 'manage_suppliers', group: 'Catalog', enabled: ERP_FEATURES.purchaseOrders },
    { name: 'Customers', href: '/admin/customers', icon: Users, permission: 'manage_customers', group: 'People', enabled: true },
    { name: 'Reviews', href: '/admin/reviews', icon: Star, permission: 'manage_reviews', group: 'People', enabled: true },
    { name: 'Users', href: '/admin/users', icon: UserCog, permission: 'manage_users', group: 'People', enabled: ERP_FEATURES.users },
    { name: 'Finance', href: '/admin/finance', icon: Wallet, permission: 'manage_finance', group: 'Store', enabled: ERP_FEATURES.finance },
    { name: 'Banners', href: '/admin/banners', icon: ImagePlus, permission: 'manage_settings', group: 'Store', enabled: ERP_FEATURES.banners },
    { name: 'Settings', href: '/admin/settings', icon: Settings, permission: 'manage_settings', group: 'Store', enabled: ERP_FEATURES.settings },
];

export const NAV_ITEMS: NavItem[] = allItems.filter((item) => item.enabled);

export const NAV_GROUPS: NavItem['group'][] = ['Overview', 'Sales', 'Catalog', 'People', 'Store'];

/** Preferred order for the four slots of the mobile tab bar (the fifth is "More"). */
const TAB_PRIORITY = ['/admin', '/admin/orders', '/admin/products', '/admin/inventory', '/admin/customers'];

export function visibleNavItems(permissions: string[] | null): NavItem[] {
    if (permissions === null) return [];
    return NAV_ITEMS.filter((item) => !item.permission || permissions.includes(item.permission));
}

export function tabBarItems(items: NavItem[]): NavItem[] {
    return TAB_PRIORITY
        .map((href) => items.find((item) => item.href === href))
        .filter((item): item is NavItem => Boolean(item))
        .slice(0, 4);
}

export function isNavActive(pathname: string, href: string): boolean {
    if (href === '/admin') return pathname === '/admin';
    return pathname === href || pathname.startsWith(`${href}/`);
}
