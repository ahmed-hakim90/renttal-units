export type LocalInvoiceMatchCandidate = {
  invoiceId: string;
  invoiceNumber: string;
  odooInvoiceId: number | null;
  contractId: string;
  contractNumber: string;
  contractStatus: 'draft' | 'active' | 'cancelled' | 'completed';
  contractStart: string | null;
  contractEnd: string | null;
  /** First period_start eligible for Odoo tracking; null keeps legacy behavior. */
  odooTrackingStartDate: string | null;
  tenantOdooPartnerId: number | null;
  tenantName: string | null;
  unitId: string;
  unitNumber: string;
  periodStart: string;
  periodEnd: string;
  amountTotal: number;
  status: string;
};

/** Historical periods before cutover are represented by opening balance, not Odoo links. */
export function isCandidateBeforeOdooTracking(candidate: LocalInvoiceMatchCandidate) {
  return Boolean(
    candidate.odooTrackingStartDate
    && candidate.periodStart < candidate.odooTrackingStartDate,
  );
}

export function filterCandidatesForOdooTracking(candidates: LocalInvoiceMatchCandidate[]) {
  return candidates.filter((candidate) => !isCandidateBeforeOdooTracking(candidate));
}

/**
 * True when the Odoo line period falls before every active cutover for that unit+tenant.
 * Used to exclude historical Odoo documents from operational import/save.
 */
export function isOdooInputBeforeContractTracking(
  input: Pick<OdooLocalInvoiceMatchInput, 'partnerOdooId' | 'unitId' | 'periodStart' | 'invoiceDate'>,
  candidates: LocalInvoiceMatchCandidate[],
): boolean {
  const periodStart = input.periodStart ?? input.invoiceDate ?? null;
  if (!input.unitId || !periodStart) return false;

  const cutovers = candidates
    .filter((candidate) => (
      candidate.contractStatus === 'active'
      && candidate.unitId === input.unitId
      && matchesTenant(candidate, input.partnerOdooId)
      && candidate.odooTrackingStartDate
    ))
    .map((candidate) => candidate.odooTrackingStartDate as string);

  if (cutovers.length === 0) return false;
  return cutovers.every((cutover) => periodStart < cutover);
}

export type OdooLocalInvoiceMatchInput = {
  odooInvoiceId: number;
  partnerOdooId: number | null;
  reference: string | null;
  unitId: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  invoiceDate?: string | null;
  amountTotal: number;
};

export type OdooLocalInvoiceMatch = {
  candidate: LocalInvoiceMatchCandidate | null;
  reason:
    | 'odooInvoiceId'
    | 'instalmentReference'
    | 'contractReference'
    | 'unitTenantPeriod'
    | 'contractNotMatched'
    | 'localInvoiceMissing'
    | 'multipleLocalInvoices'
    | 'amountMismatch';
};

const AMOUNT_TOLERANCE = 0.02;

/**
 * Prefix the app writes into an Odoo invoice's reference (`ref`) for one local
 * instalment: `Renttal:<invoice number>`. Accountants who create the invoice
 * directly in Odoo can type the same reference so the instalment is matched
 * without relying on line period dates.
 */
export const INSTALMENT_REFERENCE_PREFIX = 'Renttal:';

export function formatInstalmentReference(invoiceNumber: string) {
  return `${INSTALMENT_REFERENCE_PREFIX}${invoiceNumber.trim()}`;
}

/** Reads the local instalment number from an Odoo reference, or null when absent. */
export function parseInstalmentReference(reference: string | null | undefined): string | null {
  if (!reference) return null;
  const match = reference.match(/(?:^|[\s,;|(])renttal\s*:\s*([^\s,;|()]+)/i);
  const value = match?.[1]?.trim();
  return value ? value.toLocaleUpperCase() : null;
}

function normalizedInvoiceNumber(value: string) {
  return value.trim().toLocaleUpperCase();
}

/**
 * Earliest period start that Odoo import still needs to read.
 * Returns null (read everything) unless every active contract has a cutover,
 * because contracts without one keep the legacy "match all history" behavior.
 */
export function earliestOdooTrackingFloor(candidates: LocalInvoiceMatchCandidate[]): string | null {
  const activeContracts = new Map<string, string | null>();
  for (const candidate of candidates) {
    if (candidate.contractStatus !== 'active') continue;
    activeContracts.set(candidate.contractId, candidate.odooTrackingStartDate);
  }
  if (activeContracts.size === 0) return null;

  let floor: string | null = null;
  for (const trackingStart of activeContracts.values()) {
    if (!trackingStart) return null;
    if (floor == null || trackingStart < floor) floor = trackingStart;
  }
  return floor;
}

/**
 * The date Odoo import reads from. The global "follow up with Odoo from" date is a hard
 * floor: with it set, nothing earlier is read even when a contract has no cutover.
 * Without it, the earliest contract cutover is used (or everything, as before).
 */
export function odooImportFloor(contractFloor: string | null, globalTrackingStartDate: string | null) {
  if (!globalTrackingStartDate) return contractFloor;
  if (!contractFloor) return globalTrackingStartDate;
  return contractFloor > globalTrackingStartDate ? contractFloor : globalTrackingStartDate;
}

/** True when an Odoo line or document date falls before the global follow-up date. */
export function isBeforeGlobalOdooTracking(
  periodStart: string | null | undefined,
  globalTrackingStartDate: string | null | undefined,
) {
  return Boolean(periodStart && globalTrackingStartDate && periodStart < globalTrackingStartDate);
}

/** Subtracts whole days from an ISO date (YYYY-MM-DD) in UTC. */
export function shiftIsoDate(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Days of slack for invoices without line period dates, which fall back to the invoice date. */
export const INVOICE_DATE_FLOOR_MARGIN_DAYS = 45;

/**
 * Odoo `account.move.line` domain terms that skip invoice lines from before the
 * tracking floor. Lines with a period start date are compared on that date;
 * lines without one fall back to the invoice date with a safety margin.
 */
export function odooMoveLineFloorDomain(
  floor: string | null,
  startDateField: string | null,
): Array<string | [string, string, string | boolean]> {
  if (!floor) return [];
  const invoiceDateFloor = shiftIsoDate(floor, -INVOICE_DATE_FLOOR_MARGIN_DAYS);
  if (!startDateField) {
    return [['move_id.invoice_date', '>=', invoiceDateFloor]];
  }
  return [
    '|',
    [startDateField, '>=', floor],
    '&',
    [startDateField, '=', false],
    ['move_id.invoice_date', '>=', invoiceDateFloor],
  ];
}

function normalizedContractNumber(value: string | null) {
  return value?.trim().replace(/\s+/g, ' ').toLocaleUpperCase() ?? null;
}

function sameAmount(left: number, right: number) {
  return Math.abs(left - right) <= AMOUNT_TOLERANCE;
}

function matchesTenant(candidate: LocalInvoiceMatchCandidate, partnerOdooId: number | null) {
  return partnerOdooId != null
    && candidate.tenantOdooPartnerId != null
    && candidate.tenantOdooPartnerId === partnerOdooId;
}

export function matchOdooLineToLocalInvoice(
  input: OdooLocalInvoiceMatchInput,
  candidates: LocalInvoiceMatchCandidate[],
): OdooLocalInvoiceMatch {
  const trackable = filterCandidatesForOdooTracking(candidates);
  const linked = trackable.filter((candidate) => candidate.odooInvoiceId === input.odooInvoiceId);
  if (linked.length === 1) {
    return { candidate: linked[0], reason: 'odooInvoiceId' };
  }

  // An explicit instalment reference wins over period matching.
  const instalmentNumber = parseInstalmentReference(input.reference);
  if (instalmentNumber) {
    const referenced = trackable.filter((candidate) => (
      normalizedInvoiceNumber(candidate.invoiceNumber) === instalmentNumber
      && (!input.unitId || candidate.unitId === input.unitId)
    ));
    if (referenced.length === 1) {
      const candidate = referenced[0];
      if (candidate.odooInvoiceId != null && candidate.odooInvoiceId !== input.odooInvoiceId) {
        return { candidate: null, reason: 'multipleLocalInvoices' };
      }
      if (
        input.periodStart
        && input.periodEnd
        && (candidate.periodStart !== input.periodStart || candidate.periodEnd !== input.periodEnd)
      ) {
        // The reference and the line's own period disagree: leave it for a person.
        return { candidate: null, reason: 'localInvoiceMissing' };
      }
      if (!sameAmount(candidate.amountTotal, input.amountTotal)) {
        return { candidate: null, reason: 'amountMismatch' };
      }
      return { candidate, reason: 'instalmentReference' };
    }
  }
  if (!input.unitId || (!input.periodStart && !input.invoiceDate)) {
    return { candidate: null, reason: 'contractNotMatched' };
  }

  const activeForUnitAndTenant = trackable.filter((candidate) => (
    candidate.contractStatus === 'active'
    && candidate.unitId === input.unitId
    && matchesTenant(candidate, input.partnerOdooId)
  ));
  if (activeForUnitAndTenant.length === 0) {
    return { candidate: null, reason: 'contractNotMatched' };
  }

  const exactPeriod = input.periodStart && input.periodEnd
    ? activeForUnitAndTenant.filter((candidate) => (
        candidate.periodStart === input.periodStart
        && candidate.periodEnd === input.periodEnd
      ))
    : activeForUnitAndTenant.filter((candidate) => (
        candidate.periodStart === input.invoiceDate
      ));
  if (exactPeriod.length === 0) {
    return { candidate: null, reason: 'localInvoiceMissing' };
  }

  const reference = normalizedContractNumber(input.reference);
  const referenceMatches = reference
    ? exactPeriod.filter((candidate) => normalizedContractNumber(candidate.contractNumber) === reference)
    : [];
  const preferred = referenceMatches.length > 0 ? referenceMatches : exactPeriod;
  if (preferred.length > 1) {
    return { candidate: null, reason: 'multipleLocalInvoices' };
  }

  const candidate = preferred[0];
  if (!candidate) {
    return { candidate: null, reason: 'localInvoiceMissing' };
  }
  if (!sameAmount(candidate.amountTotal, input.amountTotal)) {
    return { candidate: null, reason: 'amountMismatch' };
  }

  return {
    candidate,
    reason: referenceMatches.length === 1 ? 'contractReference' : 'unitTenantPeriod',
  };
}

export function localContractOptionsForLine(
  input: Pick<OdooLocalInvoiceMatchInput, 'partnerOdooId' | 'unitId' | 'periodStart' | 'periodEnd'>,
  candidates: LocalInvoiceMatchCandidate[],
) {
  if (!input.unitId) return [];

  const contracts = new Map<string, {
    id: string;
    contractNumber: string;
    tenantName: string | null;
    unitId: string;
    unitNumber: string;
    startDate: string | null;
    endDate: string | null;
    invoices: Array<{
      id: string;
      invoiceNumber: string;
      periodStart: string;
      periodEnd: string;
      amountTotal: number;
      status: string;
    }>;
  }>();

  for (const candidate of filterCandidatesForOdooTracking(candidates)) {
    if (
      candidate.contractStatus !== 'active'
      || candidate.unitId !== input.unitId
      || !matchesTenant(candidate, input.partnerOdooId)
    ) {
      continue;
    }
    if (
      input.periodStart
      && input.periodEnd
      && candidate.contractStart
      && candidate.contractEnd
      && (input.periodStart < candidate.contractStart || input.periodEnd > candidate.contractEnd)
    ) {
      continue;
    }

    const option = contracts.get(candidate.contractId) ?? {
      id: candidate.contractId,
      contractNumber: candidate.contractNumber,
      tenantName: candidate.tenantName,
      unitId: candidate.unitId,
      unitNumber: candidate.unitNumber,
      startDate: candidate.contractStart,
      endDate: candidate.contractEnd,
      invoices: [],
    };
    option.invoices.push({
      id: candidate.invoiceId,
      invoiceNumber: candidate.invoiceNumber,
      periodStart: candidate.periodStart,
      periodEnd: candidate.periodEnd,
      amountTotal: candidate.amountTotal,
      status: candidate.status,
    });
    contracts.set(candidate.contractId, option);
  }

  return [...contracts.values()].sort((left, right) => (
    left.contractNumber.localeCompare(right.contractNumber)
  ));
}
