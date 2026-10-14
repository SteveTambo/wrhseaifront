# WRHSE stack bug audit — 14 October 2026

Four bugs were confirmed against the local working checkouts. Production application code was left unchanged. The audit probes use fake database and HTTP responses; no live payment was made.

## Findings

### 1. P1 — Replacing a cancelled fee attempt leaves two payable intents

Location: [feeIntentReservation.ts](C:/merchantwrhse/wrhseapi/lib/feeIntentReservation.ts:100).

`reserveFeeIntent` treats a browser-supplied `replaceIntentId` matching the reserved intent as sufficient evidence of cancellation. It creates a replacement and moves the reservation pointer without cancelling the original payment-service intent or checking whether another browser has signed it.

Trigger: two tabs/devices share the same publication or advertising fee intent. Tab A cancels its wallet approval and asks for a replacement while tab B has the original transaction signed or in flight. The new intent is returned while the original remains payable. Both can receive money, although the advertising draft or current publication period cannot reliably apply both charges.

The browser checks only its own session storage before requesting replacement. That cannot establish the payment state of another device. The analogous race exists if the original completes after the status GET but before replacement creation.

Evidence: the first probe in `reproduce.mjs` executes the actual reservation function, returns a replacement for a live original, and verifies that the function never sends a provider cancellation request. This confirms the invalidation gap; two actual on-chain charges were not attempted.

Recommended fix: require an authoritative provider cancellation/finality verdict before issuing a replacement. The provider must atomically refuse cancellation when a signed/in-flight attempt exists and permanently prevent the retired intent from accepting settlement. If it cannot establish that, reuse the current intent or wait for its transaction window to finish.

### 2. P2 — Password reset leaves an outstanding sign-in link usable

Location: [tenantAuth.js](C:/Projects/ivanaservertenant/controllers/tenantAuth.js:484), with token redemption in [tokens.js](C:/Projects/ivanaservertenant/lib/tenantAuth/tokens.js:98).

`resetPassword` changes the password and consumes the reset token, but leaves `loginToken` and its expiry intact. `verifyLogin` subsequently accepts that older link and issues the dashboard credential without checking the new password.

Trigger: a login link is issued following an old-password check; the owner resets the password before the link is redeemed. Anyone holding the old link can still obtain a fresh authenticated dashboard session during its remaining validity window. The standard login-link lifetime is 15 minutes.

Evidence: the third probe executes the actual reset and login handlers with synthetic credentials. The password changes and the reset token is consumed, then the pre-reset login link successfully returns a dashboard session.

Recommended fix: clear pending login tokens and their expiry in the same conditional password-reset write, and do the same for profile password changes. Handle the legacy login-token column too. The code documents a separate policy of preserving already-issued dashboard credentials; invalidating pending login links can be implemented without rotating those integration credentials.

### 3. P2 — Refunded partial EVM cinema payments never release capacity

Location: [cinemaReservations.ts](C:/merchantwrhse/wrhseapi/lib/cinemaReservations.ts:120), and the provider refund transition in [evmResolution.js](C:/Projects/ivanaservertenant/lib/evmResolution.js:145).

The cinema reservation worker releases EVM holds only for `status === "expired"`. IVANA marks an operator-resolved partial/late payment `refunded`. The worker continues retaining the corresponding `HELD` reservation on every reconciliation pass.

Trigger: a cinema buyer pays only some EVM transfer legs, the quote expires, and an operator refunds the received money and marks it refunded in Payment Resolution. The reserved places remain unavailable. `purgeAccountData` also refuses store-account deletion while any cinema reservation remains `HELD`, so completing the refund does not unblock account deletion.

Evidence: the second probe returns the actual provider terminal status `refunded` to the real reconciliation function; the reservation remains `HELD` and the capacity-release transaction is never called.

Recommended fix: establish an authenticated terminal inventory-release verdict for refunded EVM intents and consume it in WRHSE, or make the operator refund-resolution path release the corresponding hold atomically. Retain holds while money is uncertain or still owed; release each reservation once.

### 4. P2 — Cinema state survives switching to a regular product editor

Location: [ProductForm.jsx](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/ProductForm.jsx:255), with classification at [line 298](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/ProductForm.jsx:298).

The route-loading effect sets `cinemaForm` when the fetched product is a cinema listing, but never clears it when the route changes to an ordinary listing or a new product. `isCinemaListing` remains true whenever the previous `cinemaForm.id` exists.

Trigger: the mounted product editor changes from a cinema product ID to a regular product ID. The regular product loads, but the old movie fields remain visible and its stock field is disabled. Saving omits regular-product quantity updates. Navigation to a new-product route can also retain the old screening classification.

Evidence: `product-form.test.jsx` navigates the same mounted edit route from a Film listing to Popcorn. It confirms that Popcorn loads while Film's screening remains displayed and the stock control remains disabled. This is an audit reproduction asserting the observed defect, rather than a regression test asserting fixed behavior.

Recommended fix: clear screening state at the start of every product-route load and for new-product mode, and derive the persisted classification from the currently loaded product. Add route-switch coverage for cinema → regular product and cinema → new listing.

## Validation

| Component/check                                                   | Result                                                                                                                                      |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Client Vitest suite                                               | 1,190 tests passed initially; the three SSR tests failed on sandbox localhost access. The isolated SSR rerun passed all four tests.         |
| API Node test suite                                               | 885 passed on rerun with localhost access. The initial restricted run stalled in a proxy test and was stopped.                              |
| IVANA Vitest suite                                                | 649 passed.                                                                                                                                 |
| Embedded EVM engine                                               | 76 passed, 5 skipped. Skips require a real test Postgres configuration.                                                                     |
| Admin Vitest suite                                                | 136 passed initially, one navigation assertion timed out. Isolated rerun passed all 12 navigation tests. Full admin suite was not repeated. |
| Playwright browser smoke suite                                    | 18 passed; checkout API and wallet behavior are mocked.                                                                                     |
| Audit reproductions                                               | Three backend probes and one product-editor test confirmed the defects above.                                                               |
| Client ESLint, type check, style lint                             | Passed.                                                                                                                                     |
| API and admin type checks                                         | Passed.                                                                                                                                     |
| IVANA ESLint                                                      | Passed.                                                                                                                                     |
| Client production and SSR bundles                                 | Passed.                                                                                                                                     |
| Bundle budget, security-header consistency, type-suppression gate | Passed.                                                                                                                                     |
| IVANA migration consistency check                                 | Not completed: requires a disposable shadow Postgres database. No migration or shadow-database operation was performed.                     |

Dependency checks are separate from the four reproduced bugs. The client audit gate passed with 25 package findings and accepted exceptions/local mitigation. The API gate passed with four high-severity package findings covered by its exceptions. An IVANA production-only npm audit reported 13 package findings (7 high, 6 moderate, 0 critical), including transitive findings; these counts are not counts of independently exploitable bugs. Admin production dependencies reported zero findings. IVANA dependency exploitability and its mitigation/exception policy were not fully assessed. Raw IVANA and admin production audit JSON is saved beside this report.

## Reproducing the evidence

Run from `C:\merchantwrhse\wrhseclient`:

```powershell
node --import file:///C:/merchantwrhse/wrhseapi/node_modules/tsx/dist/loader.mjs audit/2026-10-14/reproduce.mjs
npx vitest run --config audit/2026-10-14/vitest.config.mjs --reporter=dot
```

`reproduce.mjs` replaces every database/HTTP operation it invokes with fakes and uses synthetic authentication material. It runs against the sibling repository paths recorded in `AGENTS.md`. The isolated Vitest configuration keeps the audit reproduction outside the normal client test suite.

## Scope and limits

Reviewed the client/SSR Worker, WRHSE API, WRHSE admin, IVANA payments server, and embedded EVM engine, concentrating on payment intent replacement, settlement/recovery, authorization, cinema reservations/admission, and merchant editor state. This evaluates the local source and installed dependencies. Deployed configuration, live database constraints, real Postgres concurrency, Android device behavior, and live mainnet settlement were not validated. The complete network-dependent sitemap/prerender/deploy pipeline was not run. No production fix, deployment, or database migration is included.
