'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Sidebar from '@/components/admin/Sidebar';
import Header from '@/components/admin/Header';
import MobileTabBar from '@/components/admin/MobileTabBar';
import { getMyPermissions } from '@/lib/actions/user-actions';

export default function AdminShell({
  children,
  permissions: initialPermissions,
}: {
  children: React.ReactNode;
  permissions?: string[];
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [fetchedPermissions, setFetchedPermissions] = useState<string[] | null>(null);
  const hasServerPermissions = Boolean(initialPermissions && initialPermissions.length > 0);
  const permissions = hasServerPermissions ? initialPermissions! : fetchedPermissions;
  const pathname = usePathname();
  const isPOS = pathname === '/admin/pos';
  const isInvoiceRoute = /^\/admin\/orders\/[^/]+\/invoice$/.test(pathname);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  // Close the drawer when the route changes (e.g. browser back while it is open).
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setSidebarOpen(false);
  }

  useEffect(() => {
    if (hasServerPermissions) return;
    // Fallback: fetch permissions if the server layout did not provide them.
    getMyPermissions().then((res) => setFetchedPermissions(res.success && res.data ? res.data : []));
  }, [hasServerPermissions]);

  if (isInvoiceRoute) {
    return <div className="min-h-screen bg-gray-100">{children}</div>;
  }

  return (
    <div className={`bg-gray-50 ${isPOS ? 'h-dvh overflow-hidden' : 'min-h-dvh'}`}>
      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} permissions={permissions} />

      <div className={`flex flex-col lg:pl-64 ${isPOS ? 'h-full' : 'min-h-dvh'}`}>
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main
          className={`min-w-0 flex-1 ${
            isPOS
              ? 'relative overflow-hidden p-0'
              : 'px-3 pt-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:px-4 sm:pt-4 lg:p-8'
          }`}
        >
          {children}
        </main>
      </div>

      {!isPOS && <MobileTabBar permissions={permissions} onMore={() => setSidebarOpen(true)} />}
    </div>
  );
}
