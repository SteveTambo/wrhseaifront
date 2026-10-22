# Stack audit fixes (2026-10-22)

Goal: fix the bugs found in the 2026-10-22 audit of the storefront, API and
IVANA. Hackathon freeze applies: only fixes that improve behaviour, no change
to the IVANA payment contract, the OpenAPI surface or the schema.

## Principles

- Every change is backward compatible across one release; no new routes,
  no removed fields, no migrations.
- Payments behaviour stays identical on the success path.
- Left alone on purpose: merchant account deletion purging paid orders
  (documented design), legacy v1 intents, the v2 EVM alias, signed-request
  body hashing (these change contracts).

## Streams (owned paths are disjoint because the repos are)

| Stream     | Repo                            | Fixes                                                                                                                                                                                                                                                                |
| ---------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IVANA      | `C:\Projects\ivanaservertenant` | loyalty double pay; verify-payment idempotent after success; IP limiter before tenant key lookup on payment-intents routes; requestLog skips 429/unknown intents; paymentAlerts orderBy; JSON error status; lineItems whitelist; idempotency key returns dead intent |
| API        | `C:\merchantwrhse\wrhseapi`     | cinema hold cap and faster release; payment limiter IP ceiling; Agent Pro replay fail-closed; multichain error mapping; webhook skips global limiter; missing-body 400s; https-only logo/banner URL; refund signature uniqueness check without schema change         |
| Storefront | `C:\merchantwrhse\wrhseclient`  | EVM confirm timeout; checkout drawer timer; read-receipt retry; stale chain list; native link catch; wallet connect race; hard-coded English to i18n                                                                                                                 |

## Coordinator steps

Review diffs, run each repo's checks, commit own hunks, push IVANA, then API,
then storefront. Record the rules in the stack docs and run `npm run codedocs`.
