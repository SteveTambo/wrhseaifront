# Work separation

Every repository's local path (WRHSE in `C:\merchantwrhse`, the IVANA server
and SDKs in `C:\Projects`, the IVANA dashboard in `C:\DASHBOARDIVANA`) is in
[LOCAL-REPOSITORIES.md](LOCAL-REPOSITORIES.md).

How to split WRHSE's technical work across teams without one team's change
changing what another team's part of the app does. For each repository this
lists the modules that can be worked on separately, what each module exposes
to the rest of the stack (the part that must not change on its own), and what
it is free to change.

The boundaries below come from `main` as of 2026-11-27: directory layout,
which Prisma models each file touches, which modules import which, and the
stack's existing documents. They are a proposal for ownership, not something
the repositories enforce today (every repository's `CODEOWNERS` names one
owner). The last section shows how to enforce it.

A one-page picture of everything below, with teams colour-coded and the
contracts between repositories marked, is in
[WORK-SEPARATION-DIAGRAM.pdf](WORK-SEPARATION-DIAGRAM.pdf).

## The rule that makes a split safe

A team can work alone on a module as long as it keeps that module's
**public surface** unchanged. The public surface is whatever another module,
repository or deployed client depends on:

| Surface                               | Where it is defined                                                                        | Who depends on it                                    |
| ------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| WRHSE HTTP API                        | `wrhseapi/docs/openapi.json`, `docs/API-SPEC.md`; generated client types                   | Storefront, BigB, installed Android builds           |
| IVANA payment API and settlement feed | `ivanaservertenant/scripts/PAYMENT_CONTRACT_V2.md`; `/api/v2/webthree` and `/api/webthree` | WRHSE API, storefront, both checkout SDKs, dashboard |
| Database schema                       | `wrhseapi/prisma/schema.prisma` and migrations; IVANA's own database                       | Every API module                                     |
| Merchant agent (MCP) tools and scopes | `wrhseapi/docs/MERCHANT-MCP.md`, `lib/merchantMcpTools.ts`                                 | Merchants' AI agents, Free and Pro plan rules        |
| Buyer checkout MCPs                   | `wrhsebuyermcp` and `wrhsearcbuyermcp` (npm `wrhse-buyer-mcp`, `wrhse-arc-buyer-mcp`)      | Codex and Copilot local buyer checkout               |
| Published SDKs                        | `@habix/ivana-checkout`, `@habix/ivana-evm-checkout` (semver on npm)                       | Any merchant integrating IVANA                       |

Two mechanical checks already guard the first surface and should be the
review gate for any team touching it:

- `npm run openapi:check` and `npm run openapi:types:check` in `wrhseapi` fail
  if the code and `docs/openapi.json` disagree.
- `npm run openapi:types:client:check` fails if the storefront's
  `src/api/generated/wrhseApiTypes.ts` is stale. That file is generated; never
  edit it by hand.

For the IVANA contract, `npm run payment:gate` (in `ivanaservertenant`) runs the
payment, WRHSE and Cradle suites together before each coordinated backend
release.

## Current WRHSE payment paths

Solana checkout remains a separate native path. WRHSE's current EVM design is
Arc and USDC only. The client and IVANA engine retain Base and Polygon code for
compatibility, but those chains are not part of the current WRHSE buyer-facing
design. Do not treat them as Arc fallbacks.

The Arc scan QR is a WalletConnect pairing QR, not a payment URL. WalletConnect
pairing and the later atomic payment confirmation are separate actions.

```mermaid
sequenceDiagram
    participant Desktop as WRHSE desktop checkout
    participant API as WRHSE API
    participant Wallet as MetaMask Mobile
    participant IVANA
    participant Router as Arc payment router
    Desktop->>API: Create unbound Arc scan session
    API-->>Desktop: Session token and expiry
    Desktop-->>Wallet: WalletConnect pairing QR
    Wallet->>Desktop: Approve pairing and expose account
    Desktop->>API: Bind payer to session
    API->>IVANA: Create payer-bound Arc USDC quote
    IVANA-->>API: Quote and intent
    API-->>Desktop: Payer-bound quote
    Desktop->>Wallet: Request one EIP-5792 atomic batch
    Wallet->>Router: Exact USDC approval plus quote-bound payment call
    Router-->>IVANA: Payout events
    IVANA-->>API: Settlement event
    Desktop->>API: Poll scan session
    API-->>Desktop: Paid order and receipt
```

**Compatible changes are free; breaking ones are coordinated.** Adding an
optional response field, a new route or a new tool is a module-local change.
Removing or renaming one, changing a type, or changing an error code is a
cross-team change and follows the release order in OPERATIONS.md: database
migration, then API, then storefront and BigB, then the Android build last.
Every change should stay compatible across one release so any piece can roll
back alone, and the oldest Android build still installed must keep working.

## Proposed teams

Seven teams cover the stack. Each owns modules in more than one repository
only where the feature genuinely spans them.

| Team                        | Owns                                                                                                                                                                             | Main contract it keeps                                            |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| **Payments**                | IVANA server and EVM gateway; the API's checkout, settlement and order-creation path; the storefront's checkout and wallet code; both SDKs                                       | IVANA payment contract v2; Arc atomic flow for WRHSE EVM checkout |
| **Commerce**                | Catalog, stores, products, categories, search, trending, reviews, store review; storefront discovery and merchant workspace                                                      | WRHSE API (catalog and orders reads/writes)                       |
| **Events and Cinema**       | Ticketing, door scanning, Cinema screenings, seats, reservations                                                                                                                 | Ticket and Cinema API routes                                      |
| **Agents and monetisation** | Merchant MCP endpoint, agent keys, Pro subscription, Talk to my agent, the local buyer MCP, advertising, publication fee                                                         | MCP tool list and scopes; buyer MCP approval; fee line-item types |
| **Accounts and engagement** | Sign-in, accounts, teams, rewards, messages, support chat, assistants, mailing list, email                                                                                       | Auth cookie session; account routes                               |
| **Operator tools**          | BigB and the `/api/admin/*` endpoints; IVANA dashboard                                                                                                                           | Admin routes; IVANA dashboard routes                              |
| **Platform and mobile**     | API core (database client, config, errors, rate limits, health), CI, deploy, Cloudflare Worker, SSR, Android shell, static and explainer pages, performance, accessibility, i18n | Build and deploy pipeline; shared headers                         |

Payments is the highest-risk team: a mistake there can mis-price, double-charge
or lose an order. Keep its changes behind the focused payment suites, and keep
it small.

## wrhseclient (storefront and merchant console)

React and Vite, server-rendered through a Cloudflare Worker, plus the Android
shell. The storefront talks to the outside world only through `src/api/*`
(WRHSE API, typed from the OpenAPI file) and the wallet and IVANA calls in the
payment code, so most UI modules can change without touching a contract.

| Module                            | Paths                                                                                                                                                                                                                   | Public surface (do not change alone)                                                                                                            | Free to change on its own                                                                                     |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Checkout and payments**         | `src/components/Cart/`, `src/hooks/payment/`, `src/lib/checkout/`, `evm*`, `walletProviders.ts`, `signSendConfirm.ts`, `PaymentChains/`, `Donate/`, `FeePaymentDialog/`, `StorePublicationPaymentDialog/`               | The `PaymentFlow` interface in `src/hooks/payment/types.ts`; IVANA and `POST /orders` calls; the persisted-state hydration gate                 | Internals behind the interface, as long as the focused payment tests (intent, scan, recovery, EVM) stay green |
| **Discovery and catalog (buyer)** | `src/pages/Home`, `Area`, `Store`, `Product`; `AreaTiles`, `FeaturedProducts`, `Slider`, `CatalogFilters`, `CategoryCarousel`, `SearchPanel`, `StoreMap`, `ProductReviews`                                              | Catalog read endpoints and their response schemas (`src/api/marketplaceApi.ts`, `storeCatalogSchemas.ts`)                                       | Layout, styling, filtering UI, artwork, copy                                                                  |
| **Merchant workspace**            | `src/pages/StoreSetup/`, `MerchantSidebar`, product editor, categories, orders, tickets, analytics and messages screens, `MerchantDocsContent.ts`, embed origin management                                              | Merchant routes on the API; the store-setup gates (`StoreSetupGates.jsx`); `Order.scannedBy` attribution for Assigned Work; embed-origin routes | Screen composition, forms, tables, merchant guides (keep guides aligned with the screens)                     |
| **Cinema**                        | `src/components/CinemaScreening/`, `SeatPicker/`, `src/lib/cinema*.ts`, `docs/CINEMA.md`                                                                                                                                | Cinema API routes and the seat identifiers in the checkout snapshot                                                                             | Seat map visuals, screening cards, merchant setup UI                                                          |
| **Account, auth and profile**     | `src/pages/Login`, `Signup`, `Verify`, `ForgotPassword`, `ResetPassword`, `Profile` (account and team tabs), `src/components/Auth`, `src/redux/authSlice.js`                                                            | Auth cookie session behaviour; `/auth` and `/account` routes                                                                                    | Forms, validation messages, team management UI                                                                |
| **Agents and subscriptions UI**   | `src/pages/Profile/MerchantAgentAccessTab.jsx`, `AgentSubscriptionPanel.jsx`, `useMerchantAgentAccess.js`, `src/api/merchantAgentApi.ts`, `BuyerCodexCheckoutDocs.tsx`, `WhatIsAgenticAi/AgentBuyerCheckoutSection.tsx` | `/merchant-agent-keys` and subscription routes; scope names; the buyer MCP package version named in setup copy                                  | Tab layout, plan badge, copy                                                                                  |
| **Advertising UI**                | `src/pages/Profile/Advertising/`, `src/lib/adImage.ts`, `adMonths.ts`, `carousel*.js`                                                                                                                                   | `/advertising` routes; the 5 USDC fee dialog contract                                                                                           | Cropper, previews, schedule labels                                                                            |
| **Assistant and support widget**  | `src/components/AssistantWidget/`, `src/api/assistantApi.ts`, `supportApi.ts`, `merchantAgentChatApi.ts`                                                                                                                | `/assistant`, `/support`, and `/merchant-agent-chat` routes; the per-IP support rate limits                                                     | Widget UI (check any new poll interval against those limits)                                                  |
| **Static and explainer pages**    | `src/pages/WhatIsWrhse`, `WhatIsIvana`, `WhatIsAgenticAi`, `Legal`, `Contact`, `Footer`, `src/lib/seoText.js`, `routeMeta.js`                                                                                           | None; keep explainers route-split (no shared manual chunk)                                                                                      | Everything here, including copy and illustrations; the Terms must match the API's fee rules                   |
| **Shell, theme and performance**  | `Navbar`, `LayoutShell`, `Toast`, `src/styles/`, `muiTheme.js`, `src/i18n/`, `vite.config.js`                                                                                                                           | Hydration gate (server and first browser render must agree); CSP in `securityHeaders.js` and `public/_headers`                                  | Visual design, i18n copy under `src/i18n/messages/`                                                           |
| **Distribution and mobile**       | `android/`, `capacitor.config.ts`, `worker/`, `server.js`, `wrangler.jsonc`, `scripts/` (sitemap, catalog), `src/lib/native.js`, `mwaBridge.ts`                                                                         | Worker routes and SSR pipeline (`ssrResponse.js`); APK compatibility with the API                                                               | Native build and release, SEO generation, install prompts                                                     |

Shared storefront files that no single team should change alone: `src/App.jsx`,
`src/routesConfig.tsx` and `src/serverRoutesConfig.tsx`, `src/redux/store.ts`,
`src/api/httpClient.ts`, `src/config.ts` and `package.json`. Changes there get
review from Platform and mobile.

### Storefront deployment

Platform and mobile owns the storefront build and Worker release pipeline.
Production releases are currently deployed manually from an authenticated
checkout with `npm run deploy`. That command runs the repository's full
quality gates, builds the client and SSR assets, generates the sitemap and
prerendered pages, checks catalog generation, security headers and bundle
budgets, then publishes with `wrangler deploy`. A push to `main` or a successful
GitHub CI run alone does not mean the storefront is live; verify the release in
Cloudflare → Workers → `wrhseaifront` → Deployments.

If Cloudflare Workers Builds fails during repository cloning, the configured
build command has not started. Treat that as a Cloudflare/Git integration
failure, not an application build failure. Use the manual deploy path for the
release and investigate the repository connection separately. `npm run
build:deploy` only builds and validates artifacts; it does not publish them.

## wrhseapi (commerce API)

Express and Prisma on Postgres. Routes call controllers, which call `lib/`
modules. Modules are separable by which tables they own: the table below groups
each file with the models it actually touches. The tables in the middle column
are the real coupling points; two modules that share a model need to agree on
that model's meaning.

| Module                              | Files                                                                                                                                                                                                                                                                                          | Models                                                                                                                                                                                       | Public surface                                                                                                     | Free to change on its own                                                            |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| **Catalog and stores**              | `store`, `product`, `category`, `subCategory`, `area`, `storeEmbed` controllers and routes; `catalogSearch`, `productSearch`, `productUpdate`, `trendingProducts`, `categoryArea`, `marketplaceAreas`, `storeReview`, `storeVisibility`, `approvedStores`                                      | `Store`, `Product`, `Category`, `SubCategory`, `Area`, `ProductShare`, `ProductReview`, `StoreEmbedOrigin`                                                                                   | `/products`, `/categories`, `/stores`, `/areas`, embed-origin and embed-policy routes                              | Search ranking, homepage feeds, store review rules (update the Terms with the rules) |
| **Checkout, orders and settlement** | `webthree`, `order`, `redemption`, `paymentKeyErrors` controllers; `checkoutLineItems`, `checkoutSnapshot`, `verifyPaidIntent`, `resolveOrderTenant`, `paymentSettlementConsumer`, `paymentResolution`, `paymentKeyFailure`, `orderEmailOutbox`, `evmCheckoutAttempt`, `paymentChain`, `stock` | `Order`, `CheckoutSnapshot`, `EvmCheckoutAttempt`, `PaymentEventCursor`, `PaymentKeyFailure`, `OrderEmailOutbox`, `Redemption`, `SupplierPayout`, `VatTransaction`                           | `POST /orders`, `/webthree`, IVANA calls, settlement webhook, `/admin/payment-key-errors`                          | Email templates, reconciliation timing (within the Neon compute budget)              |
| **Tickets and Cinema**              | `ticket` controller; `tickets`, `codes`, `scanReplay`, `scanSecrets`, `scannerDevice`, `cinema`, `cinemaReservations`, `cinemaOperations`, `demoSeating`                                                                                                                                       | `Ticket`, `TicketEvent`, `CinemaScreening`, `CinemaReservation`, `ScannerDevice` (reads `Order`)                                                                                             | `/tickets`, scan idempotency, `CINEMA_*` error codes                                                               | Screening and seat rules behind the same routes; demo seeds                          |
| **Fees and monetisation**           | `advertising` controller and lib; `publicationFee`, `publicationLapse`, `feeIntentReservation`, `scanCancel` controller; `merchantAgentSubscription` controller                                                                                                                                | `AdSubmission`, `AdPhoto`, `AdPlacement`, `AdSubmissionPayment`, `StorePublicationPayment`, `FeeIntentReservation`, `MerchantAgentSubscription`                                              | Fee line-item types (`applicationFee`, `advertisingFee`, `agentProFee`) and their exact amounts, agreed with IVANA | Carousel selection, lapse emails, subscription UI data                               |
| **Merchant agents (MCP)**           | `merchantMcpTools`, `merchantAgentKeys`, `agentGate`, `merchantImageUpload`, `merchantAgentChat`; `merchantAgentKey` and `merchantAgentChat` controllers; the MCP, agent-image and agent-chat routes                                                                                           | `MerchantAgentKey`, `MerchantAgentChat`, `MerchantAgentChatMessage`, `MerchantAgentChatJob`, `MerchantAgentWorkerPresence`                                                                   | The tool list, scope names and Free/Pro rules; `/merchant-agent-chat` worker protocol                              | New read-only tools; rate limits; key lifecycle details; chat worker adapter         |
| **Messaging and support**           | `merchantMessage`, `support`, `assistant`, `contact`, `newsletter` controllers; `supportChat`, `assistantConversation`, `merchantAssistant`, `knowledgeMatch`, `mailer`, `newsletter`                                                                                                          | `MerchantConversation`, `MerchantMessage`, `MerchantConversationRead`, `SupportChat`, `SupportMessage`, `AssistantKnowledgeEntry`, `AssistantMiss`, `ContactMessage`, `NewsletterSubscriber` | `/merchant-messages`, `/support`, `/assistant`                                                                     | Assistant knowledge and matching; email copy                                         |
| **Accounts and rewards**            | `auth`, `account`, `accountRewards` controllers; `session`, `emailChange`, `accountPurge`, `accountSecurityAudit`, `teamAccess`, `signupRewards`, `rewardIdentity`                                                                                                                             | `User`, `TeamMember`, `AccountSecurityEvent`, `RewardAccount`, `RewardClaim`, `RewardPayoutCampaign`                                                                                         | `/auth`, `/account`; `tokenVersion` session rule                                                                   | Reward amounts, email wording                                                        |
| **Operator endpoints**              | `admin`, `adminAccount`, `adminRewardsReviews`, `operations`, `report` controllers                                                                                                                                                                                                             | `AdminAuditEvent`, plus reads across stores, products and users                                                                                                                              | `/admin/*`, consumed by BigB                                                                                       | New admin views and filters                                                          |
| **Platform core**                   | `lib/prisma`, `config`, `errors`, `logger`, `schemas`, `dependencyAudit`, `tenantResolver`, `rateLimit`, `rateLimitStore`, `healthCheck`, `databaseRecovery`, `keepAlivePing`, `shutdown`, `openapi`; `middleware/*`; `prisma/`                                                                | All (owns migrations)                                                                                                                                                                        | Error shape, auth middleware, tenant scoping; Zod 4 schemas; dependency audit; bounded tenant verification cache   | Performance and observability work that keeps the contracts                          |

Fan-in shows what is shared. On 2026-11-24, across controllers, routes, lib
and middleware, and excluding tests, 80 files import `prisma`. `errors`,
`logger`, `config`, `schemas`, `validate`, `rateLimit` and `verifyToken` remain
the other shared platform modules. Treat those as Platform core. A change to
any of them can affect every other module, so it needs Platform review and the
full test run, not just the owning team's tests.

Rules every API team follows:

- Every catalog row carries a `tenantSlug`, and reads and writes stay inside
  the caller's tenant (`middleware/tenantScope.ts`, `lib/tenantOwnership.ts`).
- Any store write records a `StoreAuditEvent` in the same transaction.
- Schema changes are made by one team at a time, reviewed by Platform core, and
  applied by hand before the API deploys (Render does not run migrations).
- New background timers and polls are checked against the Neon five-minute
  suspend and the per-IP support rate limits.
- Zod 4 and OpenAPI changes belong to Platform core review. Schema
  compatibility also requires the relevant team, since Zod field or error
  changes can alter HTTP contracts.
- Dependency advisories and MCP/Hono transitive updates require a fresh
  `npm run audit:ci`, test suite and OpenAPI check before release.
- Tenant verification cache changes remain Platform core. Cache TTL and
  eviction affect every tenant-scoped checkout and settlement lookup.

The largest controllers (`auth`, `advertising`, `webthree`, `order`, `ticket`,
`product`, `store`, each 670 to 980 lines) are where two teams are most likely
to collide. If two teams must work in the same file, split it first in a
behaviour-preserving change, as was done for `lib/productUpdate.ts`.

## wrhseadmin (BigB operator panel)

A static single-page app that only calls `/api/admin/*`. Each screen is a
separate module, so screens can be split between people freely.

| Module              | Files                                                                  | Surface                      | Notes                                                |
| ------------------- | ---------------------------------------------------------------------- | ---------------------------- | ---------------------------------------------------- |
| Store review        | `StoreReview.tsx`, `StoreHistory.jsx`                                  | `/admin` store review routes | Pairs with Catalog and stores in the API             |
| Payment resolution  | `PaymentResolution.tsx`, `explorer.ts`                                 | `/admin` payment routes      | High risk: moves money states. Payments team reviews |
| Payment key errors  | `PaymentErrors.tsx`                                                    | `/admin/payment-key-errors`  | Lists keys IVANA rejected. Payments team reviews     |
| Advertising         | `Advertising.tsx`                                                      | `/admin` advertising routes  | Pairs with Fees and monetisation                     |
| Accounts            | `Accounts.tsx`                                                         | `/admin` account routes      | Pairs with Accounts and rewards                      |
| Rewards and reviews | `Rewards.jsx`, `Reviews.jsx`                                           | `/admin` rewards and reviews | Independent                                          |
| Support and contact | `Support.jsx`, `ContactMessages.jsx`, `MailingList.jsx`, `Reports.jsx` | `/admin` support routes      | Independent                                          |
| Shell               | `App.jsx`, `api.ts`, `styles.css`, `main.jsx`                          | Login and the API client     | Shared: change with care                             |

## ivanaservertenant (payments server)

Its own repository and database. WRHSE depends on it for every payment but owns
none of its data. The payment contract is the single most important interface in
the stack.

| Module                             | Files                                                                                                                                                                                                                | Public surface                                                                                                     | Free to change on its own                                             |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| **Payment intents and settlement** | `lib/webthree/paymentIntent`, `paymentVerification`, `paymentSubmission`, `paymentAttemptLease`, `retireIntent`, `settlementEvents`, `settlementWebhook`, `transactionBuilder`, `intentContract`, `checkoutRpcRelay` | `/api/webthree` and `/api/v2/webthree`; the HMAC settlement webhook and feed; the intent-scoped checkout RPC relay | Nothing unreviewed: Payments team only, behind `payment:gate`         |
| **Compliance**                     | `amlChecks`, `amlBlacklistLoader`, `amlFlag` controller and route                                                                                                                                                    | Screening verdicts the payment build depends on                                                                    | Blocklist sources and flagging workflow                               |
| **Reconciliation and alerts**      | `reconcilePaymentIntents`, `paymentAlerts`, `alertSink`, `paymentResolution`, `intentActivity`                                                                                                                       | Resolution states shown in BigB and the dashboard                                                                  | Timers (mind Neon compute), alert delivery                            |
| **EVM gateway**                    | `evm/`, `evmGateway`, `evmRecorder`, `evmResolution`, `embeddedEvmStarter`, `chainWorkspaces` route                                                                                                                  | EVM intent, quote and refund rules; Arc atomic router contract                                                     | Per-chain configuration; contract details only with the Payments team |
| **Bookkeeping and rewards**        | `supplierPayouts`, `vatTransaction`, `paymentTransaction` controllers; `loyaltyRewards`                                                                                                                              | Rows written for WRHSE's service routes                                                                            | Reports and exports                                                   |
| **Tenants and dashboard API**      | `tenantAuth/`, `tenant`, `tenantAuth`, `tenantConfig`, `account` controllers; `dashboard`, `dashboardSummary`, `apiRequestLog`; `merchantAssistant`                                                                  | `/tenants/me`; the dashboard's data routes                                                                         | Dashboard-only endpoints and analytics                                |
| **Inventory release**              | `lib/webthree/inventoryRelease.js`                                                                                                                                                                                   | Tenant-scoped release verdict used by Cinema recovery                                                              | Payments and Events teams together                                    |

## ivanaueyetenantdashboard (IVANA dashboard)

A separate static app on the IVANA tenant API. `main` includes French and
German interface copy under `src/i18n/messages`. Pages are independent:
`apikeys`, `walletsMints`, `orders` and `order`, `vatPayments`, `supplierPayouts`,
`logs`, `home`, `user` and the login and verification pages. Only the data
routes it calls are shared with the IVANA server. Wallets and mints holds
revenue-redirecting settings (the account password is required to change them),
so treat that page as Payments-owned.

## Local buyer checkout MCPs

Two separately installed npm packages run beside Codex or Copilot. The
Solana package is `wrhse-buyer-mcp` in `C:\merchantwrhse\wrhsebuyermcp`; The
Arc package is `wrhse-arc-buyer-mcp` in
`C:\merchantwrhse\wrhsearcbuyermcp` (`SteveTambo/wrhsearcbuyermcp`). Both
packages are authored in TypeScript and publish compiled JavaScript. Current
versions are Solana `0.1.19` and Arc `0.1.8`. They use a WRHSE agent key with
`checkout:purchase` to create intents, then sign from a local, network-specific
burner wallet only after explicit MCP form approval.

| Module                    | Files                                                                                                        | Public surface                                                                                                                     | Free to change on its own                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Solana buyer checkout** | `src/buyer-checkout.ts`, `src/transaction-guard.ts`, `src/main.ts`, `src/tools.ts`                           | Tool names and the rule that a declined or unavailable approval signs nothing                                                      | Receipt layout, logging, recovery copy                                     |
| **Arc buyer checkout**    | `src/buyer.ts`, `src/arc-payment.ts`, `src/local-wallet.ts`, `src/main.ts`, `src/tools.ts`, `src/receipt.ts` | Arc Testnet USDC intent, exact allowance and quote-bound payment; approval and recovery guarantees                                 | Receipt layout and safe user-facing copy                                   |
| **Client setup**          | `src/codex-config.ts`, `src/copilot-config.ts`, `src/cli.ts`                                                 | `setup codex` and `setup copilot`; Codex `purchase_checkout` stays `approval_mode = "prompt"` and `mcp_elicitations` stays enabled | Prompt wording, as long as setup still refuses to copy secrets into config |

Codex Full access records the thread as `approval_policy: "never"`. That
policy answers the buyer form immediately as a decline, so purchase tools send
no payment. The form also requires `action === "accept"` and the `approve`
checkbox to be true. Agents and monetisation owns both packages; Payments
reviews changes to signing, transaction checks, or the IVANA checkout call.
For Arc, one user approval authorizes two on-chain transactions: exact USDC
allowance followed by the quote-bound router payment. Keep the approval summary
and completion result clear that `totalUsdc` includes VAT and fees while the
legacy WRHSE `order.totalAmount` contains only the merchandise subtotal.

## SDKs (ivana-checkout-sdk, ivana-evm-checkout-sdk)

Separate packages, versioned on npm, with their own tests. They can be developed
and released independently as long as they follow semver and keep working
against the live IVANA contract. A breaking SDK change is a new major version,
never a change to a published one.

## Cross-team changes

These involve more than one team and need a named lead and a release order:

| Change                                      | Teams                             | Order                                                                           |
| ------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------- |
| New fee type or price                       | Payments, Agents and monetisation | IVANA line-item type, then API, then storefront (the amount is pinned in IVANA) |
| New database table or column                | The owning team and Platform      | Migration applied, then API, then clients                                       |
| New API field a screen needs                | Owning API team, then the UI team | API (additive) first; regenerate types; then the screen                         |
| New MCP tool or scope                       | Agents and monetisation, Commerce | Tool and scope together; update MERCHANT-MCP.md and the Free/Pro table          |
| Buyer MCP checkout or approval change       | Agents and monetisation, Payments | Buyer package, then the storefront setup copy that names its version            |
| Cinema or ticket change that affects orders | Events and Cinema, Payments       | Reservation and recovery rules agreed first; flag stays off until done          |
| Payment-path change of any kind             | Payments only                     | `payment:gate` green before the coordinated release                             |

## Enforcing the split

1. **Add path owners to `CODEOWNERS`.** `wrhseapi/CODEOWNERS` currently names a
   single owner for everything. Map each module's paths above to its team so
   reviews are requested automatically. Start with the highest-risk paths:
   `controllers/webthree.controller.ts`, `controllers/order.controller.ts`,
   `lib/checkout*`, `lib/verifyPaidIntent.ts`, `lib/paymentSettlementConsumer.ts`
   and `prisma/`; and in the storefront, `src/hooks/payment/`,
   `src/lib/checkout/` and `src/components/Cart/`.
2. **Keep the generated contracts as the review gate.** Require the OpenAPI and
   generated-type checks on every API pull request.
3. **Keep the ratchets.** The storefront's `check:file-size` and
   `check:complexity` stop modules growing back together; the API's complexity
   baseline does the same for controllers. They are what keeps these boundaries
   from eroding.
4. **Run each team's own tests first**, then the full suite: the API's tests need
   no database, the lifecycle tests use a scratch Postgres, and the storefront's
   focused payment tests must pass for any change under the checkout module.
5. **Use one shared backlog item for any row in "Cross-team changes"**, with the
   release order written on it.
