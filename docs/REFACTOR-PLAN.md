# Large-component refactor

Status: workstreams 1–5 are complete. Workstream 7's code and automated
accessibility checks are complete, with real-iPhone verification still required.
Workstreams 6 and 8 still have required items. Optional platform and product
work is recorded in the deferred list below.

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

### Still required

- Complete workstream 6 file splits and shrink-only file-size/complexity
  baselines.
- Verify assistant input focus and pinch zoom in Safari and the installed PWA
  on a real iPhone.
- Complete required platform/process checks, validate public build-time env
  values, and review `CODEDOCS.md`, `docs/CODE-SPEC.md` and
  `docs/ARCHITECTURE.md` against the final code.
- Run the full local gate. Confirm GitHub Actions after the billing block is
  resolved; hosted CI cannot be claimed green until then.
