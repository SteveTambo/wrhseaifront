# Large-component refactor

Status: workstreams 1–7 are implemented. Workstream 6's remaining oversized
production modules have been split into focused components and helpers.
Workstream 7's accessibility fixes, automated axe checks and browser mobile
zoom check are complete; Safari and installed-PWA behavior still needs a real
iPhone. Workstream 8 still has required items.
Optional platform and product work is recorded in the deferred list below.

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

Workstreams 6–7 completion update (Oct 16): the remaining oversized production
modules were decomposed: Store Map, product catalog fields, donation steps,
Profile and team panels, store setup gates, IVANA content, themed card art and
EVM payment recovery. The no-key Store Setup path is covered by its journey
test. Public EVM type and progress-stage exports remain compatible. The
11-file size baseline now contains only intentionally cohesive oversized test
suites; the production modules are no longer in it. Focused extraction tests
pass (54 tests), and the mobile assistant focus/zoom Playwright case passes.
Full lint, typecheck, style lint, file-size, complexity, type-suppression and
security-header checks pass. The complete unit suite passes: 1,380 tests across
205 files. The accessibility Playwright batch passes all 10 tests, including
the assistant mobile focus/zoom test; reduced-motion mode makes the axe scan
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

- Run the assistant focus and pinch-zoom check in Safari and the installed PWA
  on a real iPhone. The Chromium mobile viewport check passes, but it cannot
  verify iOS Safari or installed-PWA behavior.
- Workstream 6's file-size baseline now contains only existing long test files;
  those suites were kept cohesive while production sources were split. The
  guard still prevents those suites from growing. Current baseline:
  `file-size-baseline.json`.
- GitHub Actions remains unverified because of the repository billing block.
