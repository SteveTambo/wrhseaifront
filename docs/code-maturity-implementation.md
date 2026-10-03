# Code maturity implementation

Baseline: 2026-10-03. Preserve existing routes, API payloads and payment methods.

## Execution plan

1. Isolate private query caches by account; cancel/remove them on logout or account replacement. Reject stale background credential updates.
2. Persist the signed transaction signature before broadcasting. Reconcile uncertain sends without obtaining a new signature. Cover failures before and after broadcast.
3. Reuse product-creation idempotency keys for identical payloads after lost responses; rotate only for changed payloads or definitive validation rejection.
4. Make checkout browser fixtures complete and hermetic. Require payment success, recorded order and cleared cart. Add interrupted-payment coverage.
5. Extend linting to TypeScript, server, Worker and scripts. Incrementally check critical helpers and prevent new TypeScript suppressions. Review dependency advisories without unsafe downgrades.
6. Configure Express proxy trust explicitly; amortize limiter expiry sweeps. Add release identifiers and correlated Worker failures. Update security/operations documentation to match the implementation.
7. Validate focused regressions, unit coverage, all browser tests, production builds, headers, bundle and audit gates. Document externally dependent checks.

## Validation results

Local implementation and validation completed on 2026-10-03. No publishing or live payment was performed.

| Check                                                             | Result                                                                                                                     |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Clean `npm ci`                                                    | Passed; dependency mitigation installed and verified automatically                                                         |
| Lint, TypeScript, styles and suppression gate                     | Passed; 203 legacy unchecked files remain in the baseline, with no new suppressions                                        |
| Full unit coverage                                                | 112 files and 732 tests passed; lines/statements 77.70%, branches 80.14%, functions 71.59%; all existing thresholds passed |
| Product-list regressions after the final compatibility adjustment | 19 tests passed, including the account-scoped unfiltered sharing cache                                                     |
| Standard `npm run test:e2e`                                       | All 11 Chromium tests passed with the configured two workers                                                               |
| Full production `npm run build`                                   | Client, service worker and SSR built; sitemap and 17 prerendered routes generated                                          |
| Wrangler Worker packaging                                         | `deploy --dry-run` passed; no deployment performed                                                                         |
| Catalog, security headers and bundle gates                        | Passed; 1 store, 3 products; JS 3.08 MB, CSS 359.5 KB, largest JS 482.5 KB                                                 |
| Default-build public source maps                                  | None in `dist/assets`                                                                                                      |
| Dependency audit gate                                             | Passed with verified local `braces` mitigation and existing advisory exceptions; raw audit still reports 32 entries        |

The browser suite also repairs a stale newsletter endpoint fixture and accounts for the existing desktop rem scale while retaining the mobile 44px minimum. Unit and browser concurrency are capped at two workers to avoid oversubscribing small hosts. Formatting and whitespace are checked on changed files.

## Changes and remaining maturity work

The implementation preserves API payloads and routes. Private query prefixes remain compatible with existing invalidations. Public caches survive logout. Definitive payment rejection remains retryable, while transport uncertainty reconciles the signed signature. Product creation retains its key across unchanged retries within the same mounted form.

Linting includes TypeScript, server, Worker, scripts and browser tests. Critical storage/RPC/rate-limit helpers have checking enabled; the suppression baseline prevents additional unchecked files. Existing legacy suppressions still need a staged migration.

The `braces` advisory has a verified local depth mitigation and an owner/review date, because no upstream patched version is available at this implementation date. Other existing advisory exceptions remain visible in the audit report. Major tooling and Solana upgrades require their own integration pass.

External checks remain: real-wallet checkout, Android/MWA handoff, backend durable settlement/order recovery, production proxy configuration and distributed rate limiting across Worker isolates. Browser mocks cannot establish those boundaries. Interrupted payments retain local protection only while session storage survives; full receipt restoration across a closed browser session remains backend/integration work.
