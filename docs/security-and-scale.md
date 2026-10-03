# Security and scale posture

## CSRF

The API session cookie is `HttpOnly`, `Secure` on HTTPS, and `SameSite=None` on HTTPS because the deployed storefront and API use different registrable domains. `SameSite=Lax` is used only for local HTTP. State-changing API routes accept JSON and credentialed browser requests only from exact configured CORS origins. A cross-site HTML form cannot send a credentialed JSON request, so the backend uses exact CORS plus JSON-only mutations as its current CSRF control. There is no anti-CSRF token today.

If the API ever accepts form-encoded mutations, broadens CORS, or embeds state-changing flows in third-party frames, add a double-submit CSRF token before release. The source of truth is `wrhseapi/controllers/auth.controller.js`, `wrhseapi/lib/corsOrigins.js`, and `wrhseapi/SECURITY-HARDENING.md`.

## Worker rate limiting

The current Worker limiter is intentionally per-isolate. It protects one isolate from SSR and manifest floods but does not form a global abuse boundary. Payment routes are protected by the payments backend separately.

Expiry sweeps run at most once per second during ordinary traffic; capacity pressure also triggers an expiry sweep before rejecting a new key. Express defaults to no proxy trust. Set `TRUST_PROXY` to the actual proxy subnet list (for example, `loopback` only when a local reverse proxy terminates HTTPS), and ensure the proxy overwrites forwarding headers. Universal trust is rejected. Confirm the client address and HTTPS detection behind the intended deployment proxy before release.

Before scaling Worker traffic where coordinated abuse is plausible, replace the Worker call sites with a Durable Object keyed by a privacy-preserving IP hash and route class (`manifest`/`ssr`). A Durable Object is preferred over KV for strict counters because its single-object execution gives atomic increments and deterministic windows. Keep the current bounded in-memory limiter as a local fallback for self-hosted Express.

The migration needs a new `wrangler.jsonc` Durable Object binding, a migration tag, a Worker adapter with the existing `{ allowed, remaining, retryAfterSeconds }` result, privacy-retention policy for the key material, and load tests that cover concurrent isolates. Do not use raw client IPs as persistent storage keys.

## CSP and outbound connections

`style-src 'unsafe-inline'` remains necessary for the current MUI/Emotion runtime styling. A nonce or hash policy requires a coordinated SSR and client Emotion-cache change, plus a wallet and Cloudinary validation pass; track it as a dedicated security migration.

`connect-src` already lists explicit API, payments, Alchemy, Cloudinary, Sentry and analytics origins. Keep `src/lib/securityHeaders.js` and `public/_headers` synchronized when changing these hosts; `npm run check:security-headers` verifies that synchronization. Validate browser checkout and uploads under the production CSP when changing endpoints.

## Upgrade and E2E backlog

Vite 6, Vitest 2, ESLint 9 flat-config and React 18 are currently installed. Future major upgrades and Solana buffer-layout changes remain separate migrations. Each migration needs its own lockfile update, full audit review, Android/Capacitor smoke test, wallet-sign checkout test, MWA bridge test, and production build comparison.

Playwright is installed and runs in CI and the deployment gate. Browser fixtures cover public routes, sign-in, catalog interactions and checkout. Checkout requires a successful receipt, recorded order and empty cart, including a lost broadcast response with exactly one send. These fixtures validate frontend behavior; a non-production payment service and real-wallet/Android MWA smoke pass are still required for integration releases.

## Dependency advisory mitigation

`braces@3.0.3` has no upstream fix for GHSA-vfj7-8cjw-p6xm at this implementation date. `scripts/patch-braces.mjs` applies a local depth bound to parsing and recursive compile/expand/stringify walkers during `npm ci`/`npm install`. The audit gate verifies the exact patch and exercises malicious inputs and ASTs before accepting this advisory. Unexpected package versions or source changes fail the gate. Raw `npm audit` continues to report the upstream advisory.

Owner: frontend maintainers. Review by 2026-11-03 and replace the mitigation with an upstream fixed release when available. Do not install with `--ignore-scripts` unless `npm run patch:dependencies` runs before linting/building. Review the other documented advisory exceptions in `scripts/audit-gate.mjs`; a passing gate does not mean there are no advisories.

## Session and payment recovery

Private query keys include the account ID. Logout/account replacement cancels and removes private caches while retaining public catalog data. Background profile updates require the same account ID still to be active.

Payment recovery saves the embedded signed signature before broadcasting, then reconciles that signature after an uncertain response. Only definitive preflight rejection permits clearing it before chain/service expiry checks. Pending records use session storage: clearing that storage or closing the browser session removes local recovery state. Durable settlement, order creation and receipt retrieval must remain the backend's responsibility; validate those consumers separately. Product creation reuses its key for an unchanged payload after transport/server errors while the form remains mounted.

## Diagnostics

Frontend Sentry events include `VITE_RELEASE`, falling back to CI's commit SHA or local Git HEAD. Source maps are disabled by default. Set `VITE_SENTRY_SOURCEMAPS=true` only in a private artifact build, upload maps to Sentry under the identical release, then remove `.map` files before publishing static assets. Hidden maps alone do not make publicly deployed map files private.

Worker failures produce structured `worker_request_failed` events containing a request ID, route class, method and error type. The response exposes the matching `X-Request-Id` for support correlation. Logs omit raw URLs, client IPs, wallet identifiers and ticket data. Monitor failure counts by route class and use deployment/release metadata when diagnosing regressions.

TypeScript linting now covers `.ts`/`.tsx`, and linting also includes Worker/server/scripts/browser tests. `check:type-suppressions` prevents new unchecked source files against `typecheck-baseline.json`; reduce that baseline as existing files are migrated. It is an incremental ratchet, not proof that all legacy JavaScript is typed.
