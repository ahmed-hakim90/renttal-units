/**
 * Renewal window for active contracts.
 *
 * Contracts start showing in the renewal list this many days before they end.
 * The non-renewal notice deadline follows the common Saudi Ejar practice:
 * a lease renews unless notice is given at least 60 days before it ends.
 * Both are display-only: nothing is sent or changed automatically.
 */
export const CONTRACT_RENEWAL_WINDOW_DAYS = 90;
export const NON_RENEWAL_NOTICE_DAYS = 60;

const DAY_MS = 24 * 60 * 60 * 1000;

function toUtcDay(value: string): number {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return Date.UTC(year, (month ?? 1) - 1, day ?? 1);
}

export function isoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftIsoDate(value: string, days: number): string {
  const shifted = new Date(toUtcDay(value) + days * DAY_MS);
  return shifted.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((toUtcDay(toIso) - toUtcDay(fromIso)) / DAY_MS);
}

export type RenewalStage = 'notice_open' | 'notice_passed' | 'outside_window';

export type ContractRenewalInfo = {
  daysToEnd: number;
  noticeDeadline: string;
  daysToNotice: number;
  stage: RenewalStage;
  inWindow: boolean;
};

export function getContractRenewalInfo(
  contract: { status: string; end_date: string | null },
  todayIso: string = isoDate(new Date()),
  windowDays = CONTRACT_RENEWAL_WINDOW_DAYS,
  noticeDays = NON_RENEWAL_NOTICE_DAYS,
): ContractRenewalInfo | null {
  if (contract.status !== 'active' || !contract.end_date) return null;
  const daysToEnd = daysBetween(todayIso, contract.end_date);
  if (daysToEnd < 0) return null;
  const noticeDeadline = shiftIsoDate(contract.end_date, -noticeDays);
  const daysToNotice = daysBetween(todayIso, noticeDeadline);
  const inWindow = daysToEnd <= windowDays;
  let stage: RenewalStage = 'outside_window';
  if (inWindow) stage = daysToNotice >= 0 ? 'notice_open' : 'notice_passed';
  return { daysToEnd, noticeDeadline, daysToNotice, stage, inWindow };
}

export function isInRenewalWindow(
  contract: { status: string; end_date: string | null },
  todayIso?: string,
  windowDays = CONTRACT_RENEWAL_WINDOW_DAYS,
): boolean {
  return Boolean(getContractRenewalInfo(contract, todayIso, windowDays)?.inWindow);
}

export function countContractsInRenewalWindow(
  contracts: Array<{ status: string; end_date: string | null }>,
  todayIso?: string,
  windowDays = CONTRACT_RENEWAL_WINDOW_DAYS,
): number {
  return contracts.filter((contract) => isInRenewalWindow(contract, todayIso, windowDays)).length;
}
