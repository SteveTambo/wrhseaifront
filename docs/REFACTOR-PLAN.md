# Large-component refactor

Status: workstreams 1–5 are complete. Workstream 6 is in progress: the Analytics,
AssistantWidget and Product splits are complete. The three largest remaining
What is IVANA / What is WRHSE files are now split into focused page sections,
graphics and copy modules; other listed large files remain.
Workstream 7's code and automated accessibility checks are complete, with
real-iPhone verification still required. Workstream 8 still has required items.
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

The following local checks passed after the extraction:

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

Focused tests passed, including the payment, cart, store editor, ticket and
navbar suites. In the latest local run, all 1,361 executed unit tests passed,
but the complete coverage command exited before reporting coverage because
Vite hit a Windows `realpath` error while collecting `auditReport.test.js`;
that file passed when rerun directly. The accessibility and cinema Playwright
suite passed all 14 tests, and the production build and bundle check passed.
Safari and installed-PWA zoom behavior still needs a real iPhone check.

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

- Split the remaining workstream 6 files recorded in
  `file-size-baseline.json`, keeping each under 400 lines and removing fixed
  files/functions from the shrink-only baselines. Orders and Categories are now
  below that limit and removed from the outstanding file-size entries.
- Verify assistant input focus and pinch zoom in Safari and the installed PWA
  on a real iPhone.
- Complete required platform/process checks, validate public build-time env
  values, and review `CODEDOCS.md`, `docs/CODE-SPEC.md` and
  `docs/ARCHITECTURE.md` against the final code.
- Run the full local gate. Confirm GitHub Actions after the billing block is
  resolved; hosted CI cannot be claimed green until then.
