'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { formatInstalmentReference } from '@/lib/odoo/import-matching';
import { cn } from '@/lib/utils';

/**
 * Copies the reference an accountant pastes into an Odoo invoice's "Reference"
 * field, so the Import Center can match that Odoo invoice to this instalment.
 */
export function CopyInstalmentReference({
  invoiceNumber,
  className,
}: {
  invoiceNumber: string;
  className?: string;
}) {
  const t = useTranslations('invoices');
  const [copied, setCopied] = useState(false);
  const reference = formatInstalmentReference(invoiceNumber);

  async function copy() {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      toast.success(t('odooReferenceCopied', { reference }));
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error(t('odooReferenceCopyFailed', { reference }));
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      title={t('copyOdooReferenceHint', { reference })}
      aria-label={t('copyOdooReference', { reference })}
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-muted-foreground transition-colors',
        'hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        copied && 'text-success',
        className,
      )}
    >
      {copied
        ? <Check className="size-3.5" aria-hidden="true" />
        : <Copy className="size-3.5" aria-hidden="true" />}
      <span dir="ltr">{reference}</span>
    </button>
  );
}
