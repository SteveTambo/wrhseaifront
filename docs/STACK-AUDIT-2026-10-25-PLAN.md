# Stack audit (2026-10-25)

Goal: find real bugs across the whole stack (storefront, API, IVANA, IVANA
dashboard, BigB). This pass is **report only**: streams edit nothing. The
coordinator verifies each finding in code, then fixes the confirmed ones.

## Principles

- Build on the 2026-10-22 audit (`STACK-AUDIT-FIXES-PLAN.md`); do not re-report
  what it already fixed or left alone on purpose.
- A finding needs a file:line, a concrete failing input or state, and the
  wrong outcome. No style nits, no speculation.
- Devnet only, non-custodial, no buyer order history, Neon compute budgets and
  the hackathon-freeze lift (2026-10-22) apply when judging a finding.

## Streams (read-only, repos are disjoint)

| Stream           | Repo                                                                        | Focus                                                                                                  |
| ---------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Storefront       | `C:\merchantwrhse\wrhseclient`                                              | checkout/payment hooks, cart, auth, merchant workspace, Worker/SSR, hydration, i18n                    |
| API              | `C:\merchantwrhse\wrhseapi`                                                 | orders/settlement, tickets/cinema, fees, auth/accounts, tenant scoping, authz, validation, rate limits |
| IVANA            | `C:\Projects\ivanaservertenant`                                             | intents, verification, webhook/feed, EVM, reconcile, tenant auth                                       |
| Dashboard + BigB | `C:\DASHBOARDIVANA\ivanaueyetenantdashboard`, `C:\merchantwrhse\wrhseadmin` | auth gating, API calls, error handling, env leaks                                                      |

## Coordinator steps

Verify findings, cross-check the three-repo contract seams (WRHSE to IVANA
payment calls, settlement feed), fix confirmed bugs, run each repo's checks,
commit own hunks, push IVANA, API, then storefront.
