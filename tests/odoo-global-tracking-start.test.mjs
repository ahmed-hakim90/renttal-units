import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { readFile } from 'node:fs/promises';

const sourceRoot = new URL('../src/', import.meta.url);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!specifier.startsWith('@/')) return nextResolve(specifier, context);
    const sourceUrl = new URL(`${specifier.slice(2)}.ts`, sourceRoot);
    return nextResolve(pathToFileURL(sourceUrl.pathname).href, context);
  },
});

const {
  effectiveOdooTrackingStartDate,
  isPeriodBeforeOdooTracking,
} = await import('../src/lib/rental/contract-opening-balance.ts');
const {
  earliestOdooTrackingFloor,
  isBeforeGlobalOdooTracking,
  matchOdooLineToLocalInvoice,
  odooImportFloor,
} = await import('../src/lib/odoo/import-matching.ts');

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

function candidate(overrides = {}) {
  return {
    invoiceId: 'local-1',
    invoiceNumber: 'DUE-000010',
    odooInvoiceId: null,
    contractId: 'contract-1',
    contractNumber: 'CTR-1',
    contractStatus: 'active',
    contractStart: '2025-01-01',
    contractEnd: '2026-12-31',
    odooTrackingStartDate: null,
    tenantOdooPartnerId: 77,
    tenantName: 'Tenant',
    unitId: 'unit-1',
    unitNumber: 'A-1',
    periodStart: '2025-03-01',
    periodEnd: '2025-03-31',
    amountTotal: 1150,
    status: 'due',
    ...overrides,
  };
}

test('effective tracking start is the later of the contract cutover and the global date', () => {
  assert.equal(effectiveOdooTrackingStartDate(null, null), null);
  assert.equal(effectiveOdooTrackingStartDate('2026-03-01', null), '2026-03-01');
  assert.equal(effectiveOdooTrackingStartDate(null, '2026-01-01'), '2026-01-01');
  assert.equal(effectiveOdooTrackingStartDate('2026-03-01', '2026-01-01'), '2026-03-01');
  assert.equal(effectiveOdooTrackingStartDate('2025-06-01', '2026-01-01'), '2026-01-01');
  assert.equal(isPeriodBeforeOdooTracking('2025-12-01', effectiveOdooTrackingStartDate(null, '2026-01-01')), true);
  assert.equal(isPeriodBeforeOdooTracking('2026-01-01', effectiveOdooTrackingStartDate(null, '2026-01-01')), false);
});

test('import floor never goes below the global date, even when a contract has no cutover', () => {
  assert.equal(odooImportFloor(null, null), null);
  assert.equal(odooImportFloor('2026-02-01', null), '2026-02-01');
  assert.equal(odooImportFloor(null, '2026-01-01'), '2026-01-01');
  assert.equal(odooImportFloor('2025-07-01', '2026-01-01'), '2026-01-01');
  assert.equal(odooImportFloor('2026-04-01', '2026-01-01'), '2026-04-01');

  // A contract without a paid-through date no longer forces a full-history read
  // once candidates carry the global date as their effective cutover.
  const candidates = [
    candidate({ contractId: 'c-1', odooTrackingStartDate: effectiveOdooTrackingStartDate('2026-05-01', '2026-01-01') }),
    candidate({ contractId: 'c-2', odooTrackingStartDate: effectiveOdooTrackingStartDate(null, '2026-01-01') }),
  ];
  assert.equal(earliestOdooTrackingFloor(candidates), '2026-01-01');
});

test('instalments before the global date are never matched', () => {
  const before = candidate({
    periodStart: '2025-12-01',
    periodEnd: '2025-12-31',
    odooTrackingStartDate: effectiveOdooTrackingStartDate(null, '2026-01-01'),
  });
  const result = matchOdooLineToLocalInvoice({
    odooInvoiceId: 501,
    partnerOdooId: 77,
    reference: 'Renttal:DUE-000010',
    unitId: 'unit-1',
    periodStart: '2025-12-01',
    periodEnd: '2025-12-31',
    invoiceDate: '2025-12-01',
    amountTotal: 1150,
  }, [before]);
  assert.equal(result.candidate, null);

  assert.equal(isBeforeGlobalOdooTracking('2025-12-31', '2026-01-01'), true);
  assert.equal(isBeforeGlobalOdooTracking('2026-01-01', '2026-01-01'), false);
  assert.equal(isBeforeGlobalOdooTracking('2025-12-31', null), false);
  assert.equal(isBeforeGlobalOdooTracking(null, '2026-01-01'), false);
});

test('global follow-up date is saved, validated and applied on every Odoo path', async () => {
  const [settings, action, importService, service, reporting, form, table, ar, en] = await Promise.all([
    read('src/lib/odoo/settings.ts'),
    read('src/lib/actions/odoo.ts'),
    read('src/lib/odoo/import-service.ts'),
    read('src/lib/odoo/service.ts'),
    read('src/lib/services/reporting-service.ts'),
    read('src/components/settings/settings-form.tsx'),
    read('src/components/invoices/invoices-table.tsx'),
    read('src/messages/ar/settings.json'),
    read('src/messages/en/settings.json'),
  ]);

  assert.match(settings, /trackingStartDate: string \| null/);
  assert.match(settings, /normalizeOdooTrackingStartDate\(value\.trackingStartDate\)/);
  assert.match(action, /normalizeOdooTrackingStartDate\(data\.trackingStartDate\)/);
  assert.match(action, /effectiveOdooTrackingStartDate\(invoice\.contract\?\.odoo_tracking_start_date, settings\.trackingStartDate\)/);
  assert.match(importService, /localInvoiceCandidatesFromInvoices\(localInvoices, settings\.trackingStartDate\)/);
  assert.match(importService, /odooImportFloor\(/);
  assert.match(importService, /isBeforeGlobalOdooTracking\(/);
  assert.match(importService, /throw new Error\('localInvoiceBeforeOdooTracking'\)/);
  assert.match(service, /effectiveOdooTrackingStartDate\(contract\.odoo_tracking_start_date, settings\.trackingStartDate\)/);
  assert.match(reporting, /odooSettings\.trackingStartDate/);
  assert.match(form, /name="trackingStartDate"/);
  assert.match(table, /effectiveOdooTrackingStartDate\(invoice\.contract\?\.odoo_tracking_start_date, odooTrackingStartDate\)/);
  for (const messages of [ar, en]) {
    const parsed = JSON.parse(messages);
    assert.ok(parsed.odooTrackingStartDate);
    assert.ok(parsed.odooTrackingStartDateHint);
  }
});
