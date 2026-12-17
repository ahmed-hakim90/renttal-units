/**
 * Billed vs collected per calendar month.
 *
 * Billed: invoices that were issued (any status other than the scheduled
 * `due`), grouped by their due-date month.
 * Collected: recorded payments, grouped by payment-date month.
 * Opening balances entered on contracts are not payments, so they are not counted.
 */
export const BILLING_TREND_MONTHS = 12;

export type BillingTrendMonth = {
  month: string;
  billed: number;
  collected: number;
};

export type BillingTrend = {
  months: BillingTrendMonth[];
  totalBilled: number;
  totalCollected: number;
  /** Collected / billed over the whole window, 0–100+. Null when nothing was billed. */
  collectionRate: number | null;
};

function monthKey(value: string): string {
  return value.slice(0, 7);
}

export function trendMonthKeys(todayIso: string, months = BILLING_TREND_MONTHS): string[] {
  const [year, month] = todayIso.slice(0, 7).split('-').map(Number);
  const keys: string[] = [];
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(year, month - 1 - offset, 1));
    keys.push(date.toISOString().slice(0, 7));
  }
  return keys;
}

export function buildBillingTrend(
  invoices: Array<{ due_date: string; amount: number | string; status: string }>,
  payments: Array<{ payment_date: string; amount: number | string }>,
  todayIso: string,
  months = BILLING_TREND_MONTHS,
): BillingTrend {
  const keys = trendMonthKeys(todayIso, months);
  const byMonth = new Map<string, BillingTrendMonth>(
    keys.map((key) => [key, { month: key, billed: 0, collected: 0 }]),
  );

  for (const invoice of invoices) {
    if (invoice.status === 'due' || !invoice.due_date) continue;
    const row = byMonth.get(monthKey(invoice.due_date));
    if (row) row.billed += Number(invoice.amount) || 0;
  }

  for (const payment of payments) {
    if (!payment.payment_date) continue;
    const row = byMonth.get(monthKey(payment.payment_date));
    if (row) row.collected += Number(payment.amount) || 0;
  }

  const rows = keys.map((key) => {
    const row = byMonth.get(key)!;
    return {
      month: key,
      billed: Math.round(row.billed * 100) / 100,
      collected: Math.round(row.collected * 100) / 100,
    };
  });
  const totalBilled = rows.reduce((sum, row) => sum + row.billed, 0);
  const totalCollected = rows.reduce((sum, row) => sum + row.collected, 0);

  return {
    months: rows,
    totalBilled,
    totalCollected,
    collectionRate: totalBilled > 0 ? (totalCollected / totalBilled) * 100 : null,
  };
}
