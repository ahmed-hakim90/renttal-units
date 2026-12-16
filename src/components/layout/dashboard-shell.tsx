'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import { Header } from '@/components/layout/header';
import { MobileBottomNavigation } from '@/components/layout/mobile-bottom-navigation';
import { Sidebar } from '@/components/layout/sidebar';
import { SessionNotifications } from '@/components/notifications/session-notifications';
import { usePathname } from '@/lib/i18n/navigation';
import { cn } from '@/lib/utils';
import type { FeatureFlags } from '@/lib/features';
import type { ActionableNotification } from '@/lib/notifications/guards';
import type { AuthContext } from '@/types/database';
import type { InvoiceNavigationCounts } from '@/components/layout/sidebar';

// The desktop sidebar's collapsed state is remembered between visits.
const SIDEBAR_STORAGE_KEY = 'rentara.sidebarCollapsed';
const sidebarListeners = new Set<() => void>();
let sidebarCollapsedFallback = false;

function subscribeSidebarPreference(listener: () => void) {
  sidebarListeners.add(listener);
  return () => {
    sidebarListeners.delete(listener);
  };
}

function readSidebarCollapsed() {
  try {
    const stored = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    return stored == null ? sidebarCollapsedFallback : stored === '1';
  } catch {
    return sidebarCollapsedFallback;
  }
}

function writeSidebarCollapsed(value: boolean) {
  sidebarCollapsedFallback = value;
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, value ? '1' : '0');
  } catch {
    // Storage can be unavailable in private browsing; the toggle still works for this page.
  }
  sidebarListeners.forEach((listener) => listener());
}

export function DashboardShell({
  auth,
  invoiceNavigationCounts,
  featureFlags,
  headerNotifications,
  sessionNotifications,
  locale,
  children,
}: {
  auth: AuthContext;
  invoiceNavigationCounts: InvoiceNavigationCounts;
  featureFlags: FeatureFlags;
  headerNotifications: ActionableNotification[];
  sessionNotifications: ActionableNotification[];
  locale: string;
  children: React.ReactNode;
}) {
  const t = useTranslations('common');
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const collapsed = useSyncExternalStore(
    subscribeSidebarPreference,
    readSidebarCollapsed,
    () => false,
  );

  const toggleCollapsed = () => writeSidebarCollapsed(!collapsed);

  useEffect(() => {
    if (!mobileOpen) return;

    const originalOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', closeOnEscape);

    return () => {
      document.body.style.overflow = originalOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-dvh overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[60] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
      >
        {t('skipToContent')}
      </a>
      <SessionNotifications notifications={sessionNotifications} locale={locale} />
      <Sidebar
        auth={auth}
        invoiceNavigationCounts={invoiceNavigationCounts}
        featureFlags={featureFlags}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onToggleCollapsed={toggleCollapsed}
      />
      <div className={cn('min-w-0 transition-[padding] duration-300 ease-out-soft lg:ps-64', collapsed && 'lg:ps-20')}>
        <Header auth={auth} notifications={headerNotifications} locale={locale} />
        <main
          id="main-content"
          tabIndex={-1}
          className="dashboard-content w-full px-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-4 focus:outline-none sm:px-6 sm:pt-6 lg:p-8"
        >
          {/* Re-keyed on navigation so each page fades in gently. */}
          <div key={pathname} className="page-enter">
            {children}
          </div>
        </main>
      </div>
      <MobileBottomNavigation auth={auth} onOpenMenu={() => setMobileOpen(true)} />
    </div>
  );
}
