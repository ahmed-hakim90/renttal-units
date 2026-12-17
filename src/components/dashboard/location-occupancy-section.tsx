'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { MapPin } from 'lucide-react';
import { Link } from '@/lib/i18n/navigation';
import { Section } from '@/components/ui/section';
import { EmptyState } from '@/components/ui/empty-state';
import { formatNumber } from '@/lib/i18n/format';
import type { Locale } from '@/lib/i18n/routing';
import type { LocationOccupancySummary } from '@/types/database';

function getLocationName(location: Pick<LocationOccupancySummary, 'name_en' | 'name_ar'>, locale: string) {
  return locale === 'ar'
    ? location.name_ar || location.name_en
    : location.name_en || location.name_ar;
}

export function LocationOccupancySection({
  locations,
  locale,
}: {
  locations: LocationOccupancySummary[];
  locale: string;
}) {
  const t = useTranslations('dashboard');
  const loc = locale as Locale;

  const hasUnits = locations.some((location) => location.totalUnits > 0);
  const totals = useMemo(() => locations.reduce((sum, location) => ({
    totalUnits: sum.totalUnits + location.totalUnits,
    occupiedUnits: sum.occupiedUnits + location.occupiedUnits,
    vacantUnits: sum.vacantUnits + location.vacantUnits,
    maintenanceUnits: sum.maintenanceUnits + location.maintenanceUnits,
  }), {
    totalUnits: 0,
    occupiedUnits: 0,
    vacantUnits: 0,
    maintenanceUnits: 0,
  }), [locations]);

  const portfolioRate = totals.totalUnits > 0
    ? Math.round((totals.occupiedUnits / totals.totalUnits) * 100)
    : 0;

  return (
    <Section
      className="mt-4"
      title={t('locationOccupancyTitle')}
      description={t('locationOccupancySummary', {
        occupied: formatNumber(totals.occupiedUnits, loc),
        total: formatNumber(totals.totalUnits, loc),
      })}
      icon={<MapPin />}
      actions={hasUnits ? (
        <span className="num rounded-lg bg-accent px-2.5 py-1 text-sm font-bold text-accent-foreground">
          {formatNumber(portfolioRate, loc)}%
        </span>
      ) : undefined}
    >
      {locations.length === 0 || !hasUnits ? (
        <EmptyState
          bare
          className="py-8"
          icon={<MapPin />}
          title={t('locationOccupancyEmptyTitle')}
          description={t('locationOccupancyEmptyDescription')}
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-sm bg-brand-teal" />
              {t('occupiedUnits')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-sm bg-brand-gold" />
              {t('maintenanceUnits')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-sm bg-muted ring-1 ring-inset ring-border" />
              {t('vacantUnits')}
            </span>
          </div>
          <ul className="grid gap-2 lg:grid-cols-2">
            {locations.map((location) => {
              const occupancyRate = location.totalUnits > 0
                ? Math.round((location.occupiedUnits / location.totalUnits) * 100)
                : 0;
              const pct = (value: number) => (
                location.totalUnits > 0 ? (value / location.totalUnits) * 100 : 0
              );

              return (
                <li key={location.locationId}>
                  <Link
                    href={`/locations/${location.locationId}`}
                    className="group block rounded-xl border border-border/70 p-3.5 transition-[border-color,background-color] duration-200 hover:border-primary/20 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {getLocationName(location, locale)}
                      </p>
                      <span className="num shrink-0 text-sm font-bold text-foreground">
                        {formatNumber(occupancyRate, loc)}%
                      </span>
                    </div>
                    <div className="meter mt-2.5">
                      {location.occupiedUnits > 0 && (
                        <span className="bg-brand-teal" style={{ width: `${pct(location.occupiedUnits)}%` }} />
                      )}
                      {location.maintenanceUnits > 0 && (
                        <span className="bg-brand-gold" style={{ width: `${pct(location.maintenanceUnits)}%` }} />
                      )}
                    </div>
                    <p className="num mt-2 text-xs text-muted-foreground">
                      {formatNumber(location.occupiedUnits, loc)} {t('occupiedUnits')}
                      {' · '}
                      {formatNumber(location.vacantUnits, loc)} {t('vacantUnits')}
                      {location.maintenanceUnits > 0 && (
                        <>
                          {' · '}
                          {formatNumber(location.maintenanceUnits, loc)} {t('maintenanceUnits')}
                        </>
                      )}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Section>
  );
}
