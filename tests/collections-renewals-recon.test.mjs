import assert from 'node:assert/strict';
import test from 'node:test';
import {
  countContractsInRenewalWindow,
  getContractRenewalInfo,
  shiftIsoDate,
} from '../src/lib/rental/contract-renewal.ts';
import { buildBillingTrend, trendMonthKeys } from '../src/lib/rental/billing-trend.ts';
import { buildOdooReconciliation } from '../src/lib/rental/odoo-reconciliation.ts';

const today = '2026-12-17';

test('renewal window covers active contracts ending within 90 days', () => {
  const contracts = [
    { status: 'active', end_date: '2027-03-17' },
    { status: 'active', end_date: '2027-03-18' },
    { status: 'active', end_date: '2026-12-17' },
    { status: 'active', end_date: '2026-12-16' },
    { status: 'draft', end_date: '2027-01-01' },
    { status: 'active', end_date: null },
  ];
  assert.equal(countContractsInRenewalWindow(contracts, today), 2);
});

test('non-renewal notice deadline is 60 days before the end date', () => {
  const open = getContractRenewalInfo({ status: 'active', end_date: '2027-03-01' }, today);
  assert.equal(open.noticeDeadline, '2026-12-31');
  assert.equal(open.daysToNotice, 14);
  assert.equal(open.daysToEnd, 74);
  assert.equal(open.stage, 'notice_open');

  const passed = getContractRenewalInfo({ status: 'active', end_date: '2027-01-20' }, today);
  assert.equal(passed.stage, 'notice_passed');

  const later = getContractRenewalInfo({ status: 'active', end_date: '2027-06-01' }, today);
  assert.equal(later.stage, 'outside_window');
  assert.equal(shiftIsoDate('2027-03-01', -60), '2026-12-31');
});

test('billing trend groups issued invoices by due month and payments by payment month', () => {
  assert.deepEqual(trendMonthKeys(today, 3), ['2026-10', '2026-11', '2026-12']);
  const trend = buildBillingTrend(
    [
      { due_date: '2026-11-01', amount: 1000, status: 'invoice_issued' },
      { due_date: '2026-11-05', amount: 500, status: 'fully_paid' },
      { due_date: '2026-12-01', amount: 700, status: 'due' },
      { due_date: '2025-01-01', amount: 900, status: 'overdue' },
    ],
    [
      { payment_date: '2026-11-10', amount: 500 },
      { payment_date: '2026-12-02', amount: '250' },
    ],
    today,
    3,
  );
  assert.deepEqual(trend.months, [
    { month: '2026-10', billed: 0, collected: 0 },
    { month: '2026-11', billed: 1500, collected: 500 },
    { month: '2026-12', billed: 0, collected: 250 },
  ]);
  assert.equal(trend.totalBilled, 1500);
  assert.equal(Math.round(trend.collectionRate), 50);
});

const invoice = (overrides) => ({
  id: 'i1',
  invoice_number: 'INV-1',
  contract_id: 'c1',
  period_start: '2026-11-01',
  due_date: '2026-11-01',
  status: 'invoice_issued',
  amount: 1150,
  amount_total: 1150,
  paid_amount: 0,
  odoo_invoice_id: null,
  odoo_invoice_name: null,
  odoo_amount_total: null,
  odoo_amount_paid: null,
  odoo_sync_status: 'not_synced',
  ...overrides,
});

test('reconciliation lists contracts without invoices and issued invoices missing in Odoo', () => {
  const { summary, issues } = buildOdooReconciliation([
    { id: 'c0', contract_number: 'C-0', status: 'active', start_date: '2026-01-01', odoo_tracking_start_date: null, invoices: [] },
    {
      id: 'c1',
      contract_number: 'C-1',
      status: 'active',
      start_date: '2026-01-01',
      odoo_tracking_start_date: '2026-10-01',
      invoices: [
        invoice({}),
        invoice({ id: 'i2', period_start: '2026-09-01' }),
        invoice({ id: 'i3', status: 'due' }),
        invoice({ id: 'i4', odoo_sync_status: 'local_only' }),
      ],
    },
    { id: 'c2', contract_number: 'C-2', status: 'cancelled', start_date: null, odoo_tracking_start_date: null, invoices: [] },
  ]);
  assert.equal(summary.contract_without_invoices, 1);
  assert.equal(summary.missing_in_odoo, 1);
  assert.equal(issues.find((issue) => issue.kind === 'missing_in_odoo').invoiceId, 'i1');
});

test('reconciliation compares amounts per Odoo document', () => {
  const { summary, issues } = buildOdooReconciliation([
    {
      id: 'c1',
      contract_number: 'C-1',
      status: 'active',
      start_date: null,
      odoo_tracking_start_date: null,
      invoices: [
        invoice({ id: 'a', odoo_invoice_id: 7, odoo_amount_total: 2000, odoo_amount_paid: 0, amount: 1000, amount_total: 1000 }),
        invoice({ id: 'b', odoo_invoice_id: 7, odoo_amount_total: 2000, odoo_amount_paid: 0, amount: 1000, amount_total: 1000 }),
        invoice({ id: 'c', odoo_invoice_id: 8, odoo_amount_total: 900, odoo_amount_paid: 0 }),
        invoice({ id: 'd', odoo_invoice_id: 9, odoo_amount_total: 1150, odoo_amount_paid: 1150, paid_amount: 0 }),
      ],
    },
  ]);
  assert.equal(summary.amount_mismatch, 1);
  assert.equal(summary.paid_mismatch, 1);
  assert.equal(issues.find((issue) => issue.kind === 'amount_mismatch').difference, 250);
});
