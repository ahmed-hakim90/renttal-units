import { getTranslations } from 'next-intl/server';
import { Link } from '@/lib/i18n/navigation';
import { Section } from '@/components/ui/section';
import { buttonStyles } from '@/components/ui/button';
import { formatCurrency, formatNumber } from '@/lib/i18n/format';
import type { Locale } from '@/lib/i18n/routing';
import type { DashboardDebtAgingSummary } from '@/types/database';
import { AlertTriangle } from 'lucide-react';

const BUCKETS = [
  { key: 'days1to30' as const, reportKey: 'days1to30', color: 'bg-amber-400' },
  { key: 'days31to60' as const, reportKey: 'days31to60', color: 'bg-orange-500' },
  { key: 'days61to90' as const, reportKey: 'days61to90', color: 'bg-red-500' },
  { key: 'over90' as const, reportKey: 'over90', color: 'bg-red-800' },
];

export async function DebtAgingSummary({
  summary,
  locale,
  canNavigate = true,
}: {
  summary: DashboardDebtAgingSummary;
  locale: string;
  canNavigate?: boolean;
}) {
  const t = await getTranslations('dashboard');
  const tr = await getTranslations('reports');
  const loc = locale as Locale;

  const total = summary.totalOutstanding;
  const share = (amount: number) => (total > 0 ? Math.max(0, (amount / total) * 100) : 0);

  return (
    <Section
      title={t('debtAgingTitle')}
      description={t('debtAgingDescription')}
      icon={<AlertTriangle />}
      actions={canNavigate ? (
        <Link href="/reports/debt-aging" className={buttonStyles({ variant: 'outline', size: 'sm' })}>
          {t('viewDebtAging')}
        </Link>
      ) : undefined}
    >
      <p className="text-xs font-medium text-muted-foreground">{t('totalOutstanding')}</p>
      <p className="num mt-1 text-2xl font-bold tracking-tight text-foreground">
        {formatCurrency(total, loc)}
      </p>

      <div className="meter mt-4 h-2.5" role="img" aria-label={t('debtAgingTitle')}>
        {BUCKETS.map(({ key, color }) => (
          summary[key].totalAmount > 0
            ? <span key={key} className={color} style={{ width: `${share(summary[key].totalAmount)}%` }} />
            : null
        ))}
      </div>

      <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {BUCKETS.map(({ key, reportKey, color }) => {
          const bucket = summary[key];
          return (
            <li key={key} className="flex items-start gap-2.5">
              <span aria-hidden="true" className={`mt-1.5 size-2.5 shrink-0 rounded-sm ${color}`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm text-muted-foreground">{tr(reportKey)}</span>
                  <span className="num shrink-0 text-sm font-semibold text-foreground">
                    {formatCurrency(bucket.totalAmount, loc)}
                  </span>
                </div>
                <p className="num text-xs text-muted-foreground">
                  {t('agingInvoiceCount', { count: formatNumber(bucket.count, loc) })}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
