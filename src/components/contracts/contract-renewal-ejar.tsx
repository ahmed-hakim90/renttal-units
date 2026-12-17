'use client';

import { useState, useTransition } from 'react';
import { useRouter } from '@/lib/i18n/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CalendarClock, Pencil } from 'lucide-react';
import { Section } from '@/components/ui/section';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { getContractRenewalInfo, NON_RENEWAL_NOTICE_DAYS } from '@/lib/rental/contract-renewal';
import { updateContractEjar } from '@/lib/actions/contract-ejar';
import { cn } from '@/lib/utils';
import type { Contract, EjarRegistrationStatus } from '@/types/database';
import type { Locale } from '@/lib/i18n/routing';

const EJAR_STATUSES: EjarRegistrationStatus[] = ['not_registered', 'pending', 'registered'];

export function ContractRenewalEjar({
  contract,
  locale,
  canEdit,
}: {
  contract: Contract;
  locale: string;
  canEdit: boolean;
}) {
  const t = useTranslations('contracts');
  const loc = locale as Locale;
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [number, setNumber] = useState(contract.ejar_contract_number ?? '');
  const [status, setStatus] = useState<EjarRegistrationStatus | ''>(contract.ejar_registration_status ?? '');
  const [isPending, startTransition] = useTransition();

  const renewal = getContractRenewalInfo(contract);
  const ejarNumber = contract.ejar_contract_number ?? null;
  const ejarStatus = contract.ejar_registration_status ?? null;
  const showsEjar = contract.status !== 'draft';

  if (!renewal && !showsEjar) return null;

  function save() {
    startTransition(async () => {
      const result = await updateContractEjar(locale, {
        contractId: contract.id,
        ejarContractNumber: number.trim() || null,
        ejarRegistrationStatus: status || null,
      });
      if (result.success) {
        toast.success(t('ejarSaved'));
        setEditing(false);
        router.refresh();
        return;
      }
      toast.error(result.error === 'notReady' ? t('ejarNotReady') : t('ejarSaveFailed'));
    });
  }

  return (
    <Section
      title={t('renewalAndEjar')}
      icon={<CalendarClock />}
      actions={canEdit && showsEjar && !editing ? (
        <Button type="button" size="sm" variant="outline" onClick={() => setEditing(true)}>
          <Pencil />
          {t('ejarEdit')}
        </Button>
      ) : undefined}
    >
      {renewal?.inWindow && (
        <div
          className={cn(
            'mb-4 rounded-xl border px-4 py-3 text-sm',
            renewal.stage === 'notice_open'
              ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100'
              : 'border-border bg-muted/60 text-foreground',
          )}
        >
          <p className="font-semibold">
            {t('renewalWindowTitle', { days: formatNumber(renewal.daysToEnd, loc) })}
          </p>
          <p className="mt-1 text-xs opacity-90">
            {renewal.stage === 'notice_open'
              ? t('renewalNoticeOpen', {
                  date: formatDate(renewal.noticeDeadline, loc),
                  days: formatNumber(renewal.daysToNotice, loc),
                  noticeDays: NON_RENEWAL_NOTICE_DAYS,
                })
              : t('renewalNoticeClosed', {
                  date: formatDate(renewal.noticeDeadline, loc),
                  noticeDays: NON_RENEWAL_NOTICE_DAYS,
                })}
          </p>
        </div>
      )}

      {showsEjar && !editing && (
        <dl className="detail-list">
          {renewal && !renewal.inWindow && (
            <div>
              <dt>{t('renewalNoticeDeadline')}</dt>
              <dd className="num">{formatDate(renewal.noticeDeadline, loc)}</dd>
            </div>
          )}
          <div>
            <dt>{t('ejarContractNumber')}</dt>
            <dd className="num">{ejarNumber || '—'}</dd>
          </div>
          <div>
            <dt>{t('ejarRegistrationStatus')}</dt>
            <dd>{ejarStatus ? t(`ejarStatus.${ejarStatus}`) : t('ejarNotSet')}</dd>
          </div>
        </dl>
      )}

      {showsEjar && editing && (
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <Input
            label={t('ejarContractNumber')}
            value={number}
            maxLength={64}
            inputMode="numeric"
            onChange={(event) => setNumber(event.target.value)}
            disabled={isPending}
          />
          <div className="space-y-1.5">
            <label htmlFor="ejar-status" className="text-sm font-medium text-foreground">
              {t('ejarRegistrationStatus')}
            </label>
            <select
              id="ejar-status"
              className="field-control"
              value={status}
              onChange={(event) => setStatus(event.target.value as EjarRegistrationStatus | '')}
              disabled={isPending}
            >
              <option value="">{t('ejarNotSet')}</option>
              {EJAR_STATUSES.map((value) => (
                <option key={value} value={value}>{t(`ejarStatus.${value}`)}</option>
              ))}
            </select>
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-2">{t('ejarHelp')}</p>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" size="sm" disabled={isPending}>
              {t('ejarSave')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={() => {
                setNumber(ejarNumber ?? '');
                setStatus(ejarStatus ?? '');
                setEditing(false);
              }}
            >
              {t('ejarCancel')}
            </Button>
          </div>
        </form>
      )}
    </Section>
  );
}
