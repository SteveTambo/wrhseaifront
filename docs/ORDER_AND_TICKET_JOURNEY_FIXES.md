# Orders and tickets: verified fixes

Applied on 2026-10-04 across WRHSE client, WRHSE API, and IVANA (`C:/Projects/ivanaservertenant`).

## Resulting behavior

- Ticket history requires the store owner or a user assigned the ticket's product, for both ticket codes and row IDs. Other signed-in users receive the same 404 as an unknown ticket. Actor names are read only after authorization.
- Collection uses the paid order's saved items rather than live listings. Store owners can collect orders after products are removed. Shared fulfilment still requires assignment to every physical item in the sale. Issued tickets classify event items on older orders that lack `eventStage`.
- Purchase and donation order references must equal the saved checkout intent ID. Payment method comes from the checkout; wallet, signature, and the optional HBX email rate come from IVANA's authenticated settlement receipt. Client-supplied metadata cannot overwrite them. Browser and settlement-event retries return the existing order without issuing duplicate tickets or decrementing stock twice.
- Orders and tickets have Active/Archived views with the existing pagination, search, and filters. Archived results remain tenant-scoped and omit scan secrets. Confirmed bulk restoration clears only `archivedAt`, preserving delivery/admission status and history.
- Clear expired unused tickets archives VALID tickets only when their saved event end date is more than one day in the past. Upcoming, current, and undated tickets remain active. Archiving does not invalidate a ticket or prevent a legitimate scan.

## API changes

- IVANA: `GET /webthree/payment-intents/:intentId/settlement` requires a tenant API key and scopes the receipt to that authenticated tenant. Wallet and signature are returned only for completed payments. The public buyer intent response is unchanged.
- WRHSE: `GET /orders?archived=true` and `GET /tickets?archived=true` browse archives. Omitted/false retains the active view; malformed archive parameters return 400.
- WRHSE: account-authenticated, rate-limited `PATCH /orders/restore-archived` and `PATCH /tickets/restore-archived` restore all archived records for the account's tenant and return `restoredCount`.

## Verification

All checks used mocks or local test servers, without production payment transactions or database writes.

- Full WRHSE API suite: 461 tests passed.
- Merchant order/ticket UI and client API suite: 32 tests passed.
- IVANA receipt, settlement-webhook, and payment-resolution suites: 25 tests passed.
- API and client TypeScript checks passed; strict checkout type check passed.
- ESLint passed for changed client and IVANA files.
- Production client build passed.

The API validation also refreshed its generated Prisma client, added missing permission mocks to existing history tests, updated an older supplier-wallet fixture to a valid address, and corrected two existing type annotations. These annotations do not change runtime behavior.

## Rollout

Deploy IVANA's receipt endpoint before the WRHSE API, then release the client archive controls. The API fails closed if a receipt cannot be verified; an already-recorded order remains retryable without another provider call.

No database schema change or migration is required. This patch does not rewrite historical payment metadata; existing disputed records still need reconciliation against IVANA.
