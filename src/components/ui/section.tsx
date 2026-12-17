import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * A titled panel used for every block on a page: dashboard widgets, detail
 * sections and report summaries. One header style everywhere keeps pages calm
 * and easy to scan.
 */
export function Section({
  title,
  description,
  icon,
  actions,
  children,
  className,
  bodyClassName,
  flush = false,
  id,
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Let the body run edge to edge, for tables and divided lists. */
  flush?: boolean;
  id?: string;
}) {
  return (
    <section id={id} className={cn('surface-panel', className)}>
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-border/70 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          {icon && (
            <span
              aria-hidden="true"
              className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground/70 [&_svg]:size-4"
            >
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-[0.95rem] font-semibold leading-6 tracking-tight text-foreground">{title}</h2>
            {description && (
              <p className="mt-0.5 text-sm leading-5 text-muted-foreground">{description}</p>
            )}
          </div>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children !== undefined && (
        <div className={cn(flush ? '' : 'p-4 sm:p-5', bodyClassName)}>{children}</div>
      )}
    </section>
  );
}

/** A small label + value pair for summary strips inside a section. */
export function Metric({
  label,
  value,
  hint,
  tone = 'default',
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  tone?: 'default' | 'danger' | 'warning' | 'success' | 'muted';
  className?: string;
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
      <p
        className={cn(
          'num mt-1 truncate text-lg font-bold leading-tight tracking-tight sm:text-xl',
          tone === 'danger' && 'text-destructive',
          tone === 'warning' && 'text-warning',
          tone === 'success' && 'text-success',
          tone === 'muted' && 'text-muted-foreground',
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
