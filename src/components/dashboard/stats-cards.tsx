'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/lib/i18n/navigation';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { AlertTriangle, Calendar, FileText, CreditCard } from 'lucide-react';
import type { DashboardStats } from '@/types/database';
import { formatCurrency, formatNumber } from '@/lib/i18n/format';
import type { Locale } from '@/lib/i18n/routing';
import { cn } from '@/lib/utils';

const cards = [
  {
    key: 'overdue' as const,
    href: '/invoices',
    icon: AlertTriangle,
    color: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-100',
    accent: 'from-red-500/80 to-rose-400/60',
    glow: 'bg-red-500/10',
  },
  {
    key: 'dueThisMonth' as const,
    href: '/due-this-month',
    icon: Calendar,
    color: 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-100',
    accent: 'from-blue-600/80 to-sky-400/60',
    glow: 'bg-blue-500/10',
  },
  {
    key: 'awaitingPayment' as const,
    href: '/invoices',
    icon: FileText,
    color: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-100',
    accent: 'from-amber-500/80 to-yellow-400/60',
    glow: 'bg-amber-500/10',
  },
  {
    key: 'partialPayments' as const,
    href: '/partial-payments',
    icon: CreditCard,
    color: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100',
    accent: 'from-emerald-600/80 to-teal-400/60',
    glow: 'bg-emerald-500/10',
  },
];

export function DashboardStatsCards({
  stats,
  locale,
  canNavigate = true,
  showPaymentStatusPages = true,
}: {
  stats: DashboardStats;
  locale: string;
  canNavigate?: boolean;
  showPaymentStatusPages?: boolean;
}) {
  const t = useTranslations('dashboard');
  const loc = locale as Locale;
  const statValues = {
    overdue: stats.overdueCount,
    dueThisMonth: stats.dueThisMonth,
    awaitingPayment: stats.awaitingPayment,
    partialPayments: stats.partialPayments,
  };
  const visibleCards = cards.filter((card) => (
    showPaymentStatusPages || card.href !== '/partial-payments'
  ));

  return (
    <div className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {visibleCards.map(({ key, href, icon: Icon, color, accent, glow }) => {
        const card = (
          <Card
            className={cn(
              'group relative h-full overflow-hidden p-4',
              canNavigate && 'hover-lift cursor-pointer',
            )}
          >
            <span
              aria-hidden="true"
              className={cn('absolute inset-x-0 top-0 h-1 bg-gradient-to-l opacity-80 transition-opacity group-hover:opacity-100', accent)}
            />
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute -end-10 -top-10 size-32 rounded-full blur-2xl transition-transform duration-500 ease-out-soft group-hover:scale-125',
                glow,
              )}
            />
            <div className="relative flex items-start justify-between gap-3">
              <div className="min-w-0">
                <CardDescription>{t(key)}</CardDescription>
                <CardTitle className="mt-1.5 text-2xl tabular-nums tracking-tight">
                  {formatNumber(statValues[key], loc)}
                </CardTitle>
                {key === 'overdue' && (
                  <p className="mt-1 text-sm font-medium text-muted-foreground">
                    {formatCurrency(stats.overdueAmount, loc)}
                  </p>
                )}
                {key === 'dueThisMonth' && (
                  <p className="mt-1 text-sm font-medium text-muted-foreground">
                    {formatCurrency(stats.dueThisMonthAmount, loc)}
                  </p>
                )}
              </div>
              <div className={cn('icon-tile transition-transform duration-300 ease-spring group-hover:-rotate-6 group-hover:scale-110', color)}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
          </Card>
        );

        return canNavigate ? (
          <Link
            key={key}
            href={href}
            className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            {card}
          </Link>
        ) : (
          <div key={key}>{card}</div>
        );
      })}
    </div>
  );
}
