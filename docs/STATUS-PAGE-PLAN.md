# Status page: implementation plan

Date: 2026-10-20. Repos: `ivanaservertenant` (IVANA), `wrhseapi`, `wrhseclient`.
Additive only (hackathon freeze): no existing route, schema or behaviour changes.

## Goal

A **Status** tab in the desktop navbar, right after Contact (hidden on mobile), opening `/status`:
a screen in the style of the What-is-WRHSE / What-is-IVANA pages that shows the **critical
backend problems that would hurt performance or block payments**, for the IVANA payments
service and the WRHSE API, reported by the services themselves when the problem happens.

## Principles

1. **Lightweight.** No database query, no outbound call per page view beyond one cached
   fetch. Incidents live in a small in-memory list in each service (max 20, a few KB).
   The status endpoints are cached for 15 seconds and rate limited. The client fetches
   only on the Status page (once, then every 60 seconds while the tab is visible).
   Nothing is fetched from the navbar or any other page, so no other page gets heavier.
2. **Nothing sensitive can leak, by construction.** Services record an incident by
   **code only**, from a closed catalogue defined in each service. There is no free-text
   field, so an error message, stack, key, address, URL, hostname, tenant or user can never
   reach the public output. The public text comes from the catalogue.
   WRHSE re-validates what it gets from IVANA against its own copy of IVANA's catalogue and
   ignores any unknown code or field.
3. **Plain language.** Each catalogue entry has a short, general sentence a non-technical
   visitor understands ("Payments are running slowly or may fail. Our team is on it.").
4. **Push, not poll.** Incidents are raised at the moment the service hits the problem
   (a health check failing, an upstream call failing, a worker stalling, a crash restart)
   and cleared when it recovers or after 10 quiet minutes.
5. **No new servers or load for developers.** Tests only; one dev server at the end.

## Contract (all three streams build to this)

`GET /status/public` on IVANA and `GET /status` on the WRHSE API (both public, no auth,
no cookies, `Cache-Control: public, max-age=15`):

```jsonc
// IVANA /status/public
{ "generatedAt": "ISO", "state": "operational|degraded|outage", "incidents": [Incident] }

// WRHSE /status
{
  "generatedAt": "ISO",
  "wrhse": { "state": "operational|degraded|outage", "incidents": [Incident] },
  "ivana": { "state": "operational|degraded|outage|unknown", "incidents": [Incident] }
}

// Incident
{
  "code": "DATABASE_UNAVAILABLE",          // from the catalogue
  "severity": "degraded|outage",
  "message": "plain sentence from the catalogue",
  "since": "ISO", "lastSeen": "ISO",
  "count": 3,                               // times it triggered, capped at 999
  "resolvedAt": null                        // ISO once recovered; kept 1 hour then dropped
}
```

`unknown` for IVANA means the WRHSE API could not reach IVANA's status route (shown as
"Cannot check right now", not as an outage by itself; reaching IVANA failing during a
payment is separately recorded as `PAYMENTS_SERVICE_UNREACHABLE`).

State rule: `outage` if any unresolved incident has severity `outage`; else `degraded` if
any unresolved incident exists; else `operational`. An incident with no new trigger for
10 minutes counts as resolved (`resolvedAt` set lazily when read).

### Catalogue (code: severity, message)

IVANA (`ivanaservertenant/lib/statusIncidents.js`):

| Code                         | Severity | Message                                                                          |
| ---------------------------- | -------- | -------------------------------------------------------------------------------- |
| `DATABASE_UNAVAILABLE`       | outage   | Payments cannot be recorded right now because the database is not responding.    |
| `SOLANA_NETWORK_SLOW`        | degraded | The Solana network is responding slowly, so payments may take longer to confirm. |
| `SOLANA_NETWORK_UNAVAILABLE` | outage   | We cannot reach the Solana network, so new payments cannot be confirmed.         |
| `EVM_GATEWAY_UNAVAILABLE`    | degraded | Base and Polygon payments are temporarily unavailable.                           |
| `SETTLEMENT_DELAYED`         | degraded | Some completed payments are taking longer than usual to settle.                  |
| `RECONCILIATION_STALLED`     | degraded | Background payment checks are behind schedule.                                   |
| `SERVICE_RESTARTED`          | degraded | The payments service restarted after an unexpected error and is recovering.      |

WRHSE API (`wrhseapi/lib/statusIncidents.ts`):

| Code                           | Severity | Message                                                                                      |
| ------------------------------ | -------- | -------------------------------------------------------------------------------------------- |
| `DATABASE_UNAVAILABLE`         | outage   | The marketplace database is not responding, so orders and listings may fail.                 |
| `PAYMENTS_SERVICE_UNREACHABLE` | outage   | We cannot reach the payments service, so checkout is unavailable.                            |
| `PAYMENTS_SERVICE_SLOW`        | degraded | The payments service is slow to respond, so checkout may be delayed.                         |
| `SETTLEMENT_NOT_APPLYING`      | degraded | Some paid orders are not being confirmed yet. They will be retried.                          |
| `CHECKOUT_HOLDS_STALLED`       | degraded | Cleanup of unfinished checkouts is delayed, so some seats or items may stay reserved longer. |
| `EMAIL_DELIVERY_FAILING`       | degraded | Emails (receipts and sign-in codes) may be delayed.                                          |
| `SERVICE_RESTARTED`            | degraded | The API restarted after an unexpected error and is recovering.                               |

## Streams (one agent each, disjoint files)

| Stream       | Repo                            | Owns                                                                                                                                                                                                                                                                                                                                                                                 | Done when                                                                                                                                      |
| ------------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| A. IVANA     | `C:\Projects\ivanaservertenant` | `lib/statusIncidents.js` (recorder + catalogue + snapshot), `routes/status.js` (public route), hook calls at existing failure points (health/ready checks, Solana RPC + EVM gateway wrappers, reconcile and settlement alert paths, crash handler/shutdown), tests                                                                                                                   | `GET /status/public` matches the contract; hooks record by code only; unit tests; existing suite green                                         |
| B. WRHSE API | `C:\merchantwrhse\wrhseapi`     | `lib/statusIncidents.ts`, `lib/ivanaStatus.ts` (cached, timeout-bound fetch of IVANA's route, re-validated), `routes/status.route.ts`, hooks at the existing failure points (`makeDbHealth` callbacks, payments proxy failures in `createPaymentIntent`, tenant resolver, settlement `PermanentSettlementError`, cinema reconcile, fatal handler, mail sender), OpenAPI entry, tests | `GET /status` matches the contract; rate limited; no DB access; tests; full suite green                                                        |
| C. Client    | `C:\merchantwrhse\wrhseclient`  | `src/pages/Status/*`, `src/api/statusApi.ts`, nav item in `DesktopNavLinks.tsx` (not in the mobile menu), route in `routesConfig.tsx`/`serverRoutesConfig.jsx`, i18n (en + pt-BR, incident text keyed by code with the API message as fallback), SEO meta (`noindex`), tests                                                                                                         | Page renders all states with the What-is graphics and animations; fetches only on this page; typecheck, lint, stylelint, i18n and vitest green |

## Coordinator steps

1. Review each stream's diff; run each repo's full checks.
2. Commit only this work's hunks and push to main in each repo, **IVANA first, then the API,
   then the client** (each auto-deploys; the page copes with an older IVANA or API by showing
   "Cannot check right now").
3. One dev server for a visual check (desktop widths; mobile must not show the tab).
4. Record the rule in the stack docs, regenerate `CODEDOCS.md`, add the hackathon row.
