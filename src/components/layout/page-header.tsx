import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function PageHeader({
  title,
  subtitle,
  actions,
  meta,
  compact = false,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  /** Small badges or facts shown under the subtitle (status, dates, counts). */
  meta?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        'page-enter flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between',
        compact ? 'mb-4 sm:mb-5' : 'mb-5 sm:mb-7',
      )}
    >
      <div className="min-w-0">
        <h1
          className={cn(
            'min-w-0 font-bold tracking-tight text-foreground',
            compact ? 'text-xl leading-8 sm:text-2xl' : 'text-2xl leading-9 sm:text-[1.75rem]',
          )}
        >
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-[0.95rem]">
            {subtitle}
          </p>
        )}
        {meta && <div className="mt-2.5 flex flex-wrap items-center gap-2">{meta}</div>}
      </div>
      {actions && (
        <div className="flex w-full shrink-0 flex-col gap-2 [&>*]:w-full sm:w-auto sm:flex-row sm:items-center sm:gap-2.5 sm:[&>*]:w-auto">
          {actions}
        </div>
      )}
    </div>
  );
}
