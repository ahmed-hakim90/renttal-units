-- Optional Saudi Ejar platform details on a contract.
-- Additive and nullable: existing rows keep NULL and nothing else changes.
ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS ejar_contract_number TEXT,
  ADD COLUMN IF NOT EXISTS ejar_registration_status TEXT;

ALTER TABLE public.contracts
  DROP CONSTRAINT IF EXISTS contracts_ejar_registration_status_check;

ALTER TABLE public.contracts
  ADD CONSTRAINT contracts_ejar_registration_status_check
  CHECK (
    ejar_registration_status IS NULL
    OR ejar_registration_status IN ('not_registered', 'pending', 'registered')
  );

ALTER TABLE public.contracts
  DROP CONSTRAINT IF EXISTS contracts_ejar_contract_number_length;

ALTER TABLE public.contracts
  ADD CONSTRAINT contracts_ejar_contract_number_length
  CHECK (ejar_contract_number IS NULL OR char_length(ejar_contract_number) <= 64);

COMMENT ON COLUMN public.contracts.ejar_contract_number IS 'Optional Ejar platform contract number (reference only).';
COMMENT ON COLUMN public.contracts.ejar_registration_status IS 'Optional Ejar registration state: not_registered, pending or registered.';
