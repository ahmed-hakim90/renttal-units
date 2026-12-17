'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requirePermission } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { auditService } from '@/lib/services/audit-service';
import { getCorrelationId } from '@/lib/observability/correlation-id';
import { logger } from '@/lib/observability';
import type { EjarRegistrationStatus } from '@/types/database';

const ejarSchema = z.object({
  contractId: z.string().uuid(),
  ejarContractNumber: z
    .string()
    .trim()
    .max(64)
    .transform((value) => (value.length > 0 ? value : null))
    .nullable(),
  ejarRegistrationStatus: z.enum(['not_registered', 'pending', 'registered']).nullable(),
});

export type ContractEjarResult =
  | { success: true }
  | { success: false; error: 'invalid' | 'notFound' | 'notReady' | 'failed' };

/** Missing column: the Ejar migration has not been applied to this database yet. */
function isMissingColumn(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return error.code === '42703' || error.code === 'PGRST204' || /ejar_/i.test(error.message ?? '');
}

export async function updateContractEjar(
  locale: string,
  input: {
    contractId: string;
    ejarContractNumber: string | null;
    ejarRegistrationStatus: EjarRegistrationStatus | null;
  },
): Promise<ContractEjarResult> {
  const ctx = { correlation_id: await getCorrelationId() };
  const auth = await requirePermission(locale, 'contracts.update', ctx);
  const parsed = ejarSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: 'invalid' };

  const { contractId, ejarContractNumber, ejarRegistrationStatus } = parsed.data;
  const supabase = await createClient();

  const { data: before, error: readError } = await supabase
    .from('contracts')
    .select('id, ejar_contract_number, ejar_registration_status')
    .eq('id', contractId)
    .maybeSingle();
  if (readError) {
    if (isMissingColumn(readError)) return { success: false, error: 'notReady' };
    logger.error('Failed to read contract Ejar details', { ...ctx, user_id: auth.userId, error: readError.message });
    return { success: false, error: 'failed' };
  }
  if (!before) return { success: false, error: 'notFound' };

  const values = {
    ejar_contract_number: ejarContractNumber,
    ejar_registration_status: ejarRegistrationStatus,
  };
  const { error } = await supabase.from('contracts').update(values).eq('id', contractId);
  if (error) {
    if (isMissingColumn(error)) return { success: false, error: 'notReady' };
    logger.error('Failed to update contract Ejar details', { ...ctx, user_id: auth.userId, error: error.message });
    return { success: false, error: 'failed' };
  }

  await auditService.log(auth, 'update', 'contract', contractId, before, values, {
    ...ctx,
    user_id: auth.userId,
    role: auth.role,
  });
  revalidatePath(`/${locale}/contracts`);
  revalidatePath(`/${locale}/contracts/${contractId}`);
  return { success: true };
}
