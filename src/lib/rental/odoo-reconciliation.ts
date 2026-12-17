/**
 * Reconciliation between local contracts/invoices and Odoo.
 * Read-only: it lists what needs a look and changes nothing.
 */

export const RECONCILIATION_AMOUNT_TOLERANCE = 0.01;

type ReconInvoice = {
  id: string;
  invoice_number: string;
  contract_id: string | null;
  period_start: string;
  due_date: string;
  status: string;
  amount: number | string;
  amount_total?: number | string | null;
  paid_amount: number | string;
  odoo_invoice_id: number | null;
  odoo_invoice_name: string | null;
  odoo_amount_total: number | string | null;
  odoo_amount_paid: number | string | null;
  odoo_sync_status: string;
};

type ReconContract = {
  id: string;
  contract_number: string;
  status: string;
  start_date: string | null;
  odoo_tracking_start_date: string | null;
  invoices?: ReconInvoice[] | null;
};

export type ReconciliationIssueKind =
  | 'contract_without_invoices'
  | 'missing_in_odoo'
  | 'amount_mismatch'
  | 'paid_mismatch';

export type ReconciliationIssue = {
  kind: ReconciliationIssueKind;
  contractId: string;
  contractNumber: string;
  invoiceId?: string;
  invoiceNumber?: string;
  odooInvoiceName?: string | null;
  dueDate?: string;
  localAmount?: number;
  odooAmount?: number;
  difference?: number;
};

export type ReconciliationSummary = Record<ReconciliationIssueKind, number>;

const ISSUED_STATUSES = new Set(['invoice_issued', 'partially_paid', 'fully_paid', 'overdue']);

function num(value: number | string | null | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function differs(a: number, b: number) {
  return Math.abs(a - b) > RECONCILIATION_AMOUNT_TOLERANCE;
}

/** Local total that Odoo should hold for this invoice (tax-inclusive when known). */
function localInvoiceTotal(invoice: ReconInvoice) {
  return invoice.amount_total != null ? num(invoice.amount_total) : num(invoice.amount);
}

export function buildOdooReconciliation(
  contracts: ReconContract[],
  options: { trackingStartDate?: string | null } = {},
): { issues: ReconciliationIssue[]; summary: ReconciliationSummary } {
  const issues: ReconciliationIssue[] = [];
  /**
   * One Odoo invoice can hold several local instalments (several rental lines),
   * so linked invoices are compared per Odoo document, not one by one.
   */
  const linkedByOdooId = new Map<number, Array<{ contract: ReconContract; invoice: ReconInvoice }>>();

  for (const contract of contracts) {
    if (contract.status !== 'active') continue;
    const invoices = contract.invoices ?? [];

    if (invoices.length === 0) {
      issues.push({
        kind: 'contract_without_invoices',
        contractId: contract.id,
        contractNumber: contract.contract_number,
      });
      continue;
    }

    const cutover = contract.odoo_tracking_start_date ?? options.trackingStartDate ?? null;

    for (const invoice of invoices) {
      if (invoice.odoo_invoice_id != null) {
        const group = linkedByOdooId.get(invoice.odoo_invoice_id) ?? [];
        group.push({ contract, invoice });
        linkedByOdooId.set(invoice.odoo_invoice_id, group);
        continue;
      }

      const tracked = !cutover || invoice.period_start >= cutover;
      if (
        tracked
        && ISSUED_STATUSES.has(invoice.status)
        && invoice.odoo_sync_status !== 'local_only'
      ) {
        issues.push({
          kind: 'missing_in_odoo',
          contractId: contract.id,
          contractNumber: contract.contract_number,
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoice_number,
          dueDate: invoice.due_date,
          localAmount: localInvoiceTotal(invoice),
        });
      }
    }
  }

  for (const group of linkedByOdooId.values()) {
    const first = group[0]!;
    const base = {
      contractId: first.contract.id,
      contractNumber: first.contract.contract_number,
      invoiceId: first.invoice.id,
      invoiceNumber: group.map((entry) => entry.invoice.invoice_number).join(', '),
      odooInvoiceName: first.invoice.odoo_invoice_name,
      dueDate: first.invoice.due_date,
    };

    if (first.invoice.odoo_amount_total != null) {
      const localAmount = group.reduce((sum, entry) => sum + localInvoiceTotal(entry.invoice), 0);
      const odooAmount = num(first.invoice.odoo_amount_total);
      if (differs(localAmount, odooAmount)) {
        issues.push({
          ...base,
          kind: 'amount_mismatch',
          localAmount,
          odooAmount,
          difference: Math.round((localAmount - odooAmount) * 100) / 100,
        });
        continue;
      }
    }

    if (first.invoice.odoo_amount_paid != null) {
      const localPaid = group.reduce((sum, entry) => sum + num(entry.invoice.paid_amount), 0);
      const odooPaid = num(first.invoice.odoo_amount_paid);
      if (differs(localPaid, odooPaid)) {
        issues.push({
          ...base,
          kind: 'paid_mismatch',
          localAmount: localPaid,
          odooAmount: odooPaid,
          difference: Math.round((localPaid - odooPaid) * 100) / 100,
        });
      }
    }
  }

  const summary: ReconciliationSummary = {
    contract_without_invoices: 0,
    missing_in_odoo: 0,
    amount_mismatch: 0,
    paid_mismatch: 0,
  };
  for (const issue of issues) summary[issue.kind] += 1;

  return { issues, summary };
}
