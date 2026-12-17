'use server';

import { requireAuth, requirePermission } from '@/lib/auth/session';
import { getCorrelationId } from '@/lib/observability/correlation-id';
import { invoiceService } from '@/lib/services/invoice-service';
import { paymentService } from '@/lib/services/payment-service';
import { rentalService } from '@/lib/services/rental-service';
import { revalidatePath } from 'next/cache';
import type { InvoiceStatus, PaymentMethod } from '@/types/database';

async function getCtx() {
  return { correlation_id: await getCorrelationId() };
}

function sanitizeOdooInvoiceErrors<T extends { odoo_sync_error: string | null }>(invoices: T[]): T[] {
  return invoices.map((invoice) => ({
    ...invoice,
    odoo_sync_error: invoice.odoo_sync_error === 'odooInvoiceNotFound'
      ? 'odooInvoiceNotFound'
      : invoice.odoo_sync_error
        ? 'odooSyncFailed'
        : null,
  }));
}

export async function getInvoices(locale: string, filters?: { status?: InvoiceStatus | InvoiceStatus[]; locationId?: string }) {
  const auth = await requirePermission(locale, 'invoices.view', await getCtx());
  const invoices = await invoiceService.list(
    auth,
    { ...await getCtx(), user_id: auth.userId, role: auth.role },
    filters,
  );
  return sanitizeOdooInvoiceErrors(invoices);
}

export async function getDashboardStats(locale: string, filters?: { locationId?: string }) {
  // Auth required; invoiceService.getDashboardCounts enforces invoices.view before querying.
  const auth = await requireAuth(locale, await getCtx());
  return invoiceService.getDashboardCounts(
    auth,
    { ...await getCtx(), user_id: auth.userId, role: auth.role },
    filters,
  );
}

export async function getOverdueInvoices(locale: string, filters?: { locationId?: string }) {
  const auth = await requirePermission(locale, 'invoices.view', await getCtx());
  const invoices = await invoiceService.listOverdue(
    auth,
    { ...await getCtx(), user_id: auth.userId, role: auth.role },
    filters,
  );
  return sanitizeOdooInvoiceErrors(invoices);
}

export async function issueInvoice(locale: string, data: {
  invoice_number: string;
  unit_id: string;
  period_start: string;
  period_end: string;
  due_date: string;
  notes?: string;
}) {
  const auth = await requirePermission(locale, 'invoices.update', await getCtx());
  const result = await invoiceService.issueInvoice(auth, data, { ...await getCtx(), user_id: auth.userId, role: auth.role });
  if (result.success) {
    revalidatePath(`/${locale}/invoices`);
    revalidatePath(`/${locale}/dashboard`);
  }
  return result;
}

export async function getDueThisMonth(locale: string, filters?: { locationId?: string }) {
  const auth = await requirePermission(locale, 'invoices.view', await getCtx());
  const invoices = await rentalService.getDueThisMonth(
    auth,
    { ...await getCtx(), user_id: auth.userId, role: auth.role },
    filters,
  );
  return sanitizeOdooInvoiceErrors(invoices);
}

export async function getUpcomingPayments(locale: string, filters?: { locationId?: string }) {
  const auth = await requirePermission(locale, 'invoices.view', await getCtx());
  const invoices = await rentalService.getUpcomingPayments(
    auth,
    { ...await getCtx(), user_id: auth.userId, role: auth.role },
    filters,
  );
  return sanitizeOdooInvoiceErrors(invoices);
}

export async function syncDueInvoices(locale: string) {
  const auth = await requirePermission(locale, 'invoices.create', await getCtx());
  const result = await rentalService.generateDueInvoices(auth, { ...await getCtx(), user_id: auth.userId, role: auth.role });
  if (result.success) {
    revalidatePath(`/${locale}/due-this-month`);
    revalidatePath(`/${locale}/dashboard`);
    revalidatePath(`/${locale}/invoices`);
    revalidatePath(`/${locale}/reports/debt-aging`);
  }
  return result;
}

export async function issueDueInvoice(locale: string, invoiceId: string) {
  const auth = await requirePermission(locale, 'invoices.update', await getCtx());
  const result = await invoiceService.issueDueInvoice(
    auth,
    invoiceId,
    { ...await getCtx(), user_id: auth.userId, role: auth.role },
  );
  if (result.success) {
    revalidatePath(`/${locale}/due-this-month`);
    revalidatePath(`/${locale}/invoices`);
    revalidatePath(`/${locale}/dashboard`);
  }
  return result;
}

export async function recordPayment(locale: string, data: {
  invoice_id: string;
  amount: number;
  payment_date: string;
  payment_method: PaymentMethod;
  reference_number?: string;
  notes?: string;
}) {
  const auth = await requirePermission(locale, 'payments.record', await getCtx());
  const result = await paymentService.recordPayment(auth, data, { ...await getCtx(), user_id: auth.userId, role: auth.role });
  if (result.success) {
    revalidatePath(`/${locale}/payments`);
    revalidatePath(`/${locale}/invoices`);
    revalidatePath(`/${locale}/partial-payments`);
    revalidatePath(`/${locale}/fully-paid`);
    revalidatePath(`/${locale}/dashboard`);
  }
  return result;
}

export async function getPayments(locale: string, filters?: { invoiceId?: string }) {
  const auth = await requirePermission(locale, 'payments.view', await getCtx());
  return paymentService.list(auth, { ...await getCtx(), user_id: auth.userId, role: auth.role }, filters);
}

export async function getPaymentsPage(
  locale: string,
  filters?: { invoiceId?: string; page?: number; pageSize?: number },
) {
  const auth = await requirePermission(locale, 'payments.view', await getCtx());
  return paymentService.listPage(
    auth,
    { ...await getCtx(), user_id: auth.userId, role: auth.role },
    filters,
  );
}

export async function getInvoicesPage(
  locale: string,
  filters?: {
    status?: InvoiceStatus | InvoiceStatus[];
    locationId?: string;
    page?: number;
    pageSize?: number;
  },
) {
  const auth = await requirePermission(locale, 'invoices.view', await getCtx());
  const page = await invoiceService.listPage(
    auth,
    { ...await getCtx(), user_id: auth.userId, role: auth.role },
    filters,
  );
  return {
    ...page,
    items: sanitizeOdooInvoiceErrors(page.items),
  };
}
