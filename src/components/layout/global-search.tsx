'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { Building2, FileText, MapPin, ScrollText, Search } from 'lucide-react';
import { Link, useRouter } from '@/lib/i18n/navigation';
import { globalSearch, type GlobalSearchResult } from '@/lib/actions/search';
import { useCurrentLocale } from '@/lib/i18n/hooks';
import { cn } from '@/lib/utils';
import { InputControl } from '@/components/ui/input';
import { LoadingRegion, SearchResultSkeleton } from '@/components/ui/skeleton';

export function GlobalSearch() {
  const t = useTranslations('common');
  const locale = useCurrentLocale();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GlobalSearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const requestSequence = useRef(0);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  // Ctrl/Cmd + K, or "/" outside a text field, jumps to search from anywhere.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = Boolean(target?.closest('input, textarea, select, [contenteditable="true"]'));
      const isShortcut = (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey))
        || (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey);
      if (!isShortcut) return;
      event.preventDefault();
      const input = wrapperRef.current?.querySelector('input');
      input?.focus();
      input?.select();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      requestSequence.current += 1;
      return;
    }

    const requestId = ++requestSequence.current;
    const timeout = window.setTimeout(() => {
      startTransition(async () => {
        try {
          const nextResults = await globalSearch(locale, term);
          if (requestId !== requestSequence.current) return;
          setResults(nextResults);
          setActiveIndex(-1);
          setSearchFailed(false);
          setOpen(true);
        } catch {
          if (requestId !== requestSequence.current) return;
          setResults([]);
          setSearchFailed(true);
          setOpen(true);
        }
      });
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [locale, query]);

  return (
    <div ref={wrapperRef} className="relative order-last w-full md:order-none md:min-w-64 md:flex-1">
      <div className="relative w-full max-w-md">
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <InputControl
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setSearchFailed(false);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            const showing = open && query.trim().length >= 2 && !isPending && results.length > 0;
            if (event.key === 'Escape') {
              setOpen(false);
              event.currentTarget.blur();
              return;
            }
            if (!showing) return;
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setActiveIndex((index) => (index + 1) % results.length);
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setActiveIndex((index) => (index <= 0 ? results.length - 1 : index - 1));
            } else if (event.key === 'Enter' && activeIndex >= 0 && results[activeIndex]) {
              event.preventDefault();
              setOpen(false);
              router.push(results[activeIndex].href);
            }
          }}
          placeholder={t('globalSearchPlaceholder')}
          aria-label={t('globalSearchPlaceholder')}
          aria-expanded={open && query.trim().length >= 2}
          aria-controls="global-search-results"
          aria-activedescendant={activeIndex >= 0 ? `global-search-option-${activeIndex}` : undefined}
          aria-keyshortcuts="Control+K Meta+K /"
          role="combobox"
          className="h-10 w-full rounded-xl border border-border bg-background/70 px-9 text-sm transition-[background-color,border-color,box-shadow] duration-200 focus-visible:bg-card md:pe-14"
        />
        <kbd
          aria-hidden="true"
          className="kbd pointer-events-none absolute end-3 top-1/2 hidden -translate-y-1/2 md:inline-flex"
        >
          {t('searchShortcutHint')}
        </kbd>
      </div>

      {open && query.trim().length >= 2 && (
        <div
          id="global-search-results"
          role="listbox"
          className="absolute start-0 top-11 z-50 w-full max-w-md origin-top animate-scale-in overflow-hidden rounded-xl border border-border bg-card shadow-xl shadow-brand-navy/10"
        >
          {isPending ? (
            <LoadingRegion label={t('loading')}>
              <SearchResultSkeleton rows={4} />
            </LoadingRegion>
          ) : searchFailed ? (
            <p className="px-4 py-3 text-sm text-destructive">{t('searchFailed')}</p>
          ) : results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted-foreground">{t('noSearchResults')}</p>
          ) : (
            results.map((result, index) => {
              const Icon = result.type === 'location'
                ? MapPin
                : result.type === 'unit'
                  ? Building2
                  : result.type === 'contract'
                    ? ScrollText
                    : FileText;
              return (
                <Link
                  key={`${result.type}-${result.id}`}
                  id={`global-search-option-${index}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  href={result.href}
                  onClick={() => setOpen(false)}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={cn(
                    'flex animate-fade-in items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-accent',
                    index === activeIndex && 'bg-accent',
                  )}
                  style={{ animationDelay: `${Math.min(index, 6) * 30}ms` }}
                >
                  <span className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                    result.type === 'location'
                      ? 'bg-emerald-50 text-emerald-600'
                      : result.type === 'unit'
                        ? 'bg-blue-50 text-blue-600'
                        : result.type === 'contract'
                          ? 'bg-violet-50 text-violet-600'
                          : 'bg-amber-50 text-amber-600'
                  )}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{result.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{result.subtitle}</span>
                  </span>
                </Link>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
