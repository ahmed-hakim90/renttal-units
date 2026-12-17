import { ArrowLeft, Building2, FileText, Pencil, ReceiptText } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/lib/i18n/navigation';
import { Badge } from '@/components/ui/badge';
import { buttonStyles } from '@/components/ui/button';
import { Metric, Section } from '@/components/ui/section';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/layout/page-header';
import { formatCurrency, formatDate, formatNumber } from '@/lib/i18n/format';
import type { Locale } from '@/lib/i18n/routing';
import type { Contract, Invoice, Unit } from '@/types/database';

function getLocationName(unit: Unit, locale: string) {
  if (!unit.location) return '';
  return locale === 'ar'
    ? unit.location.name_ar || unit.location.name_en
    : unit.location.name_en || unit.location.name_ar;
}

export async function UnitDetail({
  unit,
  contracts,
  invoices,
  locale,
  canEdit = false,
}: {
  unit: Unit;
  contracts: Contract[];
  invoices: Invoice[];
  locale: string;
  canEdit?: boolean;
}) {
  const [t, tc] = await Promise.all([
    getTranslations('units'),
    getTranslations('common'),
  ]);
  const loc = locale as Locale;
  const locationName = getLocationName(unit, locale);

  return (
    <div className="space-y-4">
      <PageHeader
        title={unit.unit_number}
        subtitle={locationName}
        meta={(
          <>
            <Badge status={unit.status} label={tc(`status.${unit.status}`)} />
            <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
              {unit.active_contract ? t('hasActiveContract') : t('noActiveContract')}
            </span>
          </>
        )}
        actions={(
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            {canEdit && (
              <Link
                href={`/units?edit=${unit.id}`}
                className={buttonStyles({ size: 'sm' })}
              >
                <Pencil />
                {t('edit')}
              </Link>
            )}
            <Link
              href="/units"
              className={buttonStyles({ variant: 'outline', size: 'sm' })}
            >
              <ArrowLeft className="rtl:rotate-180" />
              {t('backToUnits')}
            </Link>
          </div>
        )}
      />

      <div className="surface-panel grid grid-cols-2 gap-4 p-4 sm:grid-cols-4 sm:p-5">
        <Metric label={t('floor')} value={unit.floor || '—'} />
        <Metric
          label={t('areaSqm')}
          value={unit.area_sqm == null ? '—' : formatNumber(Number(unit.area_sqm), loc)}
        />
        <Metric label={t('contractsHistory')} value={formatNumber(contracts.length, loc)} />
        <Metric label={t('invoicesHistory')} value={formatNumber(invoices.length, loc)} />
      </div>

      <Section
        title={t('contractsHistory')}
        description={t('contractsCount', { count: contracts.length })}
        icon={<FileText />}
        flush
      >
        {contracts.length === 0 ? (
          <EmptyState bare className="py-10" icon={<FileText />} title={t('noContractsHistory')} />
        ) : (
          <ul className="divide-y divide-border/70">
            {contracts.map((contract) => (
              <li key={contract.id}>
                <Link
                  href={`/contracts/${contract.id}`}
                  className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground" dir="auto">{contract.contract_number}</p>
                    <p className="num mt-0.5 text-sm text-muted-foreground">
                      {contract.start_date && contract.end_date
                        ? `${formatDate(contract.start_date, loc)} – ${formatDate(contract.end_date, loc)}`
                        : '—'}
                    </p>
                    <p className="mt-0.5 text-sm text-muted-foreground" dir="auto">
                      {contract.tenant?.full_name ?? '—'} · {tc(`paymentCycle.${contract.payment_cycle}`)} ·{' '}
                      {contract.tax_mode === 'taxable' ? t('taxable') : t('nonTaxable')}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                    <span className="num font-semibold">
                      {formatCurrency(Number(contract.total_amount), loc)}
                    </span>
                    <Badge status={contract.status} label={t(`contractStatusLabel.${contract.status}`)} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title={t('invoicesHistory')}
        description={t('invoicesCount', { count: invoices.length })}
        icon={<ReceiptText />}
        flush
      >
        {invoices.length === 0 ? (
          <EmptyState bare className="py-10" icon={<ReceiptText />} title={t('noInvoicesHistory')} />
        ) : (
          <ul className="divide-y divide-border/70">
            {invoices.map((invoice) => (
              <li key={invoice.id} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="min-w-0">
                  <p className="break-words font-semibold text-foreground" dir="auto">{invoice.invoice_number}</p>
                  <p className="num mt-0.5 text-sm text-muted-foreground">
                    {formatDate(invoice.period_start, loc)} – {formatDate(invoice.period_end, loc)}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground" dir="auto">
                    {t('odooProduct')}: {invoice.odoo_invoice_name ?? t(`odooSyncStatus.${invoice.odoo_sync_status}`)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                  <span className="num font-semibold">
                    {formatCurrency(Number(invoice.amount), loc)}
                  </span>
                  <Badge status={invoice.status} label={tc(`status.${invoice.status}`)} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Link
        href={`/locations/${unit.location_id}`}
        className="inline-flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        <Building2 className="h-4 w-4" />
        {locationName}
      </Link>
    </div>
  );
}
