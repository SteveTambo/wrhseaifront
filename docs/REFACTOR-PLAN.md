# Large-component refactor

Status: implementation is complete in the client workspace. The extractions
preserve the public component and payment-hook contracts while moving checkout,
merchant-page and navigation concerns into focused modules. CI-compatible
checks and both production bundles pass locally. The sandbox blocks loopback
connections needed by three SSR coverage tests and the browser E2E runner, so
those checks must be confirmed by GitHub Actions after push.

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
navbar suites. The complete coverage run passed 1,285 tests; three SSR tests
could not open localhost sockets in this sandbox. Browser E2E likewise could
not reach its local Vite server. The workflow runs both checks on GitHub and
remains the final confirmation for those environment-dependent tests.
