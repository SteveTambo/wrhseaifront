# WRHSE — global Web3 retail marketplace with Solana and Arc payments

**Live:** https://www.wrhse.top · **Android:** [download the APK](https://www.wrhse.top/downloads/wrhse.apk)

WRHSE is a global Web3 retail marketplace powered by IVANA. Solana remains a native checkout path, and Arc is the current EVM path for USDC. Buyers pay merchants directly; QR receipts support collection, delivery and event admission. Arc checkout connects MetaMask through WalletConnect and uses one atomic USDC payment confirmation. $HBX remains Solana-only.

This repository is the storefront and merchant dashboard: a React app with
server-side rendering, deployed as a Cloudflare Worker, and packaged for
Android with Capacitor. Buyers can save products and public stores to an
account wishlist; merchants can set product discounts, which the API applies
to checkout pricing.

**Documentation:** [code specification](docs/CODE-SPEC.md) for this repo.
Stack-wide documents live in the API repository:
[architecture](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/ARCHITECTURE.md)
and [operations: deploy, rollback and recovery](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/OPERATIONS.md).

For the Crypto World's Fair submission, see the
[dated development disclosure](HACKATHON-2026-DEVELOPMENT.md), which separates
pre-existing WRHSE/IVANA work from contest-period changes.

## How a payment works

WRHSE is **non-custodial**: no platform key signs a buyer's payment, and
funds never pass through an account WRHSE controls.

### Solana checkout

1. **Create an intent.** The cart posts its line items to wrhseapi
   (`src/createPaymentIntent.ts`). wrhseapi works out which merchant owns
   the order and creates a payment intent on the payments service using that
   merchant's own tenant key. The key stays server-side and never reaches
   the browser.
2. **Build.** `build-payment-transaction` (with `feeMode: "buyer"`) returns
   an **unsigned** transaction. The backend computes it from the stored
   intent, with a transfer leg to each of the merchant's configured wallets
   and the buyer as fee payer.
3. **Sign and send.** The buyer's wallet signs it and the client broadcasts
   it directly to the cluster.
4. **Verify.** `verify-payment` re-reads the confirmed transaction and checks
   the actual on-chain balance change for each leg, and only then is the
   order recorded and any tickets minted.

### Arc EVM checkout

The current WRHSE EVM design uses Arc and USDC. The desktop scan displays a
WalletConnect pairing QR, not a payment URL. After the buyer pairs MetaMask
Mobile, the checkout binds that payer and creates an IVANA quote. MetaMask then
confirms one EIP-5792 atomic batch containing the exact USDC approval and the
quote-bound Arc router call. Pairing is separate from payment approval, and
Arc never falls back to separate transfers. Base and Polygon code remains in
the client and IVANA engine for compatibility, but those networks are not part
of the current WRHSE checkout design.

The payment hook boundaries and checkout invariants are documented in
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and the payments section of
[`docs/CODE-SPEC.md`](docs/CODE-SPEC.md).

Public stores pay a fixed 150 USDC annual fee through a separate payment
intent. The merchant dashboard obtains that intent from wrhseapi, signs the
buyer-paid transaction in the connected wallet, and only then submits the
public-store profile change. Each payment buys a year of listing; a store can
renew in the last 30 days of its year, and one that doesn't is made private
until it pays again. The WRHSE IVANA tenant key is server-only in wrhseapi.

Wallets are reached three ways: browser extensions on desktop, "Open in
Phantom / Solflare" deeplinks from mobile browsers (`src/walletProviders.ts`),
and **Solana Mobile Wallet Adapter** inside the Android app
(`android/.../MwaPlugin.kt`, bridged by `src/lib/mwaBridge.ts`).

Solana desktop checkout also offers **Scan QR code** for USDC and HBX. Buyers enter
their delivery details, then approve a Solana Pay transaction on their phone;
no browser wallet is required. The published `@habix/ivana-checkout` SDK watches
and verifies the payment, and the same checkout flow saves the order and tickets.
The unsigned intent and receipt snapshot are kept in session storage so reopening
the cart after a reload resumes that payment. Closing the dialog pauses checking;
it does not cancel a transaction on the phone. A replacement QR requires the old
intent to expire and final network checks to show it cannot still be paid.

Arc desktop scan-to-pay is a separate WalletConnect pairing flow; after pairing,
the phone presents one atomic Arc USDC payment confirmation.

This has been run end to end on Solana mainnet: a 706 HBX order settled in one
transaction ([`kM1ano…WHsRku`](https://solscan.io/tx/kM1anovpExt32wHUHzsS3x71Rkdsmz87yVjLnVxTXpH5AgZ8HsNqYc9kbpPd4aotZWnSFmiQ27amYnj4eWHsRku)) with three
transfers (600 to the merchant, 96 VAT, 10 platform fee), then the order was
recorded and the ticket issued.

## Architecture

| Piece                       | Repo           | Role                                                                                          |
| --------------------------- | -------------- | --------------------------------------------------------------------------------------------- |
| **wrhseclient** (this repo) | `wrhseaifront` | Storefront, checkout, merchant dashboard, ticket scanner. Cloudflare Workers at www.wrhse.top |
| wrhseapi                    | `wrhseaiback`  | Express + Prisma API: catalog, stores, orders, tickets, auth. Render at api.wrhse.top         |
| ivanaservertenant           | —              | Multitenant Solana payments service: intents, AML check, transaction build and verification   |

The site and API have to share a registrable domain (`wrhse.top`): auth is
an httpOnly cookie, and on mobile Safari or the Android WebView a
third-party cookie is blocked.

## Repository layout

```
src/
  pages/            routes (Home, Area, Store, Product, Verify, StoreSetup/…)
  components/       Cart (checkout), Navbar (wallet connect), TicketScanner, …
  api/              thin wrappers over wrhseapi endpoints; httpClient.ts is the one
                    axios client they all share
  lib/              money, ticket PDFs, scan-id parsing, native/MWA bridges
  redux/            cart + auth state (redux-persist)
  entry-server.jsx  SSR render() used by the Worker, server.js and prerender
worker/index.js     Cloudflare Worker: SSR for routes not prerendered
server.js           the same SSR on Express, for `npm run serve`
scripts/            sitemap generation, prerendering, delivery-location data
android/            Capacitor Android project (see android/RELEASE.md)
public/             static assets, assetlinks.json, the downloadable APK
store-assets/       Solana dApp Store listing screenshots and banners
```

## Running locally

Requires Node 22+ (Capacitor 8's CLI needs it; `.nvmrc` pins 22).

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
npm run dev
```

`npm install` also installs a Git pre-commit hook (husky + lint-staged) that
lints and formats only the files you staged.

The dev server runs at http://localhost:5173. It expects wrhseapi on
`:1337` and the payments service on `:1338`, as set in `.env.example`.
Browsing works with just wrhseapi; checkout needs all three.

## Scripts

| Command                          | What it does                                                                                                                |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                    | Vite dev server                                                                                                             |
| `npm test`                       | Vitest + Testing Library (`src/**/*.test.{js,jsx}`)                                                                         |
| `npm run test:coverage`          | Tests with the coverage floors in `vite.config.js` enforced                                                                 |
| `npm run test:e2e`               | Playwright browser tests (run `npm run test:e2e:install` once per machine)                                                  |
| `npm run lint`                   | ESLint over `src` (React, hooks and jsx-a11y rules; zero warnings allowed)                                                  |
| `npm run lint:styles`            | Fails on new hard-coded colors in SCSS (existing ones are in the baseline)                                                  |
| `npm run typecheck`              | `tsc --noEmit` over the files listed in `tsconfig.json`                                                                     |
| `npm run format`                 | Prettier over the whole repo (`format:check` to only report)                                                                |
| `npm run build`                  | Client + SSR bundles, sitemap, and prerendered static pages into `dist/`                                                    |
| `npm run check:bundle`           | Fails if JS total or its largest chunk, the main stylesheet (gzipped) or any route stylesheet (gzipped) exceed their limits |
| `npm run check:security-headers` | Fails if `public/_headers` and the Worker/Express headers have drifted                                                      |
| `npm run audit:ci`               | Dependency audit; fails on high/critical advisories not on the accepted list                                                |
| `npm run serve`                  | Serve the production build through `server.js`                                                                              |
| `npm run cap:sync`               | Build and copy web assets into the Android project                                                                          |
| `npm run codedocs`               | Rebuild `CODEDOCS.md` from the stack's own documents (edit those, not it)                                                   |

`npm run deploy` chains lint, typecheck, style lint, tests, build, header check and
bundle check, then `wrangler deploy` (pinned in devDependencies). Browser E2E tests
run as a required GitHub Actions check before merge; the Cloudflare publish build
does not install a browser runtime.

## Conventions

- **HTTP:** call the API through the wrappers in `src/api/`, never with axios
  directly. They all use the single client in `src/api/httpClient.ts`
  (`makeRequest` and `writeClient` are aliases of it). Its interceptor order is
  load-bearing: the error normalizer must run before session-expiry detection.
  `src/api/httpClient.test.ts` guards this.
- **Formatting:** Prettier runs on staged files through the pre-commit hook.
  CI checks changed files only.
- **Accessibility:** clickable non-button elements need `role`, `tabIndex` and a
  key handler (`lib/a11y.ts`), but prefer a real `<button>`.

## Deployment

- **Web:** deploy the storefront manually from an authenticated checkout with
  `npm run deploy`. This runs lint, typecheck, style and translation checks,
  coverage tests, the dependency audit, the production build, and the catalog,
  header and bundle checks before `wrangler deploy`. A push to `main` is not
  confirmation that the site deployed. If Cloudflare Workers Builds fails
  while cloning the repository, its build command has not run; treat that as a
  Cloudflare/Git integration failure, not an application build failure, and
  use the manual deploy path. Confirm the deployment in Cloudflare → Workers →
  `wrhseaifront` → Deployments. Static and prerendered pages are served straight
  from `dist/`; only the remaining dynamic routes, such as new products,
  `/verify/:code` and `/account/*`, reach the Worker. Config is in
  `wrangler.jsonc`.
- **Build config:** `.env.production` holds the Solana cluster values (devnet until a company exists; the mainnet values are kept as comments) and live API endpoints used by production builds.
  Every value in it is public, and its comments explain each one.
- **Android:** see [`android/RELEASE.md`](android/RELEASE.md). The release
  keystore is not in this repo.
- **Error reports:** Sentry, when `VITE_SENTRY_DSN` is set in
  `.env.production` (`src/lib/errorTracking.ts`). URLs are scrubbed of
  ticket codes, share tokens and query strings before anything is sent.
- **Dependencies:** Dependabot opens a grouped patch/minor PR weekly, with
  Capacitor on its own because a bump there means a new APK.

## Current checkout and security status

- Solana and Arc are testnet-ready in the current build. Arc is the only
  current EVM buyer-facing design and uses USDC on Arc Testnet.
- Base and Polygon remain compatibility code for existing integrations and
  are not the default WRHSE checkout network.
- Browser and settlement recovery are durable: reload, cancelled scan,
  late settlement and retry paths converge on the same checkout snapshot and
  idempotent order creation.
- Merchant-agent tools require explicit scopes and approval. API keys stay
  server-side, while local MCP burner-wallet keys remain in the buyer's own
  process.
- The API runs Zod 4, and its OpenAPI contract is regenerated and checked
  from the server schemas.
