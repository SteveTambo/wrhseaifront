# Escrow scan-release implementation plan

This file is superseded by
[ESCROW-PAYMENTS-IMPLEMENTATION.md](ESCROW-PAYMENTS-IMPLEMENTATION.md).

That plan is the single escrow payments implementation. It includes
scan-released USDC, Solana as the primary chain, Arc in parallel, storefront
safety work, and Solana order receipts. It does not mint tickets on chain.
Admission and release both use the existing ticket and collection QR.

## CI and release gates

CI sources are listed in [docs/WRHSE-WORKFLOWS.md](docs/WRHSE-WORKFLOWS.md).
A green GitHub run is not a production deploy. Each repository below must
stay green on the escrow change, including new files. Ratchets only move
up. A new file starts inside the current size and complexity limits.

### Storefront `C:\merchantwrhse\wrhseclient`

GitHub CI runs on pull requests and on pushes to `main`, on Node 22. A
docs-only push is skipped. The workflow checks:

- API contract: `check:country-parity` and `openapi:types:client:check`
  against the API repository
- `lint`, `lint:styles`, and Prettier on changed files in a pull request
- `check:i18n`
- `typecheck` and `check:type-suppressions`
- `check:file-size` and `check:complexity`
- client build, SSR build, `check:security-headers`, and `check:bundle`
- `test:coverage`, with floors of 87% lines, 80% branches, and 76%
  functions, and higher floors for `src/lib`, `src/redux`, and
  `src/pages/StoreSetup`
- Playwright end-to-end tests, Lighthouse, and `audit:ci`

`npm run deploy` is the fallback release. It runs lint, typecheck,
type-suppressions, styles, translations, coverage, audit, build, catalog
generation, security headers, and bundle size. It does not currently run
`check:file-size` or `check:complexity`. Storefront safety work adds those
two ratchets to that deploy gate. Escrow checkout files stay inside the
existing ratchets. New checkout copy goes through `check:i18n` for English,
Portuguese, Swahili, French, and German.

### WRHSE API `C:\merchantwrhse\wrhseapi`

CI runs lint, `format:check`, `typecheck`, `openapi:check`,
`openapi:types:check`, `typecheck:tests`, `typecheck:strict`,
`check:controller-complexity`, and `typecheck:checkout`. Coverage must stay
at or above 94% lines, 86% branches, and 96% functions. CI also runs
country parity against the storefront, database lifecycle tests, and
`audit:ci`.

Escrow order fields and scan routes update `docs/openapi.json` and the
generated types in the same change. Checkout and settlement modules stay
inside `typecheck:checkout` and the controller complexity baseline. Ticket
and collect lifecycle tests cover the release job and the redacted logs.

### WRHSE admin `C:\merchantwrhse\wrhseadmin`

CI runs lint, `audit:all`, `format:check`, `typecheck`, `test:coverage`,
Playwright accessibility smoke tests, and `build:assets`. `prebuild` runs
`release:check`, so the Cloudflare build must use `npm run build`. Payment
resolution changes include tests for held escrow and a stuck release.

### IVANA server `C:\Projects\ivanaservertenant`

CI builds and typechecks the TypeScript server, lints, validates the Prisma
schema, runs coverage, and checks that migrations match `schema.prisma`.
The EVM job builds the engine, compiles contracts, and runs the EVM tests.
`ArcPaymentEscrow.sol` is added to that compile step. A Solana program adds
its own build and test job before the Solana flag can turn on.

`npm run payment:gate` is the coordinated payment release check. It builds
and tests the EVM engine, compiles contracts, and runs the payment server,
WRHSE API, and Cradle API tests. It must be green before the coordinated
escrow release. The scheduled dependency audit stays current.

### Checkout SDKs

`C:\Projects\ivana-checkout-sdk` CI tests on Node 20, 22, and 24, runs
coverage on Node 24, audits production dependencies, and checks the package
with `npm pack --dry-run`, publint, and arethetypeswrong.

`C:\Projects\ivana-evm-checkout-sdk` has no GitHub workflow in the local
repository. Its release gate is `npm run test:coverage`, with floors of 90%
lines, 75% branches, and 90% functions. Escrow payment-mode tests stay
inside those floors before the package is published.

### Buyer MCPs

`C:\merchantwrhse\wrhsebuyermcp` and `C:\merchantwrhse\wrhsearcbuyermcp`
have no GitHub workflow in the local repositories. Each package runs
`typecheck` and `npm test` before publish. Escrow `fund`, approval, and
recovery tests are part of that test run. The storefront setup copy names
the published package version after those checks pass.

### IVANA dashboard `C:\DASHBOARDIVANA\ivanaueyetenantdashboard`

The local repository has no GitHub workflow. The release checks are `lint`,
`check:i18n`, `test:coverage`, and `npm run build`, which runs `tsc` and
then the Vite build. New held, released, refunded, and timed-out labels are
added in English, French, and German and checked by `check:i18n`.

### Release rule

Apply each database migration before the service that reads it. Keep
`payment:gate`, the API CI checks, and the storefront CI checks green
before enabling an escrow flag. A passing unit test does not replace these
repository gates.
