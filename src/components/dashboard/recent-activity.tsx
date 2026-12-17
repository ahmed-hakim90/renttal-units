'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Section } from '@/components/ui/section';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge } from '@/components/ui/badge';
import { Button, buttonStyles } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Link } from '@/lib/i18n/navigation';
import { issueDueInvoice, recordPayment } from '@/lib/actions/invoices';
import { useSingleSubmit } from '@/lib/hooks/use-single-submit';
import { formatCurrency, formatDate, formatNumber } from '@/lib/i18n/format';
import {
  getInvoiceDaysOverdue,
  getInvoiceDisplayStatus,
  getInvoiceRowHighlight,
  getOverdueBadgeClass,
  isOldOutstandingDue,
} from '@/lib/rental/invoice-display';
import { cn } from '@/lib/utils';
import { CheckCircle2, CreditCard, FileText, ListTodo } from 'lucide-react';
import { toast } from 'sonner';
import type { Invoice, PaymentMethod } from '@/types/database';
import type { Locale } from '@/lib/i18n/routing';

function getDaysUntilDue(dueDate: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${dueDate}T00:00:00`);
  return Math.ceil((due.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
}

const ACTIVITY_LIMIT = 5;

export function RecentActivity({
  overdueInvoices,
  dueInvoices,
  partialInvoices,
  upcomingInvoices = [],
  locale,
  canEdit,
  showPaymentStatusPages = true,
}: {
  overdueInvoices: Invoice[];
  dueInvoices: Invoice[];
  partialInvoices: Invoice[];
  /** Issued invoices due soon: a reminder to follow up before the due date. */
  upcomingInvoices?: Invoice[];
  locale: string;
  canEdit: boolean;
  showPaymentStatusPages?: boolean;
}) {
  const t = useTranslations('dashboard');
  const ti = useTranslations('invoices');
  const tp = useTranslations('payments');
  const tc = useTranslations('common.status');
  const tCommon = useTranslations('common');
  const loc = locale as Locale;
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [issueOpen, setIssueOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'full' | 'partial'>('full');
  const { isSubmitting, runOnce } = useSingleSubmit();
  const [activeKey, setActiveKey] = useState<'overdue' | 'dueThisMonth' | 'upcomingPayments' | 'partialPayments' | null>(null);

  function getIssueErrorMessage(error: string) {
    if (error === 'unitNotLinkedToOdoo') return ti('unitNotLinkedToOdoo');
    if (error === 'odooSyncFailed') return ti('odooSyncFailed');
    if (error === 'odooInvoiceNeedsReview') return ti('odooInvoiceNeedsReview');
    if (error === 'invoiceNumberRequired') return ti('invoiceNumberRequired');
    if (error === 'duplicateNumber') return ti('duplicateNumber');
    if (error === 'invalidInvoiceStatus') return ti('invalidInvoiceStatus');
    return tCommon('error');
  }

  function getPaymentErrorMessage(error: string) {
    if (error === 'exceedsBalance') return tp('exceedsBalance');
    if (error === 'cannotPayFullyPaid') return tp('cannotPayFullyPaid');
    return tCommon('error');
  }

  async function handleIssue(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedInvoice) return;
    await runOnce(async () => {
    const result = await issueDueInvoice(locale, selectedInvoice.id);

    if (result.success) {
      toast.success(ti('invoiceIssued'));
      setIssueOpen(false);
      setSelectedInvoice(null);
    } else {
      const error = 'error' in result ? String(result.error) : '';
      toast.error(getIssueErrorMessage(error));
    }
    });
  }

  async function handlePayment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedInvoice) return;
    await runOnce(async () => {
    const fd = new FormData(e.currentTarget);
    const remaining = Number(selectedInvoice.amount) - Number(selectedInvoice.paid_amount);
    const amount = paymentMode === 'full' ? remaining : Number(fd.get('amount'));

    const result = await recordPayment(locale, {
      invoice_id: selectedInvoice.id,
      amount,
      payment_date: fd.get('payment_date') as string,
      payment_method: fd.get('payment_method') as PaymentMethod,
      reference_number: (fd.get('reference_number') as string) || undefined,
    });

    if (result.success) {
      toast.success(tCommon('success'));
      setPayOpen(false);
      setSelectedInvoice(null);
    } else {
      toast.error(getPaymentErrorMessage('error' in result ? String(result.error) : ''));
    }
    });
  }

  const sections = [
    { key: 'overdue' as const, invoices: overdueInvoices, action: 'pay' as const, href: '/invoices' as const },
    { key: 'dueThisMonth' as const, invoices: dueInvoices, action: 'issue' as const, href: '/due-this-month' as const },
    { key: 'upcomingPayments' as const, invoices: upcomingInvoices, action: 'pay' as const, href: '/invoices' as const },
    ...(showPaymentStatusPages
      ? [{ key: 'partialPayments' as const, invoices: partialInvoices, action: 'pay' as const, href: '/partial-payments' as const }]
      : []),
  ];

  const activeSection = sections.find((section) => section.key === activeKey)
    ?? sections.find((section) => section.invoices.length > 0)
    ?? sections[0];

  return (
    <>
      <Section
        title={t('actionableActivity')}
        description={t('actionableActivityDescription')}
        icon={<ListTodo />}
        flush
        actions={(
          <Link href={activeSection.href} className={buttonStyles({ variant: 'outline', size: 'sm' })}>
            {t('viewAll')}
          </Link>
        )}
      >
        <div className="border-b border-border/70 px-3 pt-2 sm:px-4">
          <div role="tablist" aria-label={t('actionableActivity')} className="-mb-px flex gap-1 overflow-x-auto">
            {sections.map((section) => {
              const selected = section.key === activeSection.key;
              return (
                <button
                  key={section.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveKey(section.key)}
                  className={cn(
                    'relative inline-flex h-11 shrink-0 items-center gap-2 rounded-t-lg px-3 text-sm font-medium transition-colors',
                    selected ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t(section.key)}
                  <span
                    className={cn(
                      'num inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold transition-colors',
                      selected
                        ? section.key === 'overdue' && section.invoices.length > 0
                          ? 'bg-red-600 text-white'
                          : 'bg-brand-navy text-white'
                        : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {formatNumber(section.invoices.length, loc)}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand-teal transition-[opacity,transform] duration-300 ease-out-soft',
                      selected ? 'scale-x-100 opacity-100' : 'scale-x-50 opacity-0',
                    )}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div role="tabpanel" key={activeSection.key}>
          {activeSection.invoices.length === 0 ? (
            <EmptyState
              bare
              className="py-10"
              icon={<CheckCircle2 />}
              title={t('activityAllClear')}
              description={t('activityAllClearDescription')}
            />
          ) : (
            <ul className="stagger divide-y divide-border/70">
              {activeSection.invoices.slice(0, ACTIVITY_LIMIT).map((inv) => {
                const daysOverdue = getInvoiceDaysOverdue(inv.due_date);
                const daysUntilDue = getDaysUntilDue(inv.due_date);
                const isOldDue = isOldOutstandingDue(inv.due_date, inv.status);
                const displayStatus = getInvoiceDisplayStatus(inv);
                const tenantName = inv.tenant?.full_name ?? inv.contract?.tenant?.full_name;

                return (
                  <li
                    key={inv.id}
                    className={cn(
                      'flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4 sm:px-5',
                      getInvoiceRowHighlight(inv.due_date, inv.status),
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span className="num inline-flex h-10 min-w-10 shrink-0 items-center justify-center rounded-xl bg-muted px-2 text-xs font-bold text-foreground" dir="auto">
                        {inv.unit?.unit_number ?? '—'}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground" dir="auto">
                          {tenantName ?? inv.invoice_number}
                        </p>
                        <p className="num mt-0.5 truncate text-xs text-muted-foreground">
                          {formatDate(inv.due_date, loc)}
                          {tenantName ? ` · ${inv.invoice_number}` : ''}
                        </p>
                        {isOldDue && (
                          <p className="mt-1 text-xs font-medium text-amber-800">{ti('oldOutstanding')}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge status={displayStatus} label={tc(displayStatus)} />
                        {daysOverdue > 0 && (
                          <span className={cn('num rounded-full px-2 py-0.5 text-[11px] font-medium', getOverdueBadgeClass(daysOverdue))}>
                            {ti('daysOverdueLabel', { days: formatNumber(daysOverdue, loc) })}
                          </span>
                        )}
                        {(inv.status === 'due' ? daysUntilDue <= 3 : activeSection.key === 'upcomingPayments')
                          && daysUntilDue >= 0 && (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-800">
                            {daysUntilDue === 0 ? ti('dueToday') : ti('dueSoonLabel', { days: formatNumber(daysUntilDue, loc) })}
                          </span>
                        )}
                      </div>
                      <p className="num shrink-0 text-sm font-bold text-foreground sm:w-32 sm:text-end">
                        {formatCurrency(Number(inv.amount) - Number(inv.paid_amount), loc)}
                      </p>
                    </div>

                    {canEdit && activeSection.action === 'issue' && inv.status === 'due' && (
                      <Button
                        className="w-full sm:w-auto"
                        size="sm"
                        variant="issue"
                        onClick={() => { setSelectedInvoice(inv); setIssueOpen(true); }}
                      >
                        <FileText />
                        {ti('issueInvoice')}
                      </Button>
                    )}
                    {canEdit && activeSection.action === 'pay' && (
                      <Button
                        className="w-full sm:w-auto"
                        size="sm"
                        variant="payment"
                        onClick={() => { setSelectedInvoice(inv); setPaymentMode('full'); setPayOpen(true); }}
                      >
                        <CreditCard />
                        {ti('recordPayment')}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {activeSection.invoices.length > ACTIVITY_LIMIT && (
            <Link
              href={activeSection.href}
              className="num flex items-center justify-center gap-1.5 border-t border-border/70 px-4 py-3 text-sm font-medium text-primary transition-colors hover:bg-muted/40"
            >
              {t('activityShowMore', { count: formatNumber(activeSection.invoices.length - ACTIVITY_LIMIT, loc) })}
            </Link>
          )}
        </div>
      </Section>

      <Modal open={issueOpen} onClose={() => !isSubmitting && setIssueOpen(false)} title={ti('issueInvoice')}>
        <form onSubmit={handleIssue} className="space-y-4">
          {selectedInvoice && (
            <p className="text-sm text-muted-foreground">
              {ti('issueGeneratedInvoiceNumber', { number: selectedInvoice.invoice_number })}
            </p>
          )}
          <div className="form-actions">
            <Button variant="outline" type="button" disabled={isSubmitting} onClick={() => setIssueOpen(false)}>{tCommon('cancel')}</Button>
            <Button variant="issue" type="submit" disabled={isSubmitting}>{isSubmitting ? tCommon('loading') : ti('issueInvoice')}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={payOpen} onClose={() => !isSubmitting && setPayOpen(false)} title={tp('create')}>
        {selectedInvoice && (
          <form onSubmit={handlePayment} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {tp('remainingBalance')}: {formatCurrency(Number(selectedInvoice.amount) - Number(selectedInvoice.paid_amount), loc)}
            </p>
            <div>
              <label className="text-sm font-medium">{tp('paymentType')}</label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <Button type="button" variant={paymentMode === 'full' ? 'payment' : 'outline'} onClick={() => setPaymentMode('full')}>
                  {tp('fullPayment')}
                </Button>
                <Button type="button" variant={paymentMode === 'partial' ? 'payment' : 'outline'} onClick={() => setPaymentMode('partial')}>
                  {tp('partialPayment')}
                </Button>
              </div>
            </div>
            {paymentMode === 'partial' && (
              <Input name="amount" label={tp('amount')} type="number" step="0.01" required />
            )}
            <Input name="payment_date" label={tp('paymentDate')} type="date" required defaultValue={new Date().toISOString().split('T')[0]} />
            <div>
              <label className="text-sm font-medium">{tp('paymentMethod')}</label>
              <select name="payment_method" className="field-control">
                {(['cash', 'bank_transfer', 'check', 'other'] as const).map((m) => (
                  <option key={m} value={m}>{tCommon(`paymentMethod.${m}`)}</option>
                ))}
              </select>
            </div>
            <Input name="reference_number" label={tp('referenceNumber')} />
            <div className="form-actions">
              <Button variant="outline" type="button" disabled={isSubmitting} onClick={() => setPayOpen(false)}>{tCommon('cancel')}</Button>
              <Button variant="payment" type="submit" disabled={isSubmitting}>{isSubmitting ? tCommon('loading') : tp('create')}</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
