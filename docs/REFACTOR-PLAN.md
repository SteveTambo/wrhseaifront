# Large-component refactor plan

Status: proposal. Nothing in this plan has been implemented.

The goal is to make the biggest files small enough to understand and test, without changing behavior. A refactor that changes behavior is a feature; this plan keeps the two apart.

## Targets

Measured on `main` (lines of code, hooks counted by grep):

| File                                        | Lines | `useState` | `useEffect` | Notes                                                                                          |
| ------------------------------------------- | ----: | ---------: | ----------: | ---------------------------------------------------------------------------------------------- |
| `src/hooks/usePaymentFlow.js`               |   997 |         10 |           0 | `pay()` is ~310 lines, `ensurePaymentIntent()` ~235. Money-critical. Test file is 1,326 lines. |
| `src/components/Cart/Cart.jsx`              |   953 |         18 |          10 | Step components already exist; the container still owns chain, PDF, form, step and scan logic. |
| `src/pages/StoreSetup/StoreProfileForm.jsx` |   941 |         21 |           4 | `StoreProfileDetailsSettings` and `StoreLocationAreasSection` already split out.               |
| `src/pages/StoreSetup/Messages.jsx`         |   828 |         18 |           4 | `StoreAvatar`, `MessageGraphic`, `MessagesSkeleton` are defined inline.                        |
| `src/pages/StoreSetup/TicketsList.jsx`      |   787 |         30 |           5 | 30 independent `useState` calls. `TicketRow` already split out.                                |
| `src/pages/StoreSetup/ProductsList.jsx`     |   750 |         16 |           4 | `ProductsListViews` already split out.                                                         |
| `src/components/Navbar/Navbar.jsx`          |   736 |         13 |          12 | Server-rendered, so hook order and hydration matter.                                           |
| `src/pages/StoreSetup/ProductForm.jsx`      |   728 |         20 |           5 | `ProductFormFields` already split out.                                                         |

Order of work is by risk and by how much it unblocks, not by size. Payment code goes first because it is the most valuable to get right and the most heavily tested, so it is also the safest to move.

## Ground rules

1. **No behavior change in a refactor PR.** If you find a bug, write a failing test and fix it in a separate PR.
2. **Tests first.** Before touching a file, check what its tests pin down. Where a behavior is untested, add a characterization test against the current code in a PR of its own, then refactor.
3. **One file per PR**, and one extraction per commit, so any step can be reverted alone.
4. **Public interfaces stay frozen.** The hook's return shape and the component's props are the contract. Extract behind them. Pin the contract with a `*.typecheck.ts` file, the convention this repo already uses (`src/api/requestTypes.typecheck.ts`).
5. **Move to TypeScript while extracting.** A new module is born `.ts`/`.tsx` with no `@ts-nocheck`. The shrink-only baselines (`npm run check:type-suppressions`) then fall as a side effect.
6. **Extract in order of purity**: pure functions, then reducers, then hooks, then components. Pure code is the cheapest to test and the least likely to break.
7. **Do not add a state-machine library.** `useReducer` with a discriminated union covers every flow here. Revisit only if the Solana, EVM and scan flows are unified (see Phase 2).

## Phase 0: guardrails and a clean baseline

Do this first, in one small PR.

1. **Get a green baseline.** On a fresh `npm ci`, 7 test files (9 tests) fail at `main`: `accountApi.test.js`, `checkoutScan.test.js`, `mwaBridge.test.js`, `useWalletConnection.test.jsx` and three `ProductForm.*.test.jsx`. Two of them fail with `SyntaxError: Unexpected token 'export'` loading `rpc-websockets`' nested `uuid` under the `vmThreads` pool. Find out whether this is the environment or the lockfile (a `server.deps.inline: ["uuid"]` entry, or aligning the `uuid` version, is the likely fix). A refactor cannot be trusted while its safety net is red. The `useWalletConnection` and `mwaBridge` tests are among the failures, so wallet code is currently unmeasured.
2. **Add a file-size ratchet**, modeled on `scripts/check-type-suppressions.mjs`: `scripts/check-file-size.mjs` plus `file-size-baseline.json` mapping each file over 400 lines to its current line count. Fail if a file grows past its baseline, if a new file exceeds 400 lines, or if an entry is stale (the file shrank or was deleted). Support `--write-baseline` that refuses to grow. Wire it into `ci.yml` next to the other gates.
3. **Add a complexity warning** for new code only: ESLint `max-lines-per-function` (150) and `complexity` (20) at `warn`, with the existing `--max-warnings 0` turned into a per-file override list generated from the current offenders. Same shrink-only idea.
4. **Record the e2e baseline.** Run `npm run test:e2e` and keep the checkout, store-editor and accessibility specs green throughout. They are the only tests that exercise these components together in a real browser.

Exit criteria: `npm test`, `npm run test:e2e` and `npm run deploy`'s gates all pass on `main` in CI.

## Phase 1: `usePaymentFlow` (997 lines)

### Current anatomy

| Lines   | What                                                                                                                     |
| ------- | ------------------------------------------------------------------------------------------------------------------------ |
| 53–89   | `cents()`, `checkoutFingerprint()`: pure                                                                                 |
| 90–131  | 10 `useState` and 6 `useRef` (idempotency key, checkout token, fingerprint, built tx, submission lock, intent expiry)    |
| 133–171 | `setPaymentError`                                                                                                        |
| 172–407 | `ensurePaymentIntent`: builds or reuses the intent, handles quote changes and stale intents                              |
| 408–555 | `saveCompletedOrder`, `finalizeConfirmedOrder`, `retrySaveOrder`, `completeConfirmedCheckout`: order recording and retry |
| 556–648 | `scanPay`, `newScan`: QR payment                                                                                         |
| 649–957 | `pay`: connect, build, sign, send, confirm, verify, record                                                               |
| 958–    | `reset`, return value                                                                                                    |

The implicit state machine is the real problem: `loading`, `paymentStage`, `eligibilityStatus`, `recordingOrder`, `orderRecordFailed` and `submissionRef` together encode "where is this payment", and nothing enforces that they agree.

### Target layout

```
src/lib/checkout/
  checkoutFingerprint.ts     cents(), checkoutFingerprint()          (pure)
  paymentAttempt.ts          the six refs as one object with intent: reset(), reuseKeyFor(fingerprint)
  orderRecording.ts          saveCompletedOrder / finalize / retry   (async, deps injected)
src/hooks/payment/
  paymentFlowReducer.ts      state + actions (discriminated union)   (pure)
  usePaymentIntent.ts        ensurePaymentIntent
  useScanPayment.ts          scanPay, newScan
  useOrderRecording.ts       wraps orderRecording.ts with dispatch/cart
  usePaymentFlow.ts          composition; same return shape as today
```

### State machine

Replace the five overlapping flags with one reducer state:

```ts
type PaymentState =
  | { phase: "idle" }
  | { phase: "preparing" }
  | { phase: "wallet" }
  | { phase: "confirming"; signature: string }
  | { phase: "verifying"; signature: string }
  | { phase: "recording"; signature: string }
  | { phase: "done"; order: CompletedOrder; recordFailed: boolean }
  | { phase: "failed"; message: string };
```

`loading`, `paymentStage`, `recordingOrder` and `orderRecordFailed` become derived values returned from the hook, so callers (`Cart.jsx`, `CartProcessingStep`) see the same fields. `eligibilityStatus` stays a separate small state because it is independent of the phase. `submissionRef` becomes the guard "phase !== idle", with the ref kept only if a synchronous lock is needed before the first render (it is, for double-click safety; keep it and add a test that proves it).

### Steps (each is its own PR)

1. **Pin the contract.** Add `usePaymentFlow.typecheck.ts` asserting the exact return type, and list in a comment which tests in `usePaymentFlow.test.jsx` cover each branch of `pay()`. Add characterization tests for any branch with no coverage (check `coverage/` for `usePaymentFlow.js`; it is 83.5% statements, 79.6% branches today).
2. **Move pure helpers** to `lib/checkout/checkoutFingerprint.ts` with unit tests.
3. **Extract `paymentAttempt`.** Behavior-preserving; the six refs become one object created with `useRef`.
4. **Extract order recording** (`orderRecording.ts`). Dependencies (`recordOrder`, `dispatch`, `showToast`) are passed in, so it is testable without React.
5. **Extract `useScanPayment`.** It already collaborates with `lib/checkoutScan.ts`.
6. **Extract `usePaymentIntent`** (`ensurePaymentIntent`).
7. **Introduce the reducer**, replacing the individual `useState` calls one at a time, keeping the derived values identical.
8. **Split `pay()`** into named steps (`connectWallet`, `buildTransaction`, `signAndSend`, `confirm`, `verify`). Each step takes the attempt and a `dispatch`, and returns a result or throws a typed `PaymentError`.
9. **Convert to `usePaymentFlow.ts`** and delete the file from `typecheck-baseline.json`.

Target: `usePaymentFlow.ts` under 200 lines; no module over 300.

### Shared interface with EVM

`Cart.jsx` picks between `usePaymentFlow()` and `useEvmPaymentFlow()` and reads the same fields from either. Define `interface PaymentFlow` in `src/hooks/payment/types.ts`, have both hooks satisfy it, and type the `Cart` variable with it. That removes the structural duck-typing and is the prerequisite for Phase 2's `Cart` split.

### Risks and mitigations

- **Double-submit and lost-response recovery** are the failure modes that cost money. Keep every existing test untouched and green after each step; do not "tidy" the tests in the same PR.
- **Idempotency key reuse** depends on the fingerprint. Add a property test (same inputs give the same key, any changed input gives a new one) before step 3.
- **`usePendingPaymentRecovery`, `useIntentPayment` and `useDonationPayment`** duplicate parts of this flow. Do not merge them in this phase. Note the duplication, finish `usePaymentFlow`, then see how much of `paymentAttempt` and `orderRecording` they can reuse in a follow-up.

## Phase 2: `Cart.jsx` (953 lines)

### Current anatomy

The step views (`CartMethodStep`, `CartDetailsStep`, `CartProcessingStep`, `CartScanStep`, `CartSuccessStep`) already exist. What remains in the container:

| Lines   | Concern                                                                               |
| ------- | ------------------------------------------------------------------------------------- |
| 114–222 | payment chain, EVM wallet, payment flow selection, step state, payment mode           |
| 222–353 | `changeChain`, `connectEvm`, and the effects that keep them in sync                   |
| 354–390 | delivery province/city options and validation                                         |
| 391–453 | closing, focus handling                                                               |
| 454–540 | `evmFundsCheck`, `handleNext`, `handlePayment`                                        |
| 541–605 | PDF download for tickets and receipts                                                 |
| 606–953 | checkout click handler and ~350 lines of JSX, including the line-item list and totals |

### Target layout

```
src/components/Cart/
  Cart.tsx                    composition and layout only (target < 250 lines)
  useCheckoutSteps.ts         STEP state machine, transitions, close/reset rules
  useCartPaymentChain.ts      paymentChain, chains, evm wallet, changeChain, connectEvm
  useDeliveryForm.ts          form state, province/city memo, missingFields, validateForm
  useCartPdf.ts               downloadPdf, ticket/receipt handlers
  CartItemList.tsx            line items and quantity steppers
  CartTotals.tsx              subtotal, fees, total
```

### Steps

1. Pin behavior: `Cart.consent.test.jsx` and the step tests exist; add a `Cart.checkout.test.jsx` that drives METHOD → DETAILS → SUCCESS with a mocked `PaymentFlow` (possible once Phase 1 defines the interface), and one for the SCAN and EVM branches.
2. Extract `CartItemList` and `CartTotals` (pure presentation, no hooks other than `dispatch`). Smallest, lowest-risk win: about 300 lines out.
3. Extract `useCartPdf` (self-contained, owns `pdfRef`).
4. Extract `useDeliveryForm`.
5. Extract `useCartPaymentChain`. Watch the effect ordering: the effects at 254–353 depend on each other and on `paymentChain` being read from `readEvmAttempt()` in the initializer.
6. Extract `useCheckoutSteps` last, since it touches the most state.
7. Convert to `Cart.tsx`.

### Risks

- **Hydration.** `Cart` is rendered by the SSR build. Do not change when effects run or what the first render reads (`window`, storage). `routesConfig.hydration.test.jsx` and `Navbar.hydration.test.jsx` guard this; run them after every step.
- **Effect order.** Moving effects between hooks changes their relative order inside one component. Keep dependent effects in the same hook.
- **Focus trap and back button.** `handleClose` interacts with `useBackButton` and the drawer ref. Test with the Playwright checkout spec after step 6.

## Phase 3: merchant pages and `Navbar`

These follow one pattern, so do them after the payment work has shaken the approach out.

### The pattern

1. Group related `useState` calls into one `useReducer` or one `useXxxState` hook named for the concern (filters, selection, draft, dialog).
2. Move server calls into `useQuery`/`useMutation` or `useAsyncAction`, which this repo already has.
3. Move every inline subcomponent into its own file.
4. Leave the page as a composition of 4–6 named pieces.

### Per file

- **`TicketsList` (30 `useState`).** Hooks: `useTicketFilters` (filters kept in URL search params, which also makes the view linkable and survives reload), `useTicketSelection`, `useTicketActions`. Components: `TicketsToolbar`, `TicketsTable`, with `TicketRow` as is.
- **`StoreProfileForm` (21 `useState`).** `useStoreProfileDraft` (reducer holding the draft, dirty tracking and validation) feeding sections: `BrandingSection`, `ContactSection`, `HoursSection`, plus the two that exist. Save and publish stay in the page.
- **`ProductForm` (20 `useState`).** `useProductDraft`, with the idempotency-key logic (tested in `ProductForm.eventStage.test.jsx`) isolated in its own small hook. Section components around the existing `ProductFormFields`.
- **`ProductsList` (16).** `useProductSelection`, `useProductActions` (archive, restore, delete with confirm). `ProductsListViews` stays.
- **`Messages` (18).** First pull `StoreAvatar`, `MessageGraphic` and `MessagesSkeleton` into files (zero risk). Then `useConversations`, `useMessageThread`, and a `Composer` component.
- **`Navbar` (12 `useEffect`).** `useNavbarScroll`, `useRewardsBalance` (pairs with `useWalletConnection`), `UserMenu`, `MobileMenu`, `WalletButton`. SSR makes this the riskiest of the group; do it last and run both hydration tests plus the e2e specs after each extraction.

Each of these files gets its own ratchet entry from Phase 0; the PR that finishes one removes its entry.

## Phase 4: lock in

1. Rewrite the baselines so every converted file is out of `typecheck-baseline.json`, and `file-size-baseline.json` shows nothing over the target.
2. Raise coverage floors in `vite.config.js` to the new measured values (the money-path floors added alongside this plan are the template).
3. Drop `max-lines-per-function` overrides for finished files.
4. Add a short `docs/ARCHITECTURE.md` section describing the payment hook layout and the step pattern, so the next feature goes into the right file.

## Verification for every PR

```
npm run lint
npm run typecheck
npm run check:type-suppressions
npm run lint:styles
npm run test:coverage          # thresholds must hold
npm run build                  # includes SSR build and prerender
npm run check:bundle
npm run test:e2e               # checkout, accessibility, store-editors, site-smoke
```

Also check by hand, once per phase: a full Solana checkout, a QR checkout, an EVM checkout (if enabled), and a reload mid-payment to confirm pending-payment recovery.

## Sequencing and size

| PR group                               |  PRs | Rough effort | Risk                                  |
| -------------------------------------- | ---: | -----------: | ------------------------------------- |
| Phase 0: green baseline, size ratchet  |  1–2 |     1–2 days | Low                                   |
| Phase 1: `usePaymentFlow`              |    9 |     5–8 days | High (money), mitigated by test depth |
| Phase 2: `Cart`                        |    7 |     4–6 days | Medium (SSR, focus, effect order)     |
| Phase 3: five merchant pages, `Navbar` | 6–12 |    8–12 days | Low to medium                         |
| Phase 4: lock in                       |    1 |        1 day | Low                                   |

Phases 1 and 3 can run in parallel by different people once Phase 0 lands. Phase 2 depends on the `PaymentFlow` interface from Phase 1, step 9.

## Not in scope

- Merging `useIntentPayment`, `useDonationPayment` and `useEvmPaymentFlow` into `usePaymentFlow`. Worth doing, but only after the flow has a tested shape.
- Restyling, moving to a design system, or renaming CSS classes.
- Changing the data layer (`react-query` usage, API clients).
- Anything in `android/`.
