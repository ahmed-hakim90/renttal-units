'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { BarChart3 } from 'lucide-react';
import { Metric, Section } from '@/components/ui/section';
import { formatCurrency, formatNumber } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';
import type { BillingTrend } from '@/lib/rental/billing-trend';
import type { Locale } from '@/lib/i18n/routing';

/** Validated pair (light surface): billed blue, collected brand teal. */
const BILLED_COLOR = '#1d4ed8';
const COLLECTED_COLOR = '#159a7d';
const PLOT_HEIGHT = 168;

function monthLabel(month: string, locale: Locale, style: 'short' | 'long' = 'short') {
  const [year, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-US', {
    month: style,
    ...(style === 'long' ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, m - 1, 1)));
}

function niceMax(value: number) {
  if (value <= 0) return 1;
  const exponent = 10 ** Math.floor(Math.log10(value));
  const fraction = value / exponent;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * exponent;
}

export function BillingTrendChart({ trend, locale }: { trend: BillingTrend; locale: string }) {
  const t = useTranslations('dashboard');
  const loc = locale as Locale;
  const [active, setActive] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const max = useMemo(
    () => niceMax(Math.max(...trend.months.flatMap((row) => [row.billed, row.collected]), 0)),
    [trend.months],
  );
  const ticks = [0, max / 2, max];
  const hasData = trend.totalBilled > 0 || trend.totalCollected > 0;
  const activeRow = active != null ? trend.months[active] : null;
  const compact = (value: number) => new Intl.NumberFormat(loc === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);

  return (
    <Section
      title={t('billingTrendTitle')}
      description={t('billingTrendDescription')}
      icon={<BarChart3 />}
      actions={hasData ? (
        <button
          type="button"
          onClick={() => setShowTable((value) => !value)}
          className="text-xs font-medium text-primary underline-offset-4 hover:underline"
          aria-expanded={showTable}
        >
          {showTable ? t('billingTrendShowChart') : t('billingTrendShowTable')}
        </button>
      ) : undefined}
    >
      <div className="grid grid-cols-3 gap-4">
        <Metric label={t('billingTrendBilled')} value={formatCurrency(trend.totalBilled, loc)} />
        <Metric label={t('billingTrendCollected')} value={formatCurrency(trend.totalCollected, loc)} tone="success" />
        <Metric
          label={t('billingTrendRate')}
          value={trend.collectionRate == null ? '—' : `${formatNumber(Math.round(trend.collectionRate), loc)}%`}
        />
      </div>

      {!hasData ? (
        <p className="mt-5 rounded-xl bg-muted/60 px-4 py-6 text-center text-sm text-muted-foreground">
          {t('billingTrendEmpty')}
        </p>
      ) : showTable ? (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-start font-medium">{t('billingTrendMonth')}</th>
                <th className="px-3 py-2 text-end font-medium">{t('billingTrendBilled')}</th>
                <th className="px-3 py-2 text-end font-medium">{t('billingTrendCollected')}</th>
              </tr>
            </thead>
            <tbody>
              {trend.months.map((row) => (
                <tr key={row.month} className="border-t border-border/70">
                  <td className="px-3 py-2">{monthLabel(row.month, loc, 'long')}</td>
                  <td className="num px-3 py-2 text-end">{formatCurrency(row.billed, loc)}</td>
                  <td className="num px-3 py-2 text-end">{formatCurrency(row.collected, loc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-5">
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: BILLED_COLOR }} aria-hidden />
              {t('billingTrendBilled')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: COLLECTED_COLOR }} aria-hidden />
              {t('billingTrendCollected')}
            </span>
          </div>

          <div className="relative flex gap-2" dir="ltr">
            <div className="flex w-10 shrink-0 flex-col justify-between text-end text-[11px] text-muted-foreground" style={{ height: PLOT_HEIGHT }}>
              {[...ticks].reverse().map((tick) => (
                <span key={tick} className="num leading-none">{compact(tick)}</span>
              ))}
            </div>
            <div className="relative min-w-0 flex-1">
              <div className="pointer-events-none absolute inset-x-0 top-0" style={{ height: PLOT_HEIGHT }} aria-hidden>
                {ticks.map((tick) => (
                  <div
                    key={tick}
                    className="absolute inset-x-0 border-t border-border/70"
                    style={{ bottom: `${(tick / max) * 100}%` }}
                  />
                ))}
              </div>
              <div
                className="relative grid"
                style={{ gridTemplateColumns: `repeat(${trend.months.length}, minmax(0, 1fr))`, height: PLOT_HEIGHT }}
                onMouseLeave={() => setActive(null)}
              >
                {trend.months.map((row, index) => (
                  <button
                    key={row.month}
                    type="button"
                    className={cn(
                      'flex h-full items-end justify-center gap-[2px] rounded-md px-[2px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                      active === index && 'bg-muted/70',
                    )}
                    onMouseEnter={() => setActive(index)}
                    onFocus={() => setActive(index)}
                    onBlur={() => setActive(null)}
                    aria-label={`${monthLabel(row.month, loc, 'long')}: ${t('billingTrendBilled')} ${formatCurrency(row.billed, loc)} · ${t('billingTrendCollected')} ${formatCurrency(row.collected, loc)}`}
                  >
                    <span
                      className="block w-full max-w-3 rounded-t-[4px] transition-[height] duration-500 ease-out-soft"
                      style={{ height: `${(row.billed / max) * 100}%`, background: BILLED_COLOR, minHeight: row.billed > 0 ? 2 : 0 }}
                    />
                    <span
                      className="block w-full max-w-3 rounded-t-[4px] transition-[height] duration-500 ease-out-soft"
                      style={{ height: `${(row.collected / max) * 100}%`, background: COLLECTED_COLOR, minHeight: row.collected > 0 ? 2 : 0 }}
                    />
                  </button>
                ))}
              </div>
              <div
                className="mt-1.5 grid text-center text-[11px] text-muted-foreground"
                style={{ gridTemplateColumns: `repeat(${trend.months.length}, minmax(0, 1fr))` }}
                aria-hidden
              >
                {trend.months.map((row, index) => (
                  <span key={row.month} className={cn('truncate', index % 2 === 1 && 'max-sm:invisible')}>
                    {monthLabel(row.month, loc)}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-3 min-h-[2.75rem] rounded-xl bg-muted/50 px-3 py-2 text-xs" aria-live="polite">
            {activeRow ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-semibold text-foreground">{monthLabel(activeRow.month, loc, 'long')}</span>
                <span className="num text-muted-foreground">
                  {t('billingTrendBilled')}: <span className="font-semibold text-foreground">{formatCurrency(activeRow.billed, loc)}</span>
                </span>
                <span className="num text-muted-foreground">
                  {t('billingTrendCollected')}: <span className="font-semibold text-foreground">{formatCurrency(activeRow.collected, loc)}</span>
                </span>
              </div>
            ) : (
              <span className="text-muted-foreground">{t('billingTrendHint')}</span>
            )}
          </div>
        </div>
      )}
    </Section>
  );
}
