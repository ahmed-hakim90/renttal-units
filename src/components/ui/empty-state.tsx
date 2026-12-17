import type { ReactNode } from 'react';
import { Inbox, SearchX } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * The one empty state for lists and panels. `variant="search"` is for a
 * search or filter that matched nothing, so it reads differently from a list
 * that has no records yet.
 */
export function EmptyState({
  title,
  description,
  icon,
  action,
  variant = 'empty',
  bare = false,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  variant?: 'empty' | 'search';
  /** Drop the panel frame when the state sits inside another panel. */
  bare?: boolean;
  className?: string;
}) {
  const Fallback = variant === 'search' ? SearchX : Inbox;

  return (
    <div
      role="status"
      className={cn(
        'flex flex-col items-center justify-center px-6 py-12 text-center animate-fade-in',
        !bare && 'surface-panel',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="relative inline-flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground [&_svg]:size-6"
      >
        <span className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-border" />
        {icon ?? <Fallback />}
      </span>
      <p className="mt-4 max-w-sm text-[0.95rem] font-semibold text-foreground">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">{description}</p>
      )}
      {action && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
