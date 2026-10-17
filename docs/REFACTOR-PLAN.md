# Large-component refactor

## Paused checkpoint (2026-10-17)

The user paused implementation here; resume from this checkpoint. Workstreams
1–4 and 7 are implemented. Workstream 5's unchecked-file baseline is down to
158 entries (from 161 at the previous checkpoint). Workstream 6's complexity
baseline has 52 entries total, including 26 production functions over 150
lines (down from 60 total / 34 production at the previous checkpoint). The
file-size baseline still contains only the 11 test files documented below.
Workstream 8's optional items remain deferred by the user's earlier direction.
The user will handle the real iPhone checks; use local CI and do not wait on
GitHub Actions.

Since the prior checkpoint, strict-TypeScript hooks/components were added for
newsletter invitation/submission, Profile account loading/actions and HBX
reward claims. The Area storefront now delegates its shelf and product/filter
views to typed components; the legal pages' static content, IVANA explainer,
and wallet walkthrough were split out of long functions. The wallet panel's
claim progress is a separate component. Focused checks passed: typecheck,
Area (6), Profile (10), newsletter (6), static pages (12), and WalletPanel (5).
The full suite/local CI has not yet been rerun against this uncommitted batch.

The next untouched workstream 6 item is `StoreMapDialog.jsx` (194 lines in the
complexity baseline): extracting city grouping and map bounds into typed pure
helpers was inspected but not started. Continue shrinking the 26 production
complexity warnings and convert or explicitly ticket remaining TypeScript
suppression entries. Preserve the current uncommitted edits when resuming.

Status (2026-10-17): implementation for workstreams 1–4 and 7 is in place,
including shared fee-dialog/payment-hook work. The full plan is **not
complete**. Workstream 5 has 158 remaining type-suppression baseline entries.
Workstream 6 has 26 production complexity warnings; its file-size baseline
contains only the 11 test files documented below. Workstream 7's automated
checks are complete; the user will handle real iPhone checks. The current
uncommitted checkpoint and next task are recorded above. Workstream 8's
optional items remain deferred. Run local CI; GitHub Actions is outside the
verification scope requested by the user.

## Result

- `usePaymentFlow` is now a typed composition over payment-intent, scan and
  order-recording hooks in `src/hooks/payment/`, with pure checkout helpers in
  `src/lib/checkout/`. `PaymentFlow` pins the common Solana/EVM caller contract.
- The cart is split into `Cart.tsx`, drawer and checkout-dialog views, line-item
  and totals components, and hooks for actions, chain selection, delivery,
  steps and PDF generation.
- Ticket, product, store-profile and messaging pages now delegate filters,
  drafts, persistence, submission and actions to focused hooks/helpers and
  presentation components.
- The navbar delegates scroll state and menu/action presentation while keeping
  effect ordering and the SSR hydration boundary in the parent.
- The assistant widget entry is a small typed lazy-panel shell. Typed hooks own
  buyer and merchant replies, support-session persistence, polling and support
  actions; separate typed views render product results, the composer and scanner.
- Shrink-only file-size and complexity baselines now run in GitHub Actions.

See [ARCHITECTURE.md](ARCHITECTURE.md) for module ownership and the hydration
and payment invariants to preserve when making follow-up changes.

## Verification

Local checks completed for the extraction:

```text
npm run lint
npm run typecheck
npm run check:type-suppressions
npm run lint:styles
npm run check:file-size
npm run check:complexity
npm run build:client
npm run build:server
npm run check:bundle
```

The complete unit suite passes all 1,393 tests across 208 files. Coverage is
84.3% statements, 77.31% branches, 82.77% functions, and 86.26% lines. Lint,
typecheck, style lint, file-size, complexity, type-suppression, security-header,
bundle and production environment checks pass. Both client and SSR bundles
build successfully; the largest client chunk is now 482.5 KB. The latest full
production build woke the configured API, generated a sitemap for 11 stores and
83 products, and prerendered 108 routes. The catalog-generation gate passes.
All 29 CI browser E2E tests pass, including the 10 accessibility/mobile zoom
checks. Safari and installed-PWA zoom behavior still needs a real iPhone check.

Workstream 6 progress (Oct 16): all 20 existing AssistantWidget and support
interaction tests pass. Product/Store Cloudinary test mocks now include
`cloudinarySrcSet`; both suites pass (36 tests). A full run passed all 1,380
unit tests, including the three SSR tests whose loopback `EACCES` errors had
appeared in an earlier run. The Product page is split into a typed view,
focused gallery, details, purchase and overlay components, plus query,
presentation and cart-action hooks; its 21 tests pass. The EVM
wallet module now separates provider discovery, connection and balance checks
from transfer and atomic-batch handling, while preserving the existing public
exports; 43 EVM wallet/payment-flow tests pass after that split. Typecheck,
lint, file-size, complexity and type-suppression checks pass for these changes.
Workstream 6 remains in progress: other oversized source modules remain in
`file-size-baseline.json`. Safari and installed-PWA checks still require a
real iPhone. The deploy build reached the external API wake step after both
bundles built, then could not reach the configured API. A Playwright attempt
emitted web-server startup logs but no test results before it was stopped.

Workstream 6 progress (Oct 16, continued): `OrdersList.jsx` now delegates its
filters, order table and collection/scanner panel to focused components, with
row formatting in `ordersListUtils.js`. `CategoriesManager.jsx` delegates the
area-aware list, item row, composer and add/image-edit draft logic to focused
modules. The category and order focused suites, typecheck and lint pass; the
complexity baseline no longer includes the extracted `EntitySection` function.
Workstream 6 remains open for the other oversized files and the real-device
checks listed above.

Workstream 6 progress (Oct 16, continued): the What is WRHSE page now composes
separate intro, assistant, merchant and fulfilment sections. Its discovery,
ticket, order and home-screen illustrations and their explanatory copy live in
focused modules. IVANA's settlement, API-key and scan illustrations are also
separate modules, with descriptive content kept in its own module. Existing
CSS class names and page order are preserved. The 12 static-page tests,
typecheck and lint pass; the file-size, complexity and type-suppression
baselines each shrank by three entries. Workstream 6 remains in progress; the
remaining oversized files are listed in `file-size-baseline.json`.

Workstreams 6–7 progress update (Oct 16): the remaining oversized production
modules were decomposed: Store Map, product catalog fields, donation steps,
Profile and team panels, store setup gates, IVANA content, themed card art and
EVM payment recovery. The no-key Store Setup path is covered by its journey
test. Public EVM type and progress-stage exports remain compatible. The
11-file size baseline now contains only intentionally cohesive oversized test
suites; the production modules are no longer in it. Focused extraction tests
pass (54 tests), and the mobile assistant focus/zoom Playwright case passes.
This completes the file-size part of workstream 6, but not its complexity
acceptance: the tracked complexity baseline still contains production functions
over 150 lines. Full lint, typecheck, style lint, file-size, complexity,
type-suppression and security-header checks pass against their current
shrink-only baselines. The complete unit suite passes: 1,380 tests across 205
files. The accessibility Playwright batch passes all 10 tests, including the
assistant mobile focus/zoom test; reduced-motion mode makes the axe scan
evaluate settled page colors instead of reveal-transition frames.

Payment and coverage continuation (Oct 16): publication and advertising fees
now render their shared wallet/scan checkout through
`FeePaymentCheckoutShell.tsx`; fee-specific summaries and success states remain
with their respective flows. Donation and intent-based fee payment also share
the transaction-build request and response validation in
`src/lib/checkout/buildPaymentTransaction.ts`, while retaining their distinct
checkout credentials, recovery rules, and order recording. Characterization,
shell, helper, and payment-flow tests pass. The shared fee UI has a dedicated
coverage floor, the transaction helper is covered by the checkout floor, and
the full suite passes (1,393 tests across 208 files).

CI browser verification (Oct 16): the full 29-test Playwright suite passes in
CI mode. The area-heading assertion now reflects its current 30px computed
mobile size. Store-editor checks wait for the lazy editor and category panels
to finish their first cold-server load before asserting visible content.

Local CI verification (Oct 17): all 14 workflow gates passed, including 1,393
unit tests across 208 files, coverage (84.3% statements, 77.31% branches,
82.77% functions, 86.26% lines), both production builds, all 29 Playwright
tests and `audit:ci`. This run used Node 24.11.1; the hosted workflow specifies
Node 22, so it does not replace a Node 22 or GitHub Actions run. The working
tree was clean at `938bfb6` (`main` matched `origin/main`).

Workstream 5 progress (Oct 17): `useStoreSetupData.js` is now the strictly
typed `useStoreSetupData.ts`; its unused `@ts-nocheck` baseline entry was
removed. Three focused tests cover saved-session loading, onboarding profile
and category loading, and the missing-tenant disabled state. Typecheck, focused
tests, lint, suppression and file-size checks pass. The typecheck baseline is
now 172 entries after also converting the product-form reference/product hooks,
orders query hook, product-list query hook, and category entity draft hook to
TypeScript. The existing product-form, product-list, order-list, store-profile
and area/category tests pass (69 focused tests in that grouped run). Full lint, typecheck,
suppression and complexity checks pass. The full coverage run passes all 1,396
tests across 209 files at 84.35% statements, 77.33% branches, 82.89% functions
and 86.31% lines; the rest of the conversion list remains open.

Workstream 5 progress (Oct 17, continued): strict TypeScript replaced
`@ts-nocheck` in the contact and report API wrappers, donation dialog, legal
layout, manifest hook, merchant route prefetcher, JSON-LD hook, and assistant
API. Assistant reply/context types now come from the API contract instead of
casts in the widget. ErrorBoundary is also strictly typed. Their existing
focused suites pass (88 tests across the API, assistant, donation, legal,
manifest, safety-net and product checks); typecheck, lint, file-size and
complexity gates pass. The typecheck suppression baseline is 163 files. The
shared fee-dialog characterization suites also pass (32 tests); these and the
payment-hook consolidations are already present on main.

Workstreams 5–6 progress (Oct 17, continued): the Contact page now has a typed
form contract and a separate fields component. Its five behavior tests and the
typecheck pass; this removes its legacy unchecked-file entry and its 154-line
component warning. The complexity baseline is down to 60 warnings, including
34 production functions over the 150-line limit.

Workstream 5 progress (Oct 17, continued): `useDocumentMeta` and the shared
`ConfirmDialog` are now strict TypeScript. Two new confirmation-dialog tests
cover the closed and busy states; the existing Contact and safety-net suites
also pass. The unchecked-file baseline is now 161 entries.

Current local CI verification (Oct 17): lint, style lint, typecheck, unchecked
source guard, file-size and complexity guards, security-header check, Prettier
on the changed files, client and SSR builds, bundle-size guard, and dependency
audit all pass. Coverage passes all 1,398 tests across 210 files (84.34%
statements, 77.33% branches, 82.86% functions, 86.31% lines). The full 29-test
Chromium E2E suite passes, including Contact accessibility and checkout flows.
This does not replace GitHub Actions, which remains blocked by the repository
billing state, or iPhone Safari/installed-PWA verification.

## Follow-up status

### Deferred by user direction

These items remain recorded for later and are outside the active implementation
sequence. Revisit them after the required refactor and accessibility workstreams
are complete, unless product or operations needs bring one forward sooner.

- **Whole-repo Prettier pass:** keep formatting changes out of the active
  refactor diffs; run as one isolated commit when no other PRs are open.
- **Web Vitals reporting and alerting:** add LCP, INP and CLS reporting to
  Sentry, then set the INP dashboard alert after the reporting is deployed.
- **Lighthouse CI:** add route-level performance and accessibility budgets after
  the current component and accessibility work settles.
- **Visual regression screenshots:** add Playwright baselines for home, cart,
  wallet and store-editor viewports after the UI refactors settle.
- **i18n and Storybook:** product-driven follow-ups; start with checkout/auth
  strings and the shared dialog/payment components when those needs arise.
- **Repository cleanup:** move `audit/2026-10-14/` and `BusinessDocs/` out of
  the app repository during a dedicated hygiene change.
- **Parallel CI jobs:** revisit job splitting and cache sharing once GitHub
  Actions billing is available again; local checks continue to run meanwhile.

### Completed on the type-and-contrast branch

- The extracted cart, ticket, product, message and store-profile hooks and
  helpers are TypeScript with typed option contracts; the product-list and
  message action hooks are split into focused hooks.
- Colour-contrast failures on every public page are fixed with tokens
  (`--color-ink-muted`, `--color-brand-blue`). The assistant no longer changes
  the viewport scale, and the axe exception list is empty.
- Coverage floors exist for `useWalletConnection.ts` and `mwaBridge.ts`.

### Completed in workstream 6

- Analytics already uses a data hook, chart cards and filter bar.
- `AssistantWidget.tsx` delegates account-scoped assistant replies and live
  support behavior to typed modules. Product results, composer/scanner and panel
  rendering are separate typed components. The 494-line widget function and
  192-line panel function warnings, file-size entry and both unchecked-file
  entries were removed. The existing assistant/support interaction suite
  remains green.
- `Product.jsx` delegates data loading, product availability/SEO effects,
  cart validation and listing presentation to typed modules. Its entry was
  removed from the file-size and complexity baselines after the 21 focused
  Product tests passed.
- `evmWallet.ts` retains the existing exports while provider discovery,
  connection and balance checks move to `evmWalletProvider.ts`. The focused
  wallet and payment-flow suites pass (43 tests), and the old oversized-file
  baseline entry was removed.

### Still required

- Workstream 5: reduce the typecheck baseline from its current 161 entries;
  the plan's completion criterion is an empty baseline or explicit conversion
  tickets for every remaining entry.
- Workstream 6: remove the remaining 34 production entries from
  `complexity-baseline.json` so production functions meet the 150-line limit.
- Run the assistant focus and pinch-zoom check in Safari and the installed PWA
  on a real iPhone. The Chromium mobile viewport check passes, but it cannot
  verify iOS Safari or installed-PWA behavior.
- The file-size guard still prevents the 11 intentionally cohesive test suites
  in the root `file-size-baseline.json` from growing; no production file
  remains in that baseline.
- Workstream 8 platform/process tasks remain unfinished or intentionally
  deferred as listed above. GitHub Actions cannot be verified until its
  external billing block is resolved.
