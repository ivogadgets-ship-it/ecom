import Link from 'next/link';
import {
    Activity, ArrowDownRight, ArrowUpRight, Boxes, ChevronRight, IndianRupee, Package, Plus,
    ShoppingBag, Truck, User, Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase';
import { getCurrentAccess } from '@/lib/auth';

const STORE_TZ = 'Asia/Kolkata';
const CHART_DAYS = 7;

const dayKeyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: STORE_TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const dayLabelFormat = new Intl.DateTimeFormat('en-IN', { timeZone: STORE_TZ, weekday: 'short' });
const longDateFormat = new Intl.DateTimeFormat('en-IN', { timeZone: STORE_TZ, weekday: 'long', day: 'numeric', month: 'long' });
const shortDateFormat = new Intl.DateTimeFormat('en-IN', { timeZone: STORE_TZ, day: 'numeric', month: 'short' });
const hourFormat = new Intl.DateTimeFormat('en-IN', { timeZone: STORE_TZ, hour: 'numeric', hour12: false });

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inrCompact = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 1 });
const count = new Intl.NumberFormat('en-IN');

type RecentOrderRow = {
    id: string;
    created_at: string;
    grand_total: number | null;
    total_amount: number | null;
    payment_status: string | null;
    financial_status: string | null;
    order_number: number | null;
};

function isPaid(row: { payment_status?: string | null; financial_status?: string | null }) {
    return String(row.payment_status ?? row.financial_status ?? '').toLowerCase() === 'paid';
}

function orderAmount(row: { grand_total?: number | null; total_amount?: number | null }) {
    return Number(row.total_amount ?? row.grand_total) || 0;
}

function greeting(now: Date) {
    const hour = Number(hourFormat.format(now));
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
}

function relativeTime(iso: string, now: Date) {
    const diffMin = Math.round((now.getTime() - new Date(iso).getTime()) / 60000);
    if (diffMin < 1) return 'now';
    if (diffMin < 60) return `${diffMin}m`;
    const diffH = Math.round(diffMin / 60);
    if (diffH < 24) return `${diffH}h`;
    const diffD = Math.round(diffH / 24);
    if (diffD < 7) return `${diffD}d`;
    return shortDateFormat.format(new Date(iso));
}

type ActivityItem = {
    title: string;
    description: string;
    date: string;
    Icon: typeof ShoppingBag;
    tone: string;
};

function ActivityRow({ act, now }: { act: ActivityItem; now: Date }) {
    return (
        <>
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${act.tone}`}>
                <act.Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-gray-900">{act.title}</span>
                <span className="block truncate text-xs text-gray-500">{act.description}</span>
            </span>
            <span className="shrink-0 text-xs font-medium text-gray-400 tabular-nums">{relativeTime(act.date, now)}</span>
        </>
    );
}

export default async function AdminDashboard() {
    const supabase = await createClient();
    const { permissions } = await getCurrentAccess();
    const can = (permission: string) => (permissions as string[]).includes(permission);

    const now = new Date();
    // Fetch one extra day so "yesterday" is always available for the comparison.
    const chartStart = new Date(now.getTime() - (CHART_DAYS + 1) * 24 * 60 * 60 * 1000).toISOString();

    const [
        { data: dashboardRows, error: dashboardError },
        { data: recentOrders },
        { data: recentUsers },
        { data: recentProducts },
        { data: weekOrders },
        { count: openOrdersCount, error: openOrdersError },
    ] = await Promise.all([
        supabase.rpc('get_admin_dashboard_summary'),
        supabase.from('orders').select('id, created_at, grand_total, total_amount, payment_status, financial_status, order_number').order('created_at', { ascending: false }).limit(5),
        supabase.from('users').select('id, created_at, full_name, email').order('created_at', { ascending: false }).limit(5),
        supabase.from('products').select('id, created_at, title').order('created_at', { ascending: false }).limit(5),
        supabase.from('orders').select('created_at, grand_total, total_amount, payment_status, financial_status').gte('created_at', chartStart).limit(5000),
        supabase.from('orders').select('id', { count: 'exact', head: true }).in('status', ['pending', 'processing']),
    ]);

    let productsCount = 0;
    let ordersCount = 0;
    let usersCount = 0;
    let revenueTotal = 0;

    if (!dashboardError && Array.isArray(dashboardRows) && dashboardRows[0]) {
        productsCount = Number(dashboardRows[0].products_count || 0);
        ordersCount = Number(dashboardRows[0].orders_count || 0);
        usersCount = Number(dashboardRows[0].users_count || 0);
        revenueTotal = Number(dashboardRows[0].revenue_ytd || 0);
    } else {
        const startOfYear = new Date(now.getFullYear(), 0, 1).toISOString();
        const [
            { count: fallbackProductsCount },
            { count: fallbackOrdersCount },
            { count: fallbackUsersCount },
            { data: revenueRows },
        ] = await Promise.all([
            supabase.from('products').select('id', { count: 'exact', head: true }),
            supabase.from('orders').select('id', { count: 'exact', head: true }),
            supabase.from('users').select('id', { count: 'exact', head: true }),
            supabase.from('orders').select('payment_status, financial_status, total_amount, grand_total').gte('created_at', startOfYear),
        ]);

        productsCount = fallbackProductsCount || 0;
        ordersCount = fallbackOrdersCount || 0;
        usersCount = fallbackUsersCount || 0;
        revenueTotal = (revenueRows || []).reduce((sum, row) => (isPaid(row) ? sum + orderAmount(row) : sum), 0);
    }

    // Daily buckets in store time for the last CHART_DAYS days (oldest first) plus yesterday's baseline.
    const days = Array.from({ length: CHART_DAYS + 1 }, (_, i) => {
        const date = new Date(now.getTime() - (CHART_DAYS - i) * 24 * 60 * 60 * 1000);
        return { key: dayKeyFormat.format(date), label: dayLabelFormat.format(date), revenue: 0, orders: 0 };
    });
    const byKey = new Map(days.map((d) => [d.key, d]));
    for (const row of weekOrders || []) {
        const bucket = byKey.get(dayKeyFormat.format(new Date(row.created_at)));
        if (!bucket) continue;
        bucket.orders += 1;
        if (isPaid(row)) bucket.revenue += orderAmount(row);
    }
    const today = days[days.length - 1];
    const yesterday = days[days.length - 2];
    const chartDays = days.slice(1);
    const weekRevenue = chartDays.reduce((s, d) => s + d.revenue, 0);
    const weekOrdersCount = chartDays.reduce((s, d) => s + d.orders, 0);
    const maxRevenue = Math.max(...chartDays.map((d) => d.revenue), 1);
    const changePct = yesterday.revenue > 0 ? Math.round(((today.revenue - yesterday.revenue) / yesterday.revenue) * 100) : null;

    const activities = [
        ...((recentOrders || []) as RecentOrderRow[]).map((o) => ({
            id: `order_${o.id}`,
            href: `/admin/orders/${o.id}` as string | null,
            title: `Order #${o.order_number || o.id.substring(0, 6)}`,
            description: `${inr.format(orderAmount(o))} · ${o.payment_status || o.financial_status || 'pending'}`,
            date: o.created_at,
            Icon: ShoppingBag,
            tone: 'bg-emerald-50 text-emerald-600',
        })),
        ...(recentUsers || []).map((u) => ({
            id: `user_${u.id}`,
            href: null as string | null,
            title: (u.full_name || '').trim() || u.email || 'New account',
            description: 'Signed up',
            date: u.created_at,
            Icon: User,
            tone: 'bg-sky-50 text-sky-600',
        })),
        ...(recentProducts || []).map((p) => ({
            id: `product_${p.id}`,
            href: `/admin/products/${p.id}` as string | null,
            title: p.title,
            description: 'Added to catalog',
            date: p.created_at,
            Icon: Package,
            tone: 'bg-violet-50 text-violet-600',
        })),
    ]
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        .slice(0, 8);

    const quickActions = [
        { label: 'New order', href: '/admin/orders/new', icon: Plus, show: can('manage_orders'), primary: true },
        { label: 'Add product', href: '/admin/products/new', icon: Package, show: can('manage_products') },
        { label: 'Orders', href: '/admin/orders', icon: ShoppingBag, show: can('manage_orders') },
        { label: 'Stock', href: '/admin/inventory', icon: Boxes, show: can('manage_inventory') },
    ].filter((a) => a.show);

    const stats = [
        { label: 'Revenue YTD', value: inrCompact.format(revenueTotal), full: inr.format(revenueTotal), icon: IndianRupee, href: can('manage_orders') ? '/admin/orders' : null },
        { label: 'Orders', value: count.format(ordersCount), icon: ShoppingBag, href: can('manage_orders') ? '/admin/orders' : null },
        { label: 'Products', value: count.format(productsCount), icon: Package, href: can('manage_products') ? '/admin/products' : null },
        { label: 'Customers', value: count.format(usersCount), icon: Users, href: can('manage_customers') ? '/admin/customers' : null },
    ];

    return (
        <div className="mx-auto max-w-7xl space-y-4 sm:space-y-6 lg:space-y-8">
            {/* Greeting */}
            <div className="flex items-end justify-between gap-3 pt-1">
                <div className="min-w-0">
                    <p className="text-sm text-gray-500">{longDateFormat.format(now)}</p>
                    <h1 className="text-2xl font-bold tracking-tight text-gray-900 lg:text-3xl">{greeting(now)}</h1>
                </div>
            </div>

            {/* Quick actions: horizontal scroll on phones */}
            {quickActions.length > 0 && (
                <div className="-mx-3 overflow-x-auto px-3 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
                    <div className="flex w-max gap-2">
                        {quickActions.map((action) => {
                            const Icon = action.icon;
                            return (
                                <Link
                                    key={action.href}
                                    href={action.href}
                                    className={`flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors active:scale-[0.98] ${
                                        action.primary
                                            ? 'border-black bg-black text-white hover:bg-gray-800'
                                            : 'border-gray-200 bg-white text-gray-800 hover:bg-gray-50'
                                    }`}
                                >
                                    <Icon className="h-4 w-4" />
                                    {action.label}
                                </Link>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Today hero */}
            <section className="overflow-hidden rounded-3xl bg-black p-5 text-white shadow-sm sm:p-6">
                <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/50">Today&apos;s sales</p>
                        <p className="mt-2 text-4xl font-bold tracking-tight tabular-nums">{inr.format(today.revenue)}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/70">
                            <span>{today.orders} order{today.orders === 1 ? '' : 's'}</span>
                            {changePct !== null && (
                                <span className={`inline-flex items-center gap-0.5 font-semibold ${changePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                    {changePct >= 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                                    {Math.abs(changePct)}% vs yesterday
                                </span>
                            )}
                        </div>
                    </div>
                    {!openOrdersError && openOrdersCount !== null && can('manage_orders') && (
                        <Link
                            href="/admin/orders"
                            className="flex shrink-0 flex-col items-center rounded-2xl bg-white/10 px-4 py-3 text-center transition-colors hover:bg-white/15"
                        >
                            <Truck className="h-5 w-5 text-amber-300" />
                            <span className="mt-1 text-xl font-bold tabular-nums">{openOrdersCount}</span>
                            <span className="text-[11px] text-white/60">to fulfil</span>
                        </Link>
                    )}
                </div>
            </section>

            {/* KPI grid: 2 columns on phones, 4 on desktop */}
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-6">
                {stats.map((stat) => {
                    const Icon = stat.icon;
                    const body = (
                        <>
                            <div className="flex items-center justify-between">
                                <p className="text-xs font-medium text-gray-500 sm:text-sm">{stat.label}</p>
                                <Icon className="h-4 w-4 text-gray-300" />
                            </div>
                            <p className="mt-2 truncate text-xl font-bold tracking-tight text-gray-900 tabular-nums sm:text-2xl" title={stat.full}>
                                {stat.value}
                            </p>
                        </>
                    );
                    const cls = 'block rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-5 lg:p-6';
                    return stat.href ? (
                        <Link key={stat.label} href={stat.href} className={`${cls} transition-colors hover:border-gray-200 active:bg-gray-50`}>
                            {body}
                        </Link>
                    ) : (
                        <div key={stat.label} className={cls}>{body}</div>
                    );
                })}
            </section>

            <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-3 xl:gap-8">
                {/* 7-day revenue */}
                <section className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6 xl:col-span-2">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <h3 className="text-base font-bold text-gray-900 sm:text-lg">Last 7 days</h3>
                            <p className="text-sm text-gray-500">
                                {inr.format(weekRevenue)} paid · {weekOrdersCount} order{weekOrdersCount === 1 ? '' : 's'}
                            </p>
                        </div>
                    </div>

                    <div className="mt-5 flex h-44 items-end gap-2 sm:h-56 sm:gap-3" role="img" aria-label={`Paid revenue per day for the last ${CHART_DAYS} days`}>
                        {chartDays.map((day, i) => {
                            const isToday = i === chartDays.length - 1;
                            const pct = Math.max((day.revenue / maxRevenue) * 100, day.revenue > 0 ? 4 : 1.5);
                            return (
                                <div key={day.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                                    <span className={`text-[10px] font-semibold tabular-nums sm:text-xs ${day.revenue > 0 ? 'text-gray-600' : 'text-transparent'}`}>
                                        {inrCompact.format(day.revenue).replace('₹', '')}
                                    </span>
                                    <div
                                        className={`w-full max-w-12 rounded-md ${isToday ? 'bg-black' : 'bg-gray-200'}`}
                                        style={{ height: `${pct}%` }}
                                        title={`${day.label}: ${inr.format(day.revenue)} · ${day.orders} orders`}
                                    />
                                    <span className={`text-[11px] sm:text-xs ${isToday ? 'font-bold text-gray-900' : 'text-gray-400'}`}>
                                        {isToday ? 'Today' : day.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {/* Recent activity */}
                <section className="rounded-2xl border border-gray-100 bg-white shadow-sm">
                    <div className="flex items-center justify-between px-4 pt-4 sm:px-6 sm:pt-6">
                        <h3 className="flex items-center text-base font-bold text-gray-900 sm:text-lg">
                            <Activity className="mr-2 h-5 w-5 text-gray-400" />
                            Recent activity
                        </h3>
                        {can('manage_orders') && (
                            <Link href="/admin/orders" className="-mr-2 flex min-h-11 items-center px-2 text-sm font-semibold text-gray-900 hover:underline">
                                View all
                            </Link>
                        )}
                    </div>

                    {activities.length === 0 ? (
                        <p className="px-4 py-10 text-center text-sm text-gray-500">No recent activity yet.</p>
                    ) : (
                        <ul className="mt-2 divide-y divide-gray-50 pb-2 xl:max-h-[22rem] xl:overflow-y-auto">
                            {activities.map((act) => (
                                <li key={act.id}>
                                    {act.href ? (
                                        <Link href={act.href} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-gray-50 active:bg-gray-100 sm:px-6">
                                            <ActivityRow act={act} now={now} />
                                            <ChevronRight className="h-4 w-4 shrink-0 text-gray-300" />
                                        </Link>
                                    ) : (
                                        <div className="flex items-center gap-3 px-4 py-3 pr-11 sm:px-6 sm:pr-[3.25rem]">
                                            <ActivityRow act={act} now={now} />
                                        </div>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </div>
    );
}
