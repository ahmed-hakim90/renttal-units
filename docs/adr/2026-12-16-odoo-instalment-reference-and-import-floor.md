# ADR: Odoo instalment reference matching and import date floor

**Date:** 2026-12-16
**Status:** Proposed

## Business problem

Operators upload contracts with a paid-through date and an already-paid amount, then
reconcile only the instalments due from that point with invoices that accountants
create directly in Odoo.

1. Matching an Odoo invoice to a local instalment relies on exact line period dates.
   When the accountant leaves them empty or types them differently, the invoice
   needs manual mapping.
2. The Import Center downloads every historical rental invoice from Odoo and only
   then drops the ones before each contract's cutover, which is slow on large
   Odoo databases.

## Decision

- **Instalment reference.** The app already writes `Renttal:<invoice number>` into
  `account.move.ref` when it pushes an invoice. Import matching now reads the same
  reference first (after an existing Odoo id link). A referenced instalment is
  accepted only if it is after the Odoo tracking cutover, on the same unit when the
  line has one, not linked to another Odoo invoice, within the amount tolerance,
  and, when the line has period dates, on the same period. When the line has no
  period dates, the instalment's period is used for the import payload.
- **Copy button.** Unlinked, unpaid instalments on invoice pages show the
  reference with a copy button for users who manage Odoo.
- **Import floor.** When every active contract has `odoo_tracking_start_date`,
  the Odoo query is limited to lines whose period start is on or after the
  earliest cutover. Lines without period dates fall back to the invoice date with
  a 45-day margin. Precise per-contract exclusion still happens in memory.

## Rejected alternatives

| Alternative | Why rejected |
|---|---|
| Fixed global date filter typed in Settings | Duplicates the per-contract cutover the app already stores |
| Filter only on invoice date | Prepaid invoices issued before their period would be dropped |
| Apply the floor even when some contracts lack a cutover | Would hide history those contracts still rely on |

## Consequences

- New match reason `instalmentReference`.
- No database or RLS changes. The commit path and `link_odoo_import_invoice_atomic`
  guards are unchanged and still reject links before the cutover.

## Addendum: global "start following up with Odoo from" date

A single optional date in the Odoo settings (`trackingStartDate`, stored inside the existing
`odoo_integration` settings JSON, so no migration) acts as a hard floor for everything Odoo-related:

- Each contract's effective cutover is the later of its own `odoo_tracking_start_date` and this date
  (`effectiveOdooTrackingStartDate`). Contracts without a paid-through date use the global date.
- The import query floor is never earlier than the global date (`odooImportFloor`), so a contract
  without a cutover no longer forces a full-history read.
- Import preview drops documents whose rental lines all start before it; commit, manual send,
  invoice sync, the reconciliation list, the location statement and the copy-reference button all
  use the effective cutover.
- The database link RPC still only knows the contract cutover; the application checks run before it.
