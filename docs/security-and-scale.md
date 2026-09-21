# Security and scale posture

## CSRF

The API session cookie is `HttpOnly`, `Secure` on HTTPS, and `SameSite=None` on HTTPS because the deployed storefront and API use different registrable domains. `SameSite=Lax` is used only for local HTTP. State-changing API routes accept JSON and credentialed browser requests only from exact configured CORS origins. A cross-site HTML form cannot send a credentialed JSON request, so the backend uses exact CORS plus JSON-only mutations as its current CSRF control. There is no anti-CSRF token today.

If the API ever accepts form-encoded mutations, broadens CORS, or embeds state-changing flows in third-party frames, add a double-submit CSRF token before release. The source of truth is `wrhseapi/controllers/auth.controller.js`, `wrhseapi/lib/corsOrigins.js`, and `wrhseapi/SECURITY-HARDENING.md`.

## Worker rate limiting

The current Worker limiter is intentionally per-isolate. It protects one isolate from SSR and manifest floods but does not form a global abuse boundary. Payment routes are protected by the payments backend separately.

Before scaling Worker traffic where coordinated abuse is plausible, replace the Worker call sites with a Durable Object keyed by a privacy-preserving IP hash and route class (`manifest`/`ssr`). A Durable Object is preferred over KV for strict counters because its single-object execution gives atomic increments and deterministic windows. Keep the current bounded in-memory limiter as a local fallback for self-hosted Express.

The migration needs a new `wrangler.jsonc` Durable Object binding, a migration tag, a Worker adapter with the existing `{ allowed, remaining, retryAfterSeconds }` result, privacy-retention policy for the key material, and load tests that cover concurrent isolates. Do not use raw client IPs as persistent storage keys.

## CSP and outbound connections

`style-src 'unsafe-inline'` remains necessary for the current MUI/Emotion runtime styling. A nonce or hash policy requires a coordinated SSR and client Emotion-cache change, plus a wallet and Cloudinary validation pass; track it as a dedicated security migration.

`connect-src 'self' https: wss:` remains broad because the configured API, payments, RPC, Cloudinary, and Sentry hosts vary by environment. Replace it only with explicit environment variables that are validated at build time and represented in both the Worker and static headers.

## Upgrade and E2E backlog

The Vite 4→8, Vitest 2→5, ESLint 8→9 flat-config, React 18→19, and Solana buffer-layout upgrades remain separate migrations. They change build tooling, lint configuration, React scheduling, or cryptographic/payment dependencies and should not be mixed with coverage work. Each migration needs its own lockfile update, full audit review, Android/Capacitor smoke test, wallet-sign checkout test, MWA bridge test, and production build comparison.

Playwright is not installed. Add it in the same dedicated change that provisions a test wallet, non-production payment backend fixtures, and Android MWA test infrastructure; a browser-only mock would not validate the wallet-sign or MWA boundaries. The new unit tests cover the public Verify route today.
