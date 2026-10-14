# WRHSE behavior audit — second pass, 14 October 2026

## Scope and method

Read the complete CODEDOCS.md three times before reviewing implementation. Traced the current expected workflows across WRHSE client/API/admin and IVANA, concentrating on reserved seating, durable checkout creation, retry/recovery, payment finality, cancellation/refunds, ticket issuance/admission, store publication, advertising, team permissions and account deletion. Current architecture statements take precedence over older historical material embedded in CODEDOCS.

Client revision: cafaeaea02c590a5a4155d07c4dcd9386184d2ce. No production source was changed. Evidence and probes are confined to this audit directory. Probes execute real hooks/controllers/reservation functions with in-memory adapters and mocked HTTP/wallet boundaries; they make no real payments or database changes. A passing probe means the defective behavior was reproduced, not that the behavior is correct.

## Confirmed actionable findings

### 1. [P1] Stop wallet sends once an EVM intent is closed

**Location:** C:/merchantwrhse/wrhseclient/src/hooks/useEvmPaymentFlow.ts:347–359; recovery at 142–147.

**Expected:** CODEDOCS.md:491 and :498 describe `underpaid` as a closed payment held for refund, with no order. IVANA's evm/lib/engine.js:357–374 preserves this status; `refunded` is also terminal.

**Trigger:** Pay one leg, leave the remaining transfers unpaid, then return after the quote becomes underpaid. Press Pay again for the unchanged cart/wallet. The same issue occurs after an operator marks the partial payment refunded.

**Actual:** `recover()` classifies every status other than completed or safe expired as pending. `pay()` then calculates unpaid legs from `progress.legs` without checking `progress.status` and calls `sendEvmTransfers` for them. The buyer is offered additional charges against an intent that can no longer complete. A refunded attempt also remains in browser storage and blocks chain switching.

**Proof:** `evm-behavior.test.jsx` reproduces both terminal statuses and confirms that the wallet-send boundary is called with remaining legs [1, 2]. The probe deliberately refuses that send; no funds move.

**Fix direction:** Gate all sends on a payable provider state. Show refund-resolution instructions for underpaid, and implement a safe terminal-refunded recovery path. A retry must never send more money to either closed intent. Add tests using real terminal status responses.

### 2. [P2] A definite EVM creation rejection permanently poisons browser recovery

**Location:** C:/merchantwrhse/wrhseclient/src/hooks/useEvmPaymentFlow.ts:81–92 and :275–299; initial attempt saved at :304–322.

**Expected:** A seat conflict (`409 CINEMA_SEAT_TAKEN`, CODEDOCS.md:49) happens before provider creation and lets the buyer choose other seats. Durable recovery is for an uncertain/lost response, not a definitely rejected request.

**Trigger:** A competing buyer takes A1 before checkout. The API rejects reservation. Select B1 and try again, or reload and try another checkout/chain.

**Actual:** The hook keeps the attempt saved before POST. On every subsequent Pay, `recover()` repeats the original A1 request before examining the changed fingerprint. Its rejection exits the function, so replacement is never reached. The mounted hook retries the same rejected request every 15 seconds; localStorage preserves the blockage after remount/reload. No intent exists whose expiry can resolve it.

**Proof:** `evm-behavior.test.jsx` confirms two Pay calls and remount all POST A1 with the original key; B1 never reaches the API and no wallet send occurs.

**Fix direction:** Distinguish definitive pre-payment validation/reservation failures from uncertain provider outcomes. Clear or explicitly resolve the former and permit a new key/cart; preserve and retry the latter. Do not treat every HTTP 4xx as safely discardable: the API needs to establish that no payable intent/reservation was created.

### 3. [P2] Solana creation errors lose the key needed to recover held cinema seats

**Location:** C:/merchantwrhse/wrhseclient/src/hooks/usePaymentFlow.js:345–351. Related API: controllers/webthree.controller.ts:229–265 and lib/cinemaReservations.ts:29–70, :109–140.

**Expected:** CODEDOCS.md:49 requires a durable cinema draft before IVANA is called; uncertain holds are retained and creation is retried using that original draft/key.

**Trigger:** WRHSE successfully reserves selected seats, but the IVANA POST times out, its response is lost, or returning the checkout response fails. Retry the same checkout.

**Actual:** The frontend's generic creation catch sets `idempotencyKeyRef.current = null`. Retry uses a fresh UUID, which cannot recover the previous reservation. Named seats conflict with the buyer's own retained hold. General-admission retries can take additional capacity. The worker may create/recover the first intent, but the browser no longer has its key. Waiting for provider-confirmed release is then required even though no wallet payment was offered.

**Proof:** `solana-behavior.test.jsx` confirms a new key for the identical seat selection after an uncertain creation failure; the API retains the original reservation by design. Existing API recovery tests confirm holds are retained across uncertainty.

**Fix direction:** Persist the cinema creation key and original request before POST and reuse them on uncertain failures/reload. Clear only on a definitive pre-reservation refusal or authoritative release. Retain the documented conservative inventory-release rules.

### 4. [P2] EVM API can silently reserve the original seats when a retry requests different seats

**Location:** C:/merchantwrhse/wrhseapi/controllers/multichain.controller.ts:51–55 and :71–75.

**Expected:** The same idempotency key cannot refer to different seat selections. Cinema reservation fingerprints already enforce this once a reservation exists (lib/cinemaReservations.ts:13–26).

**Trigger:** Attempt A1 is durably saved in EvmCheckoutAttempt, then reservation fails because A1 is taken. Once A1 becomes free, retry the same key requesting A2 with unchanged product/quantity/customer/wallet.

**Actual:** The EVM draft fingerprint includes product ID and quantity but omits seatIds. The API accepts the changed request, loads the frozen A1 snapshot, and passes that snapshot alongside the new A2 body into reservation creation. Because the first rejection created no reservation, its independent fingerprint guard has nothing to compare. A1 is held and returned, although A2 was requested.

**Proof:** `backend-probe.ts` executes the real createEvmCheckout and reserveCinemaCheckout functions. First A1 request receives CINEMA_SEAT_TAKEN and creates zero reservations. A2 retry then succeeds, with both the returned catalog and reservation containing A1. The catalog was loaded only once.

**Fix direction:** Include canonical seat selections in the EVM attempt fingerprint, associated with their product IDs. Reject changed immutable terms before reusing a durable draft; verify the reservation body and frozen snapshot agree.

## Additional observation

The EVM catalog-item Zod schema in src/api/multichainApi.ts:78–87 strips admissionKind, cinema and seatIds from API responses. A fifth probe confirms this. The success UI then classifies a pure cinema item as a physical product (`Cart.jsx:632`) and loses its receipt-item metadata. Server snapshot fulfillment and returned ticket rows still preserve actual assigned seats, so this was not counted as a seat-loss or fulfillment finding. Preserve the cinema fields when completing the EVM cinema UI integration.

## Earlier audit findings

The previous four findings are no longer reported as active: provider-authorized fee retirement is present; password reset voids pre-reset login links atomically; EVM refunded holds release cinema inventory; ProductForm clears screening state on product-ID changes. Current suites include the first three regressions, and the editor reset/loaded-product guard was inspected directly. The older REPORT.md and probes in the parent directory are historical and intentionally remain separate.

## Validation

- WRHSE API: 907 passed; typecheck passed.
- IVANA unit suite: 659 passed.
- WRHSE admin: 137 passed; typecheck passed.
- EVM engine: 76 passed, 5 skipped because a disposable EVM_TEST_DATABASE_URL was not supplied.
- Client complete rerun: 1208 passed across 173 files. Initial sandbox localhost, temporary module and timing failures also passed in a separate 31-test recheck.
- Client typecheck and lint passed. Client and SSR production builds passed. Bundle-size and security-header synchronization gates passed.
- Focused audit: 5 probes passed, plus the backend reproduction passed. See behavior-probes.log and backend-probe.log.

The review does not establish live deployment, real PostgreSQL migration/concurrency behavior, real-wallet interaction or physical Android behavior. No live database/migrations, merchant account changes, external messages or deployments were performed.

## Reproduction commands

Run from C:/merchantwrhse/wrhseclient:

```powershell
node node_modules/vitest/vitest.mjs run --config audit/2026-10-14/second-pass/vitest.config.mjs --reporter=verbose
node --import file:///C:/merchantwrhse/wrhseapi/node_modules/tsx/dist/loader.mjs audit/2026-10-14/second-pass/backend-probe.ts
```

The probe assertions capture the current defects. Convert them into expected-behavior regression tests when implementing fixes.
