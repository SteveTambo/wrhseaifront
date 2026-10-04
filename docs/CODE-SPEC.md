# wrhseclient code specification

How the storefront, merchant console and Android app are built, and the rules
their code follows. The stack-wide documents live in the API repository
(`SteveTambo/wrhseaiback`):

- [Architecture](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/ARCHITECTURE.md): components, data ownership, payment flows
- [Operations](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/OPERATIONS.md): deploy, rollback, recovery, secrets

Scripts and local setup are in the [README](../README.md).

## Stack

React 18 with Vite, server-side rendering, Redux (cart, auth, wallet) and
TanStack Query (server data). Deployed as the Cloudflare Worker
`wrhseaifront`; packaged for Android with Capacitor 8.

## How a page is served

1. **At build time** (`npm run build`): Vite builds the client and SSR
   bundles; `scripts/generate-sitemap.mjs` and `scripts/prerender.mjs` fetch
   the live catalog, page by page (`src/lib/catalogPages.js`), and write the
   sitemap and a pre-rendered HTML page for every public store and product.
2. **At request time:** Cloudflare serves anything in `dist/` directly
   (assets, pre-rendered pages, sitemap) without running code. Everything
   else reaches `worker/index.js`, which renders it with
   `src/entry-server.jsx`: new products and stores, `/verify/:code`,
   `/collect/:code`, `/account/*`. The Worker also answers `/api/country`,
   per-store app manifests and the MUSE connector (`/muse/v1/`,
   [MUSE_CONNECTOR.md](MUSE_CONNECTOR.md)), each with its own rate limit
   (`src/lib/rateLimit.js`).
3. **In the browser:** React hydrates the page and takes over routing.

`server.js` runs the same SSR on Express for `npm run serve`. Security
headers are defined once (`src/lib/securityHeaders.js`) and mirrored into
`public/_headers`; `npm run check:security-headers` fails if they drift.

## Layout

| Path                            | Contents                                                                                                                                                                                                                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/routesConfig.jsx`          | Every route. Public: `/`, `/area/:slug`, `/store/:tenantSlug`, `/store/private/:shareToken`, `/product/:id`, `/verify/:code`, `/collect/:code`, sign-in pages, legal pages. Signed in: `/account/*` (store setup, products, orders, tickets, categories, analytics, payments, team), `/messages` |
| `src/pages/`, `src/components/` | Screens and shared components                                                                                                                                                                                                                                                                    |
| `src/api/`                      | One wrapper module per API area, all on the single client in `httpClient.ts`                                                                                                                                                                                                                     |
| `src/hooks/`                    | Payment flows, wallet connection, page metadata, focus and back-button handling                                                                                                                                                                                                                  |
| `src/lib/`                      | Payment, money, PDFs, scan IDs, native and MWA bridges, SEO text, rate limiting                                                                                                                                                                                                                  |
| `src/redux/`                    | Cart, auth and wallet state (persisted)                                                                                                                                                                                                                                                          |
| `worker/index.js`               | The Cloudflare Worker                                                                                                                                                                                                                                                                            |
| `scripts/`                      | Sitemap, prerender, build checks                                                                                                                                                                                                                                                                 |
| `android/`                      | Capacitor project; release steps in [android/RELEASE.md](../android/RELEASE.md)                                                                                                                                                                                                                  |
| `tests/e2e/`                    | Playwright: site smoke, checkout smoke, store editors, team workspace, tickets                                                                                                                                                                                                                   |

## Payments in the client

The payment code is shared by purchases, donations and the store publication
fee, and is type-checked:

| Module                                                                       | Job                                                                                         |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `src/hooks/usePaymentFlow.js`, `src/createPaymentIntent.ts`                  | The purchase flow: creates the intent through the API with one idempotency key per checkout |
| `src/hooks/useDonationPayment.js`, `useIntentPayment.js`                     | Donations, and paying an intent that already exists (such as the publication fee)           |
| `src/lib/signSendConfirm.js`                                                 | Build, sign, broadcast and confirm; the signature is known and saved before broadcast       |
| `src/lib/pendingPayment.js`                                                  | Stores a payment in progress locally (never in a URL)                                       |
| `src/hooks/usePendingPaymentRecovery.js`, `src/lib/recoverPendingPayment.ts` | On the next visit, re-verify a payment that was sent but not recorded                       |
| `src/lib/verifyPaymentWithRetry.js`                                          | Retries verification while the transaction isn't indexed yet                                |
| `src/lib/paymentTypes.ts`                                                    | A verification counts as paid only when `success` is literally `true`                       |

Rules: the client never prices anything (it sends product IDs and quantities);
a buyer who may have paid is never asked to pay again; the checkout token is a
bearer credential and is never logged, put in a URL or sent to analytics.

Wallets: browser extensions on desktop, "Open in Phantom / Solflare"
deeplinks on mobile browsers (`src/walletProviders.js`), and Solana Mobile
Wallet Adapter in the Android app (`src/lib/mwaBridge.js`).

## Conventions

- **HTTP** goes through the wrappers in `src/api/`, never axios directly.
  The client's interceptor order is load-bearing (`src/api/httpClient.test.js`).
- **Safe-area insets** use `var(--sat)` and friends, never
  `env(safe-area-inset-*)`: Android's WebView doesn't populate them.
- **Storage** goes through `src/lib/safeStorage.js`, because private browsing
  can disable it.
- **Polling** must respect the API's rate limits and Neon's 5-minute suspend;
  check requests per visitor before shortening an interval.
- **Page metadata** comes from `useDocumentMeta` and `useJsonLd` per page.
- **Accessibility:** prefer a real `<button>`; otherwise `role`, `tabIndex`
  and a key handler (`src/lib/a11y.js`).
- **Colors** come from theme tokens; `npm run lint:styles` rejects new
  hard-coded colors.

## Configuration

Build-time only. `.env.production` holds every production value (all public:
API and IVANA URLs, mainnet mints, Solana RPC, Cloudinary preset, Sentry
DSN) and is committed. A change needs a rebuild and redeploy. The Worker has
no runtime secrets.

## Quality gates

`npm run deploy` refuses to publish unless lint, typecheck, style lint,
tests with coverage floors, the dependency audit, the build, catalog
generation, header sync and bundle size all pass. GitHub CI runs the same
checks plus the Playwright tests on every push and pull request.
