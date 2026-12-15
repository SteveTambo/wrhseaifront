# WRHSE Client

Copyright (c) 2026 Habix Group / WRHSE. All Rights Reserved.

The public web client for WRHSE: a merchant storefront and workspace for catalogues, orders, events, cinema admissions and buyer checkout. This repository owns the browser experience and Cloudflare Worker rendering layer. The WRHSE API and IVANA payments service run separately.

**Live storefront:** [wrhse.top](https://www.wrhse.top) · **Android app:** [download the current APK](https://www.wrhse.top/downloads/wrhse.apk)

## Current stack

| Component                       | Responsibility                                                                                                                | Runtime                                                                 |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `wrhseclient` (this repository) | Storefront, buyer accounts, merchant workspace, checkout UI, ticket and collection QR flows                                   | React 18, Vite, Redux, TanStack Query; Cloudflare Worker `wrhseaifront` |
| `wrhseapi`                      | Catalog, stores, merchant accounts, server-side tenant-key mapping, orders, checkout intents and settlement-to-order recovery | Express, Prisma and PostgreSQL; deployed separately on Render           |
| IVANA payments service          | Tenant wallet and mint configuration, payment intents, quote and transaction validation, settlement events                    | Multitenant payments service                                            |

The client prerenders public stores and products during the build. Cloudflare serves those files directly; the Worker renders dynamic routes and provides the client-side connector and manifest endpoints. `server.js` runs the same server-rendering path through Express for local serving and preview.

The client is non-custodial: the buyer authorizes payment from their wallet to the merchant's configured wallet. The client does not set checkout prices or treat a wallet response alone as proof of payment. The API creates the checkout snapshot, IVANA validates the payment, and the API records the order and any ticket after verification.

For the Crypto World's Fair submission, see the [dated development disclosure](HACKATHON-2026-DEVELOPMENT.md), which distinguishes earlier WRHSE/IVANA work from contest-period changes.

## Product capabilities

- Public storefronts and product catalogs across Fashion, Sneakers, Events, Cinema, Food, Beauty, Books & Comics, Accessories, Merchandise, and Wholesale & Supplies. Cinema sales stay off until the API cinema migration and feature flag are enabled.
- Merchant workspace for store setup, products and categories, orders, messages, tickets, analytics, team and payment setup.
- Event and cinema ticket checkout with admission QR codes, plus separate seller-collection QR flows. Cinema capacity and published schedules are enforced by the API.
- Buyer accounts with saved products and stores, wishlist groups, and merchant-set product discounts. The API recalculates discounted prices at checkout.
- Merchant AI-agent access through scoped MCP keys. Free access can read and draft privately; Pro access can publish and manage live catalog content for 5 USDC per 30-day period. Key permissions and area-specific catalog rules are documented by the API in [`MERCHANT-MCP.md`](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/MERCHANT-MCP.md).
- Interface translations for English, Brazilian Portuguese, Swahili, French and German. English is bundled; other language resources load as needed.

## Checkout paths

- **Solana:** The native checkout path. The live `wrhse.top` storefront and the APK currently linked above are both configured for **Solana Devnet** (verified from their deployed frontend bundles on 2026-12-09). For a test checkout, use a wallet switched to Devnet and Devnet USDC; a Mainnet wallet or token will not match these deployments. Cluster configuration can change on a future release, so verify the deployment bundle when judging against a later build.
- **Arc:** The current WRHSE EVM design is Arc Testnet and USDC only. It is feature-gated by `VITE_EVM_CHECKOUT` and `VITE_ARC_CHECKOUT`, uses MetaMask with one EIP-5792 atomic batch for exact approval and quote-bound payment, and does not offer new Arc scan-to-pay checkouts. An already-issued Arc scan session can still be resumed.
- **Base and Polygon:** Compatibility code for other integrations; they are not current WRHSE buyer-facing checkout options or Arc fallbacks.

Checkout recovery and wallet rules live in this repository's checkout code. The stack-wide payment and data ownership model is in the [API architecture](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/ARCHITECTURE.md).

## Repository layout

```text
src/pages/ and src/components/   storefront, account and merchant screens
src/api/                         typed wrappers over the WRHSE API
src/hooks/ and src/lib/          page, checkout, wallet and shared logic
src/entry-server.jsx             SSR entry used by the Worker and Express server
worker/index.js                  Cloudflare Worker request handling
scripts/                         build, prerender, sitemap and validation tools
```

Public notes in this repository are this README, [`SECURITY.md`](SECURITY.md), and the [dated development disclosure](HACKATHON-2026-DEVELOPMENT.md). Internal architecture, workflow, and product specifications are not published here. API contracts stay in the [WRHSE API repository](https://github.com/SteveTambo/wrhseaiback).

Business documents, production environment files, and Android signing/build materials are not part of the public source repository. `BusinessDocs/`, `android/`, and `.env.production` are intentionally ignored. Android packaging requires a separately maintained local Android project; signing keys must never be committed. Supply environment configuration through the appropriate local or deployment configuration, and do not put secrets in Vite-exposed variables.

## Run locally

Use Node.js 22 or newer (`.nvmrc` pins 22), then install dependencies and configure local environment values from `.env.example`:

```bash
npm install
cp .env.example .env
npm run dev
```

The client development server runs on port 5173. It expects the WRHSE API and IVANA payments service at the local endpoints documented in `.env.example`. Store browsing can run with the API alone; checkout needs both services.

For a local production-style server, build and run the Express SSR adapter:

```bash
npm run build
npm run serve
```

## Useful commands

| Command                          | Purpose                                                        |
| -------------------------------- | -------------------------------------------------------------- |
| `npm test`                       | Run Vitest unit and component tests                            |
| `npm run test:coverage`          | Run tests with coverage thresholds                             |
| `npm run typecheck`              | TypeScript check                                               |
| `npm run lint`                   | ESLint checks                                                  |
| `npm run lint:styles`            | Check style rules and color baselines                          |
| `npm run check:i18n`             | Validate translation coverage and formatting                   |
| `npm run check:security-headers` | Compare Worker/Express security headers with `public/_headers` |
| `npm run check:bundle`           | Enforce JavaScript and stylesheet size limits                  |
| `npm run build`                  | Build client and SSR bundles, sitemap and prerendered pages    |
| `npm run deploy`                 | Run the release checks and publish with Wrangler               |

The storefront Worker deploys on pushes to `main`. Use the authenticated local
`npm run deploy` release only as a fallback when GitHub is unavailable (for
example, during a GitHub outage). Verify deployments in Cloudflare Workers →
`wrhseaifront` → Deployments. See the [API operations runbook](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/OPERATIONS.md)
for the stack's deployment, rollback and recovery sequence.

## Security

Read [`SECURITY.md`](SECURITY.md) before reporting a vulnerability. Never commit wallet keys, tenant API keys, passwords, production environment files, Android signing material, or customer data.
