'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { BarChart3, FileText, Rows3 } from 'lucide-react';
import { Link } from '@/lib/i18n/navigation';
import { Badge } from '@/components/ui/badge';
import { buttonStyles } from '@/components/ui/button';
import { Metric, Section } from '@/components/ui/section';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/layout/page-header';
import { cn } from '@/lib/utils';
import { formatCurrency, formatNumber } from '@/lib/i18n/format';
import type { Locale } from '@/lib/i18n/routing';
import type { Location, Unit, UnitStatus } from '@/types/database';
import type { OdooInvoiceDocument } from '@/types/database';
import { OdooDocumentsTable } from '@/components/invoices/odoo-documents-table';

type StatusFilter = 'all' | UnitStatus;

function getLocationName(location: Location, locale: string) {
  return locale === 'ar'
    ? location.name_ar || location.name_en
    : location.name_en || location.name_ar;
}

function getLocationSubtitle(location: Location) {
  return [location.address, location.city, location.region].filter(Boolean).join(' - ');
}

export function LocationDetail({
  location,
  units,
  locale,
  canEdit,
  showLocationStatement = true,
  showOdooDocuments = true,
  odooDocuments,
}: {
  location: Location;
  units: Unit[];
  locale: string;
  canEdit: boolean;
  showLocationStatement?: boolean;
  showOdooDocuments?: boolean;
  odooDocuments: OdooInvoiceDocument[];
}) {
  const t = useTranslations('locations');
  const tc = useTranslations('common');
  const ts = useTranslations('common.status');
  const loc = locale as Locale;
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const totals = useMemo(() => ({
    totalUnits: units.length,
    vacantUnits: units.filter((unit) => unit.status === 'vacant').length,
    occupiedUnits: units.filter((unit) => unit.status === 'occupied').length,
    maintenanceUnits: units.filter((unit) => unit.status === 'maintenance').length,
    activeContractCount: units.filter((unit) => unit.active_contract).length,
  }), [units]);

  const visibleUnits = useMemo(() => {
    if (statusFilter === 'all') return units;
    return units.filter((unit) => unit.status === statusFilter);
  }, [statusFilter, units]);

  const filters: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: 'all', label: t('allUnits'), count: totals.totalUnits },
    { key: 'vacant', label: t('vacantUnits'), count: totals.vacantUnits },
    { key: 'occupied', label: t('occupiedUnits'), count: totals.occupiedUnits },
    { key: 'maintenance', label: t('maintenanceUnits'), count: totals.maintenanceUnits },
  ];

  const statCards = [
    { key: 'totalUnits', label: t('totalUnits'), value: totals.totalUnits },
    { key: 'vacantUnits', label: t('vacantUnits'), value: totals.vacantUnits },
    { key: 'occupiedUnits', label: t('occupiedUnits'), value: totals.occupiedUnits },
    { key: 'maintenanceUnits', label: t('maintenanceUnits'), value: totals.maintenanceUnits },
    { key: 'activeContracts', label: t('activeContracts'), value: totals.activeContractCount },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={getLocationName(location, locale)}
        subtitle={getLocationSubtitle(location) || t('detailEyebrow')}
        actions={(
          <>
            {showLocationStatement && (
              <Link
                href={`/reports/location-statement?locationId=${location.id}`}
                className={buttonStyles({ variant: 'outline' })}
              >
                <FileText className="h-4 w-4" />
                {t('locationStatement')}
              </Link>
            )}
            <Link
              href={`/units?search=${encodeURIComponent(getLocationName(location, locale))}`}
              className={buttonStyles()}
            >
              <Rows3 className="h-4 w-4" />
              {t('unitsPage')}
            </Link>
          </>
        )}
      />

      <div className="surface-panel p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {statCards.map((card) => (
            <Metric key={card.key} label={card.label} value={formatNumber(card.value, loc)} />
          ))}
        </div>
        {totals.totalUnits > 0 && (
          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
              <span>{t('occupiedUnits')}</span>
              <span className="num font-semibold text-foreground">
                {formatNumber(Math.round((totals.occupiedUnits / totals.totalUnits) * 100), loc)}%
              </span>
            </div>
            <div className="meter">
              <span className="bg-brand-teal" style={{ width: `${(totals.occupiedUnits / totals.totalUnits) * 100}%` }} />
              {totals.maintenanceUnits > 0 && (
                <span className="bg-brand-gold" style={{ width: `${(totals.maintenanceUnits / totals.totalUnits) * 100}%` }} />
              )}
            </div>
          </div>
        )}
      </div>

      <Section
        title={t('unitsTableTitle')}
        description={t('unitsTableSubtitle')}
        icon={<Rows3 />}
        flush
        actions={(
          <div className="filter-group" role="group" aria-label={t('unitsTableTitle')}>
            {filters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                aria-pressed={statusFilter === filter.key}
                onClick={() => setStatusFilter(filter.key)}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors duration-200',
                  statusFilter === filter.key
                    ? 'bg-brand-navy text-white shadow-sm'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {filter.label}
                <span className="num text-xs opacity-80">{formatNumber(filter.count, loc)}</span>
              </button>
            ))}
          </div>
        )}
      >
        {visibleUnits.length === 0 ? (
          <EmptyState bare variant="search" icon={<BarChart3 />} title={t('noUnitsForFilter')} />
        ) : (
          <>
            <div className="grid gap-3 p-3 md:hidden">
              {visibleUnits.map((unit) => (
                <article key={unit.id} className="mobile-card">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/units/${unit.id}`}
                      className="min-w-0 break-words font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      {unit.unit_number}
                    </Link>
                    <Badge status={unit.status} label={ts(unit.status)} />
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('tenant')}</dt>
                      <dd className="mt-0.5 break-words" dir="auto">
                        {unit.tenant?.full_name ?? unit.active_contract?.tenant?.full_name ?? '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">{t('activeContract')}</dt>
                      <dd className="mt-0.5 break-words" dir="auto">{unit.active_contract?.contract_number ?? '—'}</dd>
                    </div>
                    <div className="col-span-2">
                      <dt className="text-xs text-muted-foreground">{t('rent')}</dt>
                      <dd className="mt-0.5 font-semibold tabular-nums">
                        {unit.monthly_rent == null ? '—' : formatCurrency(Number(unit.monthly_rent), loc)}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="num w-full min-w-[760px] text-[0.8125rem]">
              <thead className="bg-muted/60 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 text-start font-semibold">{t('unitNumber')}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{t('status')}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{t('tenant')}</th>
                  <th className="px-4 py-2.5 text-start font-semibold">{t('activeContract')}</th>
                  <th className="px-4 py-2.5 text-end font-semibold">{t('rent')}</th>
                </tr>
              </thead>
              <tbody>
                {visibleUnits.map((unit) => (
                  <tr key={unit.id} className="border-t border-border/70 transition-colors hover:bg-muted/40">
                    <td className="px-4 py-3 font-medium">
                      <Link
                        href={`/units/${unit.id}`}
                        className="text-primary underline-offset-4 hover:underline"
                      >
                        {unit.unit_number}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Badge status={unit.status} label={ts(unit.status)} />
                    </td>
                    <td className="px-4 py-3">{unit.tenant?.full_name ?? unit.active_contract?.tenant?.full_name ?? '—'}</td>
                    <td className="px-4 py-3">{unit.active_contract?.contract_number ?? '—'}</td>
                    <td className="px-4 py-3 text-end tabular-nums">
                      {unit.monthly_rent == null ? '—' : formatCurrency(Number(unit.monthly_rent), loc)}
                    </td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
          </>
        )}
      </Section>

      {showOdooDocuments && (
        <Section title={t('odooDocuments')} description={t('odooDocumentsSubtitle')} icon={<FileText />} flush>
          <OdooDocumentsTable documents={odooDocuments} locale={locale} />
        </Section>
      )}

      {!canEdit && (
        <p className="text-sm text-muted-foreground">{tc('viewOnly')}</p>
      )}
    </div>
  );
}
