'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CheckCircle2, ArrowLeftRight } from 'lucide-react';
import { Link } from '@/lib/i18n/navigation';
import { EmptyState } from '@/components/ui/empty-state';
import { Metric, Section } from '@/components/ui/section';
import { formatCurrency, formatDate } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/i18n/routing';
import type {
  ReconciliationIssue,
  ReconciliationIssueKind,
  ReconciliationSummary,
} from '@/lib/rental/odoo-reconciliation';

export type ReconciliationReportIssue = ReconciliationIssue & {
  tenantName: string | null;
  unitNumber: string | null;
};

const KINDS: ReconciliationIssueKind[] = [
  'missing_in_odoo',
  'amount_mismatch',
  'paid_mismatch',
  'contract_without_invoices',
];

export function OdooReconciliationReport({
  summary,
  issues,
  locale,
}: {
  summary: ReconciliationSummary;
  issues: ReconciliationReportIssue[];
  locale: string;
}) {
  const t = useTranslations('reports');
  const loc = locale as Locale;
  const [filter, setFilter] = useState<ReconciliationIssueKind | 'all'>('all');

  const visible = useMemo(
    () => (filter === 'all' ? issues : issues.filter((issue) => issue.kind === filter)),
    [issues, filter],
  );

  if (issues.length === 0) {
    return (
      <EmptyState
        icon={<CheckCircle2 />}
        title={t('reconAllClearTitle')}
        description={t('reconAllClearDescription')}
      />
    );
  }

  return (
    <div className="space-y-4">
      <Section title={t('reconSummaryTitle')} description={t('reconSummaryDescription')} icon={<ArrowLeftRight />}>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {KINDS.map((kind) => (
            <Metric
              key={kind}
              label={t(`reconKind.${kind}`)}
              value={summary[kind]}
              tone={summary[kind] > 0 ? (kind === 'contract_without_invoices' ? 'warning' : 'danger') : 'muted'}
            />
          ))}
        </div>
      </Section>

      <nav aria-label={t('reconFilterLabel')} className="flex gap-1 overflow-x-auto pb-1">
        {(['all', ...KINDS] as const).map((kind) => {
          const count = kind === 'all' ? issues.length : summary[kind];
          const active = filter === kind;
          return (
            <button
              key={kind}
              type="button"
              onClick={() => setFilter(kind)}
              aria-pressed={active}
              disabled={kind !== 'all' && count === 0}
              className={cn(
                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors duration-200 disabled:opacity-40',
                active
                  ? 'border-brand-navy bg-brand-navy text-white'
                  : 'border-border bg-card text-muted-foreground hover:border-primary/25 hover:text-foreground',
              )}
            >
              {kind === 'all' ? t('reconAll') : t(`reconKind.${kind}`)}
              <span className={cn('num rounded-full px-1.5 text-xs', active ? 'bg-white/15' : 'bg-muted')}>{count}</span>
            </button>
          );
        })}
      </nav>

      <Section title={t('reconListTitle')} flush>
        <ul className="divide-y divide-border/70">
          {visible.map((issue, index) => (
            <li key={`${issue.kind}-${issue.contractId}-${issue.invoiceId ?? issue.odooInvoiceName ?? index}`} className="px-4 py-3.5 sm:px-5">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                        issue.kind === 'contract_without_invoices'
                          ? 'bg-warning/10 text-warning'
                          : 'bg-destructive/10 text-destructive',
                      )}
                    >
                      {t(`reconKind.${issue.kind}`)}
                    </span>
                    <Link
                      href={`/contracts/${issue.contractId}`}
                      className="num font-semibold text-foreground underline-offset-4 hover:underline"
                    >
                      {issue.contractNumber}
                    </Link>
                  </div>
                  <p className="mt-1 truncate text-sm text-muted-foreground">
                    {[issue.tenantName, issue.unitNumber && t('reconUnit', { unit: issue.unitNumber })]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{t(`reconHint.${issue.kind}`)}</p>
                </div>
                <dl className="grid grid-cols-2 gap-x-5 gap-y-1 text-sm sm:grid-cols-[auto_auto_auto]">
                  {issue.invoiceNumber && (
                    <div className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{t('reconInvoice')}</dt>
                      <dd className="num truncate font-medium">{issue.invoiceNumber}</dd>
                    </div>
                  )}
                  {issue.odooInvoiceName && (
                    <div className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{t('reconOdooInvoice')}</dt>
                      <dd className="num truncate font-medium" dir="ltr">{issue.odooInvoiceName}</dd>
                    </div>
                  )}
                  {issue.dueDate && (
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('reconDueDate')}</dt>
                      <dd className="num font-medium">{formatDate(issue.dueDate, loc)}</dd>
                    </div>
                  )}
                  {issue.localAmount !== undefined && (
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('reconLocalAmount')}</dt>
                      <dd className="num font-medium">{formatCurrency(issue.localAmount, loc)}</dd>
                    </div>
                  )}
                  {issue.odooAmount !== undefined && (
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('reconOdooAmount')}</dt>
                      <dd className="num font-medium">{formatCurrency(issue.odooAmount, loc)}</dd>
                    </div>
                  )}
                  {issue.difference !== undefined && (
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('reconDifference')}</dt>
                      <dd className="num font-semibold text-destructive">{formatCurrency(issue.difference, loc)}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
