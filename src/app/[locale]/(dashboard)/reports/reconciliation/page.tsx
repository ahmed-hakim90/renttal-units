import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageHeader } from '@/components/layout/page-header';
import { getOdooReconciliationReport } from '@/lib/actions/admin';
import { OdooReconciliationReport } from '@/components/reports/odoo-reconciliation-report';
import { requirePermission } from '@/lib/auth/session';
import { getCorrelationId } from '@/lib/observability/correlation-id';
import { redirect } from '@/lib/i18n/navigation';
import { loadFeatureFlags } from '@/lib/features/load-feature-flags';

export default async function OdooReconciliationPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const ctx = { correlation_id: await getCorrelationId() };
  const auth = await requirePermission(locale, 'reports.view', ctx);
  const featureFlags = await loadFeatureFlags({ ...ctx, user_id: auth.userId, role: auth.role });
  if (!featureFlags.reports_operational) {
    redirect({ href: '/dashboard', locale });
  }

  const t = await getTranslations('reports');
  const report = await getOdooReconciliationReport(locale);
  if (!report) {
    redirect({ href: '/dashboard', locale });
  }

  return (
    <div>
      <PageHeader compact title={t('reconTitle')} subtitle={t('reconSubtitle')} />
      <OdooReconciliationReport summary={report!.summary} issues={report!.issues} locale={locale} />
    </div>
  );
}
