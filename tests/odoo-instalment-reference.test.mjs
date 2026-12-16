import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';

import {
  earliestOdooTrackingFloor,
  formatInstalmentReference,
  matchOdooLineToLocalInvoice,
  odooMoveLineFloorDomain,
  parseInstalmentReference,
} from '../src/lib/odoo/import-matching.ts';

function candidate(overrides = {}) {
  return {
    invoiceId: 'local-1',
    invoiceNumber: 'DUE-000010',
    odooInvoiceId: null,
    contractId: 'contract-1',
    contractNumber: 'CTR-1',
    contractStatus: 'active',
    contractStart: '2026-01-01',
    contractEnd: '2026-12-31',
    odooTrackingStartDate: null,
    tenantOdooPartnerId: 10,
    tenantName: 'Tenant',
    unitId: 'unit-1',
    unitNumber: 'A-1',
    periodStart: '2026-07-01',
    periodEnd: '2026-09-30',
    amountTotal: 5_000,
    status: 'invoice_issued',
    ...overrides,
  };
}

test('instalment reference round-trips and is read case-insensitively', () => {
  assert.equal(formatInstalmentReference(' DUE-000010 '), 'Renttal:DUE-000010');
  assert.equal(parseInstalmentReference('Renttal:DUE-000010'), 'DUE-000010');
  assert.equal(parseInstalmentReference('rent renttal: due-000010, July'), 'DUE-000010');
  assert.equal(parseInstalmentReference('CTR-1'), null);
  assert.equal(parseInstalmentReference(null), null);
});

test('Odoo invoice with an instalment reference matches without line period dates', () => {
  const result = matchOdooLineToLocalInvoice({
    odooInvoiceId: 900,
    partnerOdooId: 99,
    reference: 'Renttal:DUE-000010',
    unitId: 'unit-1',
    periodStart: null,
    periodEnd: null,
    invoiceDate: '2026-06-20',
    amountTotal: 5_000,
  }, [candidate(), candidate({ invoiceId: 'local-2', invoiceNumber: 'DUE-000011', periodStart: '2026-10-01', periodEnd: '2026-12-31' })]);

  assert.equal(result.reason, 'instalmentReference');
  assert.equal(result.candidate?.invoiceId, 'local-1');
});

test('instalment reference still guards unit, amount, period and existing links', () => {
  const base = {
    odooInvoiceId: 900,
    partnerOdooId: 10,
    reference: 'Renttal:DUE-000010',
    unitId: 'unit-1',
    periodStart: null,
    periodEnd: null,
    amountTotal: 5_000,
  };

  assert.equal(
    matchOdooLineToLocalInvoice({ ...base, amountTotal: 4_000 }, [candidate()]).reason,
    'amountMismatch',
  );
  assert.equal(
    matchOdooLineToLocalInvoice({ ...base, periodStart: '2026-01-01', periodEnd: '2026-03-31' }, [candidate()]).candidate,
    null,
  );
  assert.equal(
    matchOdooLineToLocalInvoice(base, [candidate({ odooInvoiceId: 777 })]).reason,
    'multipleLocalInvoices',
  );
  assert.notEqual(
    matchOdooLineToLocalInvoice({ ...base, unitId: 'unit-2' }, [candidate()]).reason,
    'instalmentReference',
  );
});

test('instalment reference never links a period before the Odoo tracking cutover', () => {
  const result = matchOdooLineToLocalInvoice({
    odooInvoiceId: 900,
    partnerOdooId: 10,
    reference: 'Renttal:DUE-000010',
    unitId: 'unit-1',
    periodStart: null,
    periodEnd: null,
    amountTotal: 5_000,
  }, [candidate({ odooTrackingStartDate: '2026-10-01' })]);

  assert.equal(result.candidate, null);
});

test('tracking floor is the earliest cutover only when every active contract has one', () => {
  assert.equal(earliestOdooTrackingFloor([]), null);
  assert.equal(earliestOdooTrackingFloor([
    candidate({ contractId: 'a', odooTrackingStartDate: '2026-05-01' }),
    candidate({ contractId: 'b', odooTrackingStartDate: '2026-03-01' }),
    candidate({ contractId: 'c', contractStatus: 'cancelled', odooTrackingStartDate: null }),
  ]), '2026-03-01');
  assert.equal(earliestOdooTrackingFloor([
    candidate({ contractId: 'a', odooTrackingStartDate: '2026-05-01' }),
    candidate({ contractId: 'b', odooTrackingStartDate: null }),
  ]), null);
});

test('floor domain filters on the line period and falls back to invoice date with a margin', () => {
  assert.deepEqual(odooMoveLineFloorDomain(null, 'deferred_start_date'), []);
  assert.deepEqual(odooMoveLineFloorDomain('2026-03-01', null), [
    ['move_id.invoice_date', '>=', '2026-01-15'],
  ]);
  assert.deepEqual(odooMoveLineFloorDomain('2026-03-01', 'deferred_start_date'), [
    '|',
    ['deferred_start_date', '>=', '2026-03-01'],
    '&',
    ['deferred_start_date', '=', false],
    ['move_id.invoice_date', '>=', '2026-01-15'],
  ]);
});

test('Odoo import applies the tracking floor and keeps the referenced instalment period', async () => {
  const source = await readFile(new URL('../src/lib/odoo/import-service.ts', import.meta.url), 'utf8');
  assert.match(source, /earliestOdooTrackingFloor\(localInvoiceCandidates\)/);
  assert.match(source, /loadMoves\(client, productIds, since, floorDomain\)/);
  assert.match(source, /periodStart: linePeriodStart/);
});
