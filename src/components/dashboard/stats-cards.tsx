'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/lib/i18n/navigation';
import { AlertTriangle, ArrowUpLeft, Calendar, CreditCard, FileText } from 'lucide-react';
import type { DashboardStats } from '@/types/database';
import { formatCurrency, formatNumber } from '@/lib/i18n/format';
import type { Locale } from '@/lib/i18n/routing';
import { cn } from '@/lib/utils';

const cards = [
  {
    key: 'overdue' as const,
    href: '/invoices',
    icon: AlertTriangle,
    tile: 'bg-red-50 text-red-700',
    alert: true,
  },
  {
    key: 'dueThisMonth' as const,
    href: '/due-this-month',
    icon: Calendar,
    tile: 'bg-blue-50 text-blue-700',
    alert: false,
  },
  {
    key: 'awaitingPayment' as const,
    href: '/invoices',
    icon: FileText,
    tile: 'bg-amber-50 text-amber-700',
    alert: false,
  },
  {
    key: 'partialPayments' as const,
    href: '/partial-payments',
    icon: CreditCard,
    tile: 'bg-emerald-50 text-emerald-700',
    alert: false,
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
  const amounts: Partial<Record<keyof typeof statValues, number>> = {
    overdue: stats.overdueAmount,
    dueThisMonth: stats.dueThisMonthAmount,
  };
  const descriptions = {
    overdue: t('overdueDesc'),
    dueThisMonth: t('dueThisMonthDesc'),
    awaitingPayment: t('awaitingPaymentDesc'),
    partialPayments: t('partialPaymentsDesc'),
  };
  const visibleCards = cards.filter((card) => (
    showPaymentStatusPages || card.href !== '/partial-payments'
  ));

  return (
    <div className="stagger grid grid-cols-2 gap-3 xl:grid-cols-4">
      {visibleCards.map(({ key, href, icon: Icon, tile, alert }) => {
        const value = statValues[key];
        const amount = amounts[key];
        const isAlert = alert && value > 0;
        const card = (
          <div
            className={cn(
              'group relative flex h-full flex-col rounded-2xl border bg-card p-4 shadow-[0_1px_2px_rgb(15_23_42/0.04)] sm:p-5',
              isAlert ? 'border-red-200' : 'border-border',
              canNavigate && 'hover-lift cursor-pointer',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={cn('inline-flex size-9 items-center justify-center rounded-xl', tile)}>
                <Icon className="size-4" />
              </span>
              {canNavigate && (
                <ArrowUpLeft
                  aria-hidden="true"
                  className="size-4 text-muted-foreground/60 transition-[transform,color] duration-200 ease-out-soft group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground ltr:-scale-x-100 ltr:group-hover:translate-x-0.5"
                />
              )}
            </div>
            <p className="mt-4 text-sm font-medium text-muted-foreground">{t(key)}</p>
            <p
              className={cn(
                'num mt-1 text-[1.75rem] font-bold leading-none tracking-tight sm:text-3xl',
                isAlert ? 'text-red-700' : 'text-foreground',
              )}
            >
              {formatNumber(value, loc)}
            </p>
            <p className="num mt-2 min-h-5 text-sm font-medium text-muted-foreground">
              {amount !== undefined ? formatCurrency(amount, loc) : null}
            </p>
            <p className="mt-auto hidden pt-3 text-xs leading-5 text-muted-foreground/90 sm:block">
              {descriptions[key]}
            </p>
          </div>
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
