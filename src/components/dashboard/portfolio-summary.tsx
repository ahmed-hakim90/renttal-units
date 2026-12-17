import { getTranslations } from 'next-intl/server';
import { Link } from '@/lib/i18n/navigation';
import { Section } from '@/components/ui/section';
import { formatCurrency, formatNumber } from '@/lib/i18n/format';
import type { Locale } from '@/lib/i18n/routing';
import type { DashboardPortfolioSummary, DashboardStats } from '@/types/database';
import { CalendarClock, CalendarDays, CalendarRange, ChevronLeft, ScrollText, Wallet } from 'lucide-react';

export async function PortfolioSummary({
  summary,
  locale,
  canViewContracts = false,
  canViewInvoices = false,
  dueBuckets,
}: {
  summary: DashboardPortfolioSummary;
  locale: string;
  canViewContracts?: boolean;
  canViewInvoices?: boolean;
  dueBuckets: DashboardStats['dueBuckets'];
}) {
  const t = await getTranslations('dashboard');
  const loc = locale as Locale;

  const cards = [
    ...(canViewInvoices ? dueBuckets.map((bucket, index) => ({
      key: `due-${bucket.fromDay}-${bucket.toDay}`,
      label: index === 0
        ? t('dueWithinDays', { days: bucket.toDay })
        : t('dueBetweenDays', { from: bucket.fromDay, to: bucket.toDay }),
      value: formatNumber(bucket.count, loc),
      href: '/due-this-month' as const,
      icon: index === 0 ? CalendarDays : CalendarRange,
      iconColor: index === 0
        ? 'bg-sky-50 text-sky-700'
        : index === 1
          ? 'bg-amber-50 text-amber-700'
          : 'bg-orange-50 text-orange-700',
      canOpen: true,
    })) : []),
    {
      key: 'activeContractsLabel',
      label: t('activeContractsLabel'),
      value: formatNumber(summary.activeContracts, loc),
      href: '/contracts' as const,
      icon: ScrollText,
      iconColor: 'bg-indigo-50 text-indigo-700',
      canOpen: canViewContracts,
    },
    ...(canViewContracts ? [{
      key: 'expiringContracts',
      label: t('expiringContracts'),
      value: formatNumber(summary.expiringContracts, loc),
      href: '/contracts?expiring=30' as const,
      icon: CalendarClock,
      iconColor: 'bg-rose-50 text-rose-700',
      canOpen: true,
    }] : []),
    {
      key: 'monthlyRevenue',
      label: t('monthlyRevenue'),
      value: formatCurrency(summary.monthlyRevenue, loc),
      href: '/contracts' as const,
      icon: Wallet,
      iconColor: 'bg-emerald-50 text-emerald-700',
      canOpen: canViewContracts,
    },
  ];

  return (
    <Section
      title={t('portfolioTitle')}
      description={t('portfolioDescription')}
      icon={<Wallet />}
      flush
    >
      <ul className="divide-y divide-border/70">
        {cards.map((card) => {
          const content = (
            <>
              <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-lg ${card.iconColor}`}>
                <card.icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{card.label}</span>
              <span className="num shrink-0 text-base font-bold tracking-tight text-foreground">{card.value}</span>
              {card.canOpen && (
                <ChevronLeft
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground/50 transition-transform duration-200 ease-out-soft group-hover:-translate-x-0.5 ltr:rotate-180 ltr:group-hover:translate-x-0.5"
                />
              )}
            </>
          );

          return (
            <li key={card.key}>
              {card.canOpen ? (
                <Link
                  href={card.href}
                  className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:bg-muted/60 focus-visible:outline-none sm:px-5"
                >
                  {content}
                </Link>
              ) : (
                <div className="flex items-center gap-3 px-4 py-3 sm:px-5">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
