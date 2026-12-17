import { getTranslations } from 'next-intl/server';
import { Link } from '@/lib/i18n/navigation';
import { formatNumber } from '@/lib/i18n/format';
import type { Locale } from '@/lib/i18n/routing';
import type { DashboardOdooHealth } from '@/types/database';
import { ChevronLeft, CloudAlert, FilePenLine } from 'lucide-react';

export async function DashboardSecondaryAlerts({
  draftContracts,
  odooHealth,
  locale,
  canViewContracts,
  canManageOdoo,
}: {
  draftContracts: number;
  odooHealth: DashboardOdooHealth | null;
  locale: string;
  canViewContracts: boolean;
  canManageOdoo: boolean;
}) {
  const t = await getTranslations('dashboard');
  const loc = locale as Locale;
  const odooIssueCount = odooHealth
    ? odooHealth.failedCount + odooHealth.needsReviewCount
    : 0;
  const showDrafts = draftContracts > 0 && canViewContracts;
  const showOdoo = Boolean(canManageOdoo && odooHealth && odooIssueCount > 0);

  if (!showDrafts && !showOdoo) return null;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {showDrafts && (
        <Link
          href="/contracts"
          className="group flex items-center gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/60 px-4 py-3 transition-colors hover:bg-amber-50 animate-fade-up"
        >
          <div className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
            <FilePenLine className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-amber-950">{t('draftContractsTitle')}</p>
            <p className="mt-0.5 text-sm text-amber-900/80">
              {t('draftContractsDescription', { count: formatNumber(draftContracts, loc) })}
            </p>
          </div>
          <ChevronLeft aria-hidden="true" className="ms-auto size-4 shrink-0 opacity-50 transition-transform duration-200 ease-out-soft group-hover:-translate-x-0.5 ltr:rotate-180 ltr:group-hover:translate-x-0.5" />
        </Link>
      )}

      {showOdoo && odooHealth && (
        <Link
          href="/invoices"
          className="group flex items-center gap-3 rounded-2xl border border-red-200/80 bg-red-50/60 px-4 py-3 transition-colors hover:bg-red-50 animate-fade-up"
        >
          <div className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-800">
            <CloudAlert className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-red-950">{t('odooHealthTitle')}</p>
            <p className="mt-0.5 text-sm text-red-900/80">
              {t('odooHealthDescription', {
                failed: formatNumber(odooHealth.failedCount, loc),
                needsReview: formatNumber(odooHealth.needsReviewCount, loc),
              })}
            </p>
          </div>
          <ChevronLeft aria-hidden="true" className="ms-auto size-4 shrink-0 opacity-50 transition-transform duration-200 ease-out-soft group-hover:-translate-x-0.5 ltr:rotate-180 ltr:group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}
