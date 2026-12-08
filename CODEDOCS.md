# WRHSE stack code documentation

Every architecture, operations, spec, security and repository document for the WRHSE stack, in one file: the storefront (wrhseclient), the API (wrhseapi), the admin panel (wrhseadmin), the IVANA payments server (ivanaservertenant) and both IVANA checkout SDKs.

Compiled 2026-12-08 by `npm run codedocs` from the repositories' own documents, which remain the source of truth: edit those, then run it again. Relative links inside a section point into that section's repository.

## Contents

- [Architecture](#architecture)
  - [WRHSE API: architecture](#wrhse-api-architecture)
- [Operations, rollback and recovery](#operations-rollback-and-recovery)
  - [WRHSE API: operations](#wrhse-api-operations)
- [Code specs](#code-specs)
  - [WRHSE API: API spec](#wrhse-api-api-spec)
  - [WRHSE API: merchant MCP](#wrhse-api-merchant-mcp)
  - [Storefront (wrhseclient): code spec](#storefront-wrhseclient-code-spec)
  - [Storefront (wrhseclient): Cinema](#storefront-wrhseclient-cinema)
  - [Admin (wrhseadmin): code spec](#admin-wrhseadmin-code-spec)
  - [IVANA: payment contract v2](#ivana-payment-contract-v2)
  - [IVANA: merchant verification](#ivana-merchant-verification)
- [Team structure](#team-structure)
  - [Work separation: team split](#work-separation-team-split)
- [Security](#security)
  - [WRHSE API: security hardening](#wrhse-api-security-hardening)
- [Repository guides](#repository-guides)
  - [Storefront (wrhseclient)](#storefront-wrhseclient)
  - [WRHSE API (wrhseapi)](#wrhse-api-wrhseapi)
  - [Admin (wrhseadmin)](#admin-wrhseadmin)
  - [IVANA payments server (ivanaservertenant)](#ivana-payments-server-ivanaservertenant)
  - [IVANA: testing](#ivana-testing)
  - [IVANA checkout SDK (@habix/ivana-checkout)](#ivana-checkout-sdk-habixivana-checkout)
  - [IVANA EVM checkout SDK (@habix/ivana-evm-checkout)](#ivana-evm-checkout-sdk-habixivana-evm-checkout)

---

## Architecture

### WRHSE API: architecture

_Source: `merchantwrhse/wrhseapi/docs/ARCHITECTURE.md`_

### WRHSE architecture

How the WRHSE stack fits together: what runs where, who owns which data, and
how a payment, an order and a ticket move between the pieces. For deploys,
rollbacks and incident runbooks see [OPERATIONS.md](OPERATIONS.md); for the
API's internals see [API-SPEC.md](API-SPEC.md).

#### Components

##### November 2026 platform state

The API supports Arc USDC checkout alongside Solana. The current buyer-facing
Arc path uses MetaMask and an atomic EIP-5792 payment; Arc scan-session
endpoints remain for sessions already issued. Atomic payments and settlement
events pass through the same durable checkout snapshot and order-idempotency
controls as Solana. Base and Polygon remain compatibility implementations
rather than the buyer-facing WRHSE default.

Tenant verification uses a 30-second in-process cache bounded to 1,000
entries. Expired entries are pruned on lookup, and revoked or invalid keys
are not cached.

Request schemas use Zod 4.6.7; merchant MCP record schemas and OpenAPI
generation use Zod 4-compatible APIs. The API pins patched Hono and
`@hono/node-server` MCP transitive dependencies. Oversized request arrays
are rejected before parsing and JSON bodies remain capped at 1 MiB.

##### Buyer wishlists and product discounts

Wishlist records belong to a user and target either a product or a store.
The API only saves approved public targets, returns the authenticated user's
entries, and cascades entries when a user or target is removed. Product
discounts are stored as an integer percentage from 0 to 99 (default zero).
Checkout derives the discounted unit price from the current catalog price,
rounds to two decimal places, and records that price in the durable checkout
snapshot; clients cannot choose the amount. The schema changes are
`20261128190000_add_wishlist_items` and
`20261128204800_add_product_discount_percentage`.

Product wishlist entries can be organized into user-owned groups; `General`
is created automatically and store favorites remain outside product groups.
The buyer-agent API can enable daily price snapshots for a saved product or
group with `wishlist:track`; price and availability history is user-scoped and
retained for 365 days. The wishlist response includes current quantity and
availability: regular products use catalog quantity, events also respect
sold-out/ended state, and cinema uses capacity minus sold and held tickets while
sales remain open. The storefront shows stock quantity, but does not expose
tracking controls or history charts; `oldPrice` remains `null`. Snapshots
captured before the availability migration have no historical stock value.

Separately, the API captures daily public market-area snapshots. These contain
the discount-adjusted average USDC price and, when catalog quantities exist,
average quantity. `GET /api/status/price-trends?days=7|30|90|365` returns these
area aggregates with a five-minute cache; snapshots are retained for 365 days.
They describe area-level averages, not an individual product's availability
history.

##### Cinema

The Cinema area adds one Product per CinemaScreening (general admission, or reserved seats when the screening has a seat map), with an explicit `admissionKind: CINEMA`. Events retain their existing stage-based admission classification. A cinema can also join Food to offer concessions, but tickets and Food use separate checkouts and orders.

Reserved seating: a screening with `seatRows` and `seatsPerRow` sells named seats (`A1`..`Z40`); capacity is rows x seats and the grid is fixed at creation. The chosen `seatIds` are checked against the grid in `buildCheckoutLineItems` (one distinct, real seat per ticket, at most 10), carried in the checkout snapshot, and held on the `CinemaReservation` under the same screening row lock as capacity: a seat in any HELD or CONSUMED reservation is refused with `409 CINEMA_SEAT_TAKEN`, and a RELEASED reservation frees its seats, so seats and capacity cannot diverge. A paid reservation hands its seats to the order, one `Ticket.seat` each. Product reads return `cinemaScreening.seating` and `takenSeats`. Different seats under one idempotency key are a different attempt.

CinemaReservation stores a durable draft before calling IVANA. Screening row locks and database capacity constraints prevent two checkouts reserving the final place. Verified order creation consumes the reservation and issues snapshot tickets atomically; ordinary stock deduction skips Cinema. The recovery worker retains uncertain holds, using IVANA's tenant-scoped inventory-release verdict for Solana and final expired verdict for EVM. Nominal expiry or a provider 404 is not sufficient. Its cadence is five minutes active, fifteen minutes idle.

Cinema admission checks the selected product, exact snapshot window and cancellation status while retaining staff permissions and scan idempotency. Cancellation before the screening starts stops sales/admission, queues outbox notices and retains paid or still-settling orders for owner-confirmed refunds. Unresolved holds and cancelled orders awaiting refunds protect account deletion. Capacity and scheduling metadata are locked after publication.

Deploy IVANA support and migration `20261014120000_cinema_screenings` before enabling `CINEMA_SALES_ENABLED=true`. The flag defaults off; disable new sales without disabling paid fulfilment/recovery. See the storefront's `docs/CINEMA.md` for the full rollout and merchant journey.

##### Fashion and sneaker stock

Fashion sizes are optional. A Fashion product without sizes and without a
`sizeInventory` map uses ordinary total `quantity`; sized Fashion and Sneakers
products store a `sizeInventory` map whose keys are the selected sizes and
whose non-negative integer counts sum to the product's `quantity`. Fashion uses one size system per listing: letter sizes `XS` through `XXXL`,
trouser/jeans waist sizes `W26` to `W44`, men's shirt collars `C14` to
`C18.5` in half-inch steps, or women's UK dress sizes `UK 6` to `UK 24` in
even steps, or men's suits with even chest sizes `34` to `54` and jacket
lengths short (`S`), regular (`R`) or long (`L`) (for example `38S` or `38R`)
(`lib/fashionSizes.ts`, mirrored in the storefront's
`src/lib/fashionSizes.ts`; change the two together). Sneakers use canonical
EU sizes. A waist size is just another size string, so it needed no
migration, and stock, checkout and the order snapshot treat it like `M`.
Updates to tracked inventory replace the map and use the expected-quantity
guard so concurrent sales are not overwritten.
Migration `20261025210000_fashion_size_inventory` backfills existing Fashion
products that already have sizes and a null inventory to 100 units per selected
size.

##### Homepage product feeds

Featured Products is curated for merchandise and omits Food and Wholesale
and Supplies products, including products assigned to those areas through a
category. Trending Products is based on WRHSE's own order snapshots: the API
totals units sold in PURCHASE orders over the rolling 30-day window, ranks
products by that total, and omits cancelled or refunded sales. This keeps
homepage popularity grounded in completed payment records rather than a
merchant's merchandising flag. Both feeds continue to enforce public-store
approval and buyer-country visibility. The endpoint details are in
[API-SPEC.md](API-SPEC.md#homepage-product-feeds).

| Component                       | Repo (GitHub)                                             | Local checkout                                                        | Runs on                                                                 | Address                                    |
| ------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------ |
| Storefront and merchant console | `SteveTambo/wrhseaifront`                                 | `wrhseclient`                                                         | Cloudflare Worker `wrhseaifront` (SSR + static assets)                  | https://www.wrhse.top                      |
| Android app                     | same repo, `android/`                                     | `wrhseclient`                                                         | Capacitor APK, served from the storefront                               | https://www.wrhse.top/downloads/wrhse.apk  |
| Commerce API                    | `SteveTambo/wrhseaiback`                                  | `wrhseapi`                                                            | Render web service, Node 22                                             | https://api.wrhse.top                      |
| WRHSE database                  | —                                                         | —                                                                     | Neon Postgres                                                           | `DATABASE_URL` on the API                  |
| Operator admin (BigB)           | `SteveTambo/bigbwrhse`                                    | `wrhseadmin`                                                          | Cloudflare Worker `bigbwrhse` (static SPA)                              | https://bigb.wrhse.top                     |
| IVANA payments service          | `ivanaservertenant`                                       | `C:\Projects\ivanaservertenant`                                       | Render web service                                                      | https://ivanaservertenant.onrender.com/api |
| IVANA merchant dashboard        | `ivanaueyetenantdashboard`                                | `C:\DASHBOARDIVANA\ivanaueyetenantdashboard`                          | Cloudflare Worker (static SPA)                                          | https://ivanabeta.habixgroup.top           |
| IVANA Checkout SDK              | `SteveTambo/ivana-checkout-sdk`                           | `C:\Projects\ivana-checkout-sdk`                                      | npm `@habix/ivana-checkout`                                             | —                                          |
| Buyer checkout MCPs             | `SteveTambo/wrhsebuyermcp`, `SteveTambo/wrhsearcbuyermcp` | `C:\merchantwrhse\wrhsebuyermcp`, `C:\merchantwrhse\wrhsearcbuyermcp` | Local stdio MCPs (`wrhse-buyer-mcp` 0.4.0, `wrhse-arc-buyer-mcp` 0.4.0) | The customer's machine                     |

IVANA is a separate product with its own database. WRHSE depends on it for
every payment but owns none of its data; its own operating documents live in
its repository (`scripts/PAYMENT_CONTRACT_V2.md`).

Supporting services: Resend (email), Sentry (errors, separate Node and React
projects), Cloudinary (product images, uploaded from the browser), and a
Solana RPC used by browsers and IVANA (devnet while no company exists; see OPERATIONS.md, section 5).

The checkout SDK lets other merchants use IVANA without WRHSE. Its Solana Pay
QR wait (`waitForSolanaPayment`) is the one part that polls a merchant's own
RPC: every 2 seconds for the first minute, then every 5, then every 10, for
at most 15 minutes (about 140 requests for a QR left open). Version 0.4.0
polled every 1.5 seconds, up to 600 requests; 0.4.1 fixed it.

```
 Buyer / merchant browser ──► www.wrhse.top (Worker: static pages first, SSR for the rest)
        │      │
        │      └── signs and broadcasts the payment ──► Solana (devnet for now)
        │
        ├──► api.wrhse.top (wrhseapi) ──► Neon Postgres
        │          │  ▲
        │          │  └── settlement webhook (HMAC) ◄── IVANA
        │          └──► IVANA: create intent, verify, settlement feed, rewards
        │
        └──► IVANA: build-payment-transaction, verify-payment (intent-scoped, no cookies)

 Operator ──► bigb.wrhse.top (BigB) ──► api.wrhse.top /api/admin/*
```

##### Domain rule

The storefront and the API must share a registrable domain (`wrhse.top`).
The session is an httpOnly cookie set by `api.wrhse.top`; on another domain it
becomes a third-party cookie, which iOS Safari and the Android WebView block,
so every signed-in request fails on mobile only. Any domain change must move
both together. IVANA can stay on `onrender.com` because its browser-facing
routes are scoped by intent ID and send no cookies.

#### Data ownership

| Data                                                      | Owner                              | Notes                                                                  |
| --------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------- |
| Accounts, sessions, teams                                 | wrhseapi                           | Email OTP login; `tokenVersion` ends other sessions on password change |
| Stores, areas, categories, products, stock                | wrhseapi                           | Every catalog row carries a `tenantSlug`                               |
| Checkouts (`CheckoutSnapshot`), orders, tickets           | wrhseapi                           | One order per payment intent, enforced by unique keys                  |
| Merchant tenant API keys                                  | wrhseapi                           | Encrypted with `PAYMENT_KEY_ENCRYPTION_KEYS`; never sent to a browser  |
| Payment intents, on-chain verification, settlement events | IVANA                              | Source of truth for "was this paid"                                    |
| Treasury, VAT and fee wallets, mint config                | IVANA                              | Set per tenant in the IVANA dashboard                                  |
| Reward points                                             | wrhseapi                           | Converted to HBX by IVANA, which alone holds the rewards balance       |
| Funds                                                     | The buyer's and merchant's wallets | WRHSE is non-custodial: it never signs or holds a payment              |

#### Core flows

##### What each payment costs

IVANA prices every payment; WRHSE only sends the base amount and checks the
net. Every payment pays the 1.6% platform transaction fee on its pre-VAT
amount, to the platform fee wallet, in the same transaction. VAT (16%, to the
government wallet) applies to goods, the advertising fee and the Agent Pro
subscription, not to donations or the public store fee:

| Payment                          | Net (to treasury) | VAT  | Fee  | Paid   |
| -------------------------------- | ----------------- | ---- | ---- | ------ |
| Checkout (goods)                 | subtotal          | 16%  | 1.6% | sum    |
| Donation                         | amount            | none | 1.6% | ×1.016 |
| Public store fee (a year)        | 150               | none | 2.40 | 152.40 |
| Advertising fee (a month)        | 5                 | 0.80 | 0.08 | 5.88   |
| Agent Pro subscription (30 days) | 5                 | 0.80 | 0.08 | 5.88   |

WRHSE's fee and subscription checks compare `netAmount` with 150 or 5, so they
are unchanged by VAT or the fee. Anything that tells the merchant what they paid must use
the verified intent, not the constant: `assertCompletedPublicationFee` returns
the total, VAT and fee IVANA priced, and the store fee email prints them (it
once said 150.00 USDC after 152.40 had been paid). Flat-fee intents created before 2026-10-27
stored zero VAT and fee and still build as one transfer: the Solana builder
takes every leg from the stored amounts. Fees are Solana-only; the EVM engine
charges VAT and the fee on every subtotal and refuses donations. The
storefront shows the same breakdown from `singleAmountTotals`
(`wrhseclient/src/lib/orderTotals.ts`), which rounds like IVANA; change the
two together. `GET /api/merchant-agent-keys/subscription/receipt` reads the
last Pro payment from IVANA for its PDF receipt. The receipt-history endpoint
queries IVANA for every completed intent with the exact
`wrhse-agent-pro:<store>:<account>` merchant reference; it does not depend on
WRHSE's locally retained receipt ID array, which cannot contain payments made
before that history was introduced. Both calls use the existing timestamped
`SETTLEMENT_WEBHOOK_SECRET` signature and return stored settlement amounts,
signature and paid time. Agent Pro is owned by the account, while the reference
keeps the tenant that created the intent. Subscription status, renewal,
activation and Pro scope checks follow the account if its linked payment setup
changes; IVANA reconciliation and receipt lookups continue to use that saved
payment tenant. Keys remain bound to the account's current linked store.

##### Checkout (purchase or donation)

1. The cart posts product IDs and quantities to `POST /api/webthree/create-payment-intent`
   with an idempotency key. The API prices the cart from its own catalog
   (`lib/checkoutLineItems.ts`), resolves the single owning tenant, saves a
   `CheckoutSnapshot`, and creates the intent on IVANA under that merchant's
   own key. It returns the intent ID and a `checkoutToken`.
2. The browser asks IVANA to build the unsigned transaction, the buyer's wallet
   signs it, and the browser broadcasts it to Solana
   (`src/lib/signSendConfirm.ts` in the storefront).
3. IVANA verifies the transaction leg by leg, and settles it only once it is
   finalized (until then verify answers `TRANSACTION_NOT_FINALIZED` and the
   storefront retries for up to a minute; the buyer is told not to pay again).
4. The browser calls `POST /api/orders` with the checkout token. The API asks
   IVANA whether the intent completed for the right amount
   (`lib/verifyPaidIntent.ts`), then records the order, decrements stock, mints
   tickets and queues emails in one transaction.

Money is shown the way the payment service computes it: net, VAT and the
buyer-paid fee are each rounded to whole cents and then summed, in the
storefront, the PDF receipt and the emailed receipt (`lib/mailer.ts`). Summing
unrounded figures can differ by a cent (10.03 net: 11.79, not 11.80).

If the browser dies after paying, two paths still make the order:

- **Client recovery:** the storefront keeps the pending payment locally and
  re-verifies it on the next visit (`src/hooks/usePendingPaymentRecovery.ts`).
  When that finds the payment completed, checkout clears the persisted cart:
  the cart survives a reload but the intent and idempotency key don't, so a
  kept cart could be paid a second time as a new intent.
- **Settlement:** IVANA records a `payment.completed` event in the same
  transaction as the completion and pushes it to
  `POST /api/webthree/settlement-webhook` (HMAC-signed). As a fallback the API
  polls each tenant's event feed (`lib/paymentSettlementConsumer.ts`). Both
  call `applySettlementEvent`, which checks the event against the saved
  checkout and creates the order through the same path as step 4.

Whichever path arrives first creates the order; the others find it already
exists (`Order.externalOrderId` and `Order.checkoutIntentId` are unique).

**What is acknowledged.** Acknowledging an event takes it out of IVANA's
recovery feed, so the poller only acknowledges what it accounted for. A paid
`wrhse:` checkout with no snapshot, and a publication fee no store has
recorded in `StorePublicationPayment`, are refused instead; after
`PARK_AFTER_ATTEMPTS` polls they are parked unacknowledged and stay in
Payment Resolution. Events for intents WRHSE didn't create are acknowledged.
The webhook is only the fast path: it answers 409 for an event it can't apply
yet. It must never answer 2xx for one: IVANA acknowledges any 2xx as delivered,
which removes the event from the feed and from Payment Resolution. A non-2xx
makes IVANA retry with backoff, and the feed parks it if it never applies. Whether an event is a permanent refusal is
decided around the whole `createOrder` call: it reports some refusals through
`next` but throws others (the payment gate's `AppError` carries `statusCode`),
so both count when they are 4xx. Network, database and 5xx failures, and a
4xx that only means IVANA couldn't be asked (`PAYMENT_VERIFICATION_UNAVAILABLE`),
retry. A refusal that isn't classified as permanent never parks, so it blocks
every later event for that tenant's key.

**Checks belong at intent creation.** Everything that can refuse a sale
(store approved, price set, not sold out, the event not ended, stock) is
checked in `lib/checkoutLineItems.ts` before the buyer pays. An event has
ended a day after its date in UTC, so a buyer still on its last day anywhere
can buy. Refusing after payment strands money, so recording the order checks
the payment against the snapshot, not the catalog's current state. A
donation works the same way: whether the store accepts donations is decided
when its intent is created, and the paid donation is recorded under the
snapshot's tenant even if the merchant has since turned donations off or the
store was blocked.

**A saved cart can outlive its products.** The storefront persists the cart,
so a listing deleted since (or every listing of a deleted store) can still be
in it. `buildCheckoutLineItems` refuses those, and tells the client which ones:
a product id it cannot find, or a store row that no longer exists, throws with
code `CHECKOUT_PRODUCT_UNAVAILABLE` and `details.productIds`, which
`create-payment-intent` passes through in the error body. The storefront drops
those lines and says so. A store that is only `PENDING` or `REJECTED` keeps the
plain 403 and no code, because it may come back and its buyers' carts should
survive. One store per order is enforced here as well: products from two
tenants are refused with 400 ("must belong to the same tenant"), whatever the
client's cart held.

**Blank buyer details.** A buyer may leave name and email empty (a food order is
collected at the stall). IVANA requires both on every payment intent, so
`customerForPayments` in `webthree.controller.ts` fills `Guest` and
`guest@checkout.invalid` into the copy sent upstream only. The saved checkout,
and so the order, keep exactly what the buyer typed, and nothing is ever mailed
to a placeholder: `.invalid` is reserved and cannot be delivered to.

##### Stores: visibility, review and the publication fee

A store is **private** (reachable only through its private link) or
**public** (listed in the marketplace areas). The rules live in
`controllers/store.controller.ts` (`setMe`) and `lib/storeReview.ts`:

| Situation                                                 | Result                                                                                                |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| First save                                                | Always private and usable at once (`APPROVED`), whatever the client asked for                         |
| Save as private                                           | `APPROVED` straight away; private stores aren't reviewed. A rejected store leaves `REJECTED` this way |
| Private → public, no paid year left (or never paid)       | Needs a verified 150 USDC fee, then `PENDING` until an operator approves it in BigB                   |
| Private → public while the current paid year hasn't ended | No new fee (`publicationStillPaid` in `lib/publicationFee.ts`); still `PENDING` for review            |
| Rejected store reapplying as public                       | Needs a new fee every time, since each application is reviewed                                        |
| Approved store whose fee lapsed                           | The daily sweep made it private; paying again relists it **without** a new review                     |
| Blocked                                                   | Only an admin can lift it; the merchant's saves leave the status alone                                |

A save's review fields are worked out from the store as it was read, so the
write is conditional on that status still being current. If an admin blocked
(or reviewed) the store in between, the save matches nothing and answers 409
`STORE_STATUS_CHANGED` instead of overwriting the decision.

The storefront's Terms of Service (`wrhseclient/src/pages/Legal/Terms.tsx`,
section 5) restate the fee and these rules for merchants. Change a rule here
and the Terms change with it.

The fee is paid through a separate intent on WRHSE's own IVANA tenant
(`WRHSE_IVANA_TENANT_API_KEY`). `assertCompletedPublicationFee` checks it
twice: the public receipt for the single 150 USDC `applicationFee` line, and
the tenant-scoped `/settlement` read with WRHSE's key, which only finds
intents WRHSE's tenant created. The public receipt alone isn't proof: any
IVANA tenant, merchants included, can create a matching fee intent and pay it
to itself. The verified fee is then recorded by the store save
(`PUT /api/stores/me`) or the renewal (`POST /api/stores/me/publication-renewal`,
open in the last 30 days of a public store's year). Each payment adds a year
from the later of today and the current end date, so paying early never loses
time. A renewal locks the store row (`SELECT ... FOR UPDATE`) and extends from
the end date it finds there, so two renewals paid at once add two years, not
one. Apart from relisting a lapsed store that was already approved, a
payment never makes a store public on its own: it still needs an operator's
review. The daily sweep (`lib/publicationLapse.ts`) makes stores
whose year ended private and emails the owner.

**Public listings and country.** `GET /api/products` filters by `buyerCountry`
everywhere: for a store or an area, and for a marketplace-wide read (the
homepage rows) through `getApprovedSlugsForCountry`, which keeps GLOBAL stores
and LOCAL stores in that country. A feed that skips it shows listings checkout
then refuses. The storefront's homepage rows send the detected country.

**Catalog search.** `GET /api/products/search` and the assistant use
`searchCatalog` (`lib/productSearch.ts`, `lib/catalogSearch.ts`). The index
matches title, category, description, and the seller's store name, city,
region, country, and area names. Each hit returns `id`, `tenantSlug`,
`title`, `price`, `img`, and a `store` summary (`name`, location, and areas),
or `store: null` when that store row is missing. Archived products stay out
of the index.

**Location.** Country, region and city are all or none. The profile schema
accepts `""` for any of them, because the form sends that for "no location";
the controller stores a blank as `null`. A validation rule added to one of
these fields must keep admitting `""`, or every store without a location
stops being able to save.

**Private links.** The first private save creates a random `shareToken`; it is
kept for the life of the store and never returned by public endpoints.
`GET /api/stores/private/:shareToken` answers while the store is `PENDING` or
`APPROVED`. Once the store is approved **and public**, the storefront sends a
visitor on that link to the public page, so a link the merchant shared earlier
keeps working. Rejected and blocked stores answer 404 like a missing one.

**Category lists.** `GET /api/categories` and `/api/sub-categories` show
only approved public stores' rows, plus a private or in-review store whose
`shareToken` is passed, the same admission as `GET /api/products`. A
merchant's own lists, whatever the store's state, are `GET .../mine`.

**Areas.** A store sells in one or more marketplace areas; the first one sent
is its primary area. Removing an area that still has categorised products is
refused in the console. When the Events area is added, the console also creates a `Tickets` category
in it.

##### One active fee intent per purpose

The store publication fee and an advertising draft's fee each have at most one
payable intent at a time (`lib/feeIntentReservation.ts`, table
`FeeIntentReservation`, migration `20261013210000_fee_intent_reservation`).
A browser's idempotency key only protects that tab's retries: a second tab or
device sent its own key, got its own intent, and both could be paid while only
one fee was applied, with no refund.

- The scope is `store-fee:<tenantSlug>:<userId>` or `ad:<submissionId>`. The
  reservation names the current intent; a live, unpaid one is handed back
  (`reused: true`) instead of creating another.
- A paid intent that was never applied answers `FEE_ALREADY_PAID` with its id,
  so the client finishes it rather than paying again. A paid one that was applied
  (a store's year extended) lets the next year start a new intent.
- A replacement is made only when the old intent can no longer be paid: gone,
  `expired`, or past its expiry by five minutes (a built transaction's blockhash
  window), or the merchant's own cancelled wallet attempt, which the browser
  names in `replaceIntentId` (it must be the intent the reservation holds, and
  still unpaid). A payment service that can't be asked fails closed.
- The payment service's idempotency key is derived from the scope and the intent
  being replaced, not taken from the browser, so two requests racing for the same
  replacement get the same intent.
- Until the migration is applied the endpoints behave as before (the browser's
  key) and log a warning; they don't fail.

##### Homepage advertising

A merchant pays **5 USDC** for one monthly submission of up to **three**
photos; an admin chooses **one** of them to run in one of the homepage
carousel's five slots for that month (the other two are "Not selected"). Code: `lib/advertising.ts`, `controllers/advertising.controller.ts`,
tables `AdSubmission`, `AdPhoto`, `AdSubmissionPayment`, `AdPlacement`
(migration `20261013120000_homepage_advertising`).

- **Three separate states.** Payment (a verified `AdSubmissionPayment`),
  review (`AdSubmission.status`: DRAFT, SUBMITTED, ACCEPTED, REJECTED, and
  per-photo PENDING/ACCEPTED/REJECTED) and display (Scheduled, Live or Ended,
  derived from all placements, never stored). An accepted submission can be
  any of the three display states.
- **Photos roll on.** A placement starts at its month (or at approval, if
  later) and stays in its slot until a newer placement in the same slot
  starts, or an admin or editor takes it down. A take-down (or the store no
  longer being approved) leaves the slot to the default photo
  until the next placement there starts: the photo it had replaced never
  comes back. A month ending never takes a photo
  down, so a slot is never emptied for lack of a new selection.
  `AdPlacement.endsAt` only records the end of the paid month.
  `placementStates` in `lib/advertising.ts` derives Scheduled / Live / Ended
  and when each ended; the schedule view shows a photo that carries over as
  "Continues from <month>".
- **Months are Africa/Nairobi calendar months.** Photos run from the first
  instant of the month to the first instant of the next. Submissions for a
  month close at the end of the 20th of the month before. The deadline is
  enforced when the draft is created; a payment already on its way is still
  completed. Two months are open at a time. A submission still unreviewed when
  its month starts can be approved late: the placement then starts at
  approval.
- **One open submission per store and month**, a partial unique index
  (`WHERE status <> 'REJECTED'`), so a store that was rejected may pay again.
  An unpaid draft is replaced by a new one unless a payment was started in the
  last 2 hours (`pendingIntentId`), because that payment may still land.
- **Photos are exactly 1600 × 1896**, JPEG, PNG or WebP, up to 5 MB. The
  storefront crops the merchant's original to that size in the browser and
  uploads the result to Cloudinary; the API accepts only an untransformed
  upload in WRHSE's own account (`CLOUDINARY_NAME`) and checks its
  dimensions, format and size against Cloudinary's own record (`fl_getinfo`),
  never the client's claim. The admin therefore reviews the very file the
  carousel shows, resized per screen by Cloudinary's delivery transforms
  (800 and 1600 wide).
- **Payment.** `POST /webthree/create-advertising-fee-intent` builds a 5 USDC
  `advertisingFee` intent (IVANA: exactly 5 to the treasury, plus 16% VAT and
  the 1.6% transaction fee, so 5.88 is paid) with reference
  `ad-submission:<tenantSlug>:<submissionId>`. It is a different line item
  type from the 150 USDC `applicationFee`, so one can never satisfy the other.
  The 5 USDC AI agents Pro subscription is a third type, `agentProFee`, pinned
  to exactly 5 in IVANA the same way. `POST /advertising/submissions/:id/submit`
  verifies it the same two-sided way as the store fee (the public intent and
  WRHSE's own tenant's settlement read) and marks the draft SUBMITTED. The
  settlement consumer does the same from IVANA's feed, so a merchant who paid
  and closed the tab still ends up SUBMITTED. The unique `intentId` stops one
  payment buying two submissions. A paid event nothing can apply (draft
  deleted, already paid with another payment) parks in Payment Resolution with
  its own wording. Solana only, like the store fee; the wallet's network fee
  is shown separately by the wallet.
- **Review** (admins and editors, `requireEditor`: the `EDITOR` staff role
  opens BigB's Advertising section and nothing else; a field agent has no
  part in it. Granted with `scripts/grant-role.ts <email> editor`). One decision per photo, and
  at most one photo is accepted (into a slot 1-5). The others are "Not
  selected" and need no reason; if none is chosen, each needs a reason the
  merchant sees. Approval creates the placement in the same serializable
  transaction. A partial unique index allows one live placement per month and
  slot. Taking a photo down
  early frees its slot and keeps the record. Accepting needs the store to be
  approved. Listed or private does not matter: a private store (reachable
  only by its share link) can submit and run too. A month that has ended
  cannot be scheduled.
- **Public carousel.** `GET /api/advertising/carousel` returns, for each
  slot, the newest started photo whose store is still approved (listed or private),
  with `Cache-Control: max-age` of at most 60 seconds and never past the next
  scheduled start. The storefront slider fills each slot it gets and keeps the
  default photo for the rest (and for a photo that fails to load), so the
  prerendered homepage needs no rebuild when a month changes.

##### Usernames

Login resolves an identifier as `username OR email`, so a username must never
look like another account's email. Registration restricts usernames to
letters, numbers, underscores and periods (3 to 30, lowercased), which rules
out `@`. A profile edit (`PUT /api/account/me`) applies the same rule to a
new username; one the account already has is accepted unchanged, because
older clients send it back on every save and accounts from before the rule
may not match it.

##### Account deletion

`DELETE /api/account/me` (password required) removes everything in one
transaction, with nothing kept for audit: `lib/accountPurge.ts` deletes the
store's catalog, orders, tickets, checkout snapshots, publication payments and
reports against it; the audit events that name the account or its tenant
(`AccountSecurityEvent`, `StoreAuditEvent`, `TicketEvent`, admin events about
it, with the account's admin-actor records anonymised); and the mailing-list,
contact and support-chat rows matched by email or user id. The store,
payment key and user then go, and the `User` and `Store` cascades take the
reviews, shares, team links, conversations and scanner devices. The deletion
writes no audit event of its own. A pending HBX reward claim blocks it (409
`REWARD_CLAIM_PENDING`) until it settles, and so does any order not yet
collected or unused ticket (409 `ACCOUNT_HAS_OPEN_ORDERS`): buyers hold
collection codes and tickets for what they paid, and WRHSE holds no funds to
refund them from. Refunded orders and tickets for events already over do not
count.

**One record is kept on purpose: the reward ledger's eligibility row
(`RewardAccount`).** Deleting it would let the same email delete its account,
sign up again and earn the signup and mailing-list rewards a second time, and
the payout campaign has a fixed number of slots. The purge anonymises it
instead: it nulls the account link, the user reference, the wallet address, the
transaction signature and any error text, and keeps the keyed email
fingerprint (an HMAC that needs a server secret to reproduce), whether each
reward was granted, and the claim's id, amounts and status. The mailing-list
reward's marker used to live on the subscriber row, which is deleted, so the
purge copies it to `RewardAccount.mailingListRewarded` first. When the same
email signs up again, `grantSignupRewardOnce` finds the row, grants nothing and
links it to the new account. The Privacy page, the delete dialog and the
profile panel disclose this; keep them in step if the kept fields change.

**When you add a table that holds an account's, email's or tenant's data,
add it to `purgeAccountData`**; the test in `account.profile.test.ts` lists
what must be touched. Out of the API's reach: images on Cloudinary, IVANA's
payment records, on-chain transfers, and wallet-keyed bookkeeping with no link
to an account (`Redemption`, `SupplierPayout`, `VatTransaction`). The
storefront's Privacy page says so.

**Products carry `tenantSlug` as a plain string, not a foreign key, so
deleting a store row never removes them.** Before `purgeAccountData` shipped
(5 October 2026) a deleted account left its products and categories behind
under the old slug, invisible because no store approved them. A store later
created under the same slug (it derives from the account) would have inherited
them. One such product and category were found by a read-only query for
products whose `tenantSlug` matches no `Store` and deleted by hand on
7 October after checking the tenant had no orders. If deletion is ever changed
or a second delete path added, re-run that query (products and categories whose
slug is absent from `Store`) rather than assuming the purge covered it.

##### Tickets and collection

A merchant who resolves an oversold order as `REFUNDED` has paid the buyer
back, so its entitlements stop working: the collection code (`collect`) and
every ticket of that order (`redeem`, `markAdmitted`) answer 409
`ORDER_REFUNDED`. The check is made when the code is used, from the order's
`oversoldResolution`, so there is nothing to update when the refund is
recorded.

Event purchases mint ticket codes. Merchants and their staff scan them at the
door (`POST /api/tickets/:code/redeem`); a conditional update means two doors
can't both admit one ticket, and a scan ID tells a resent scan from a second
scan. Physical orders are collected with a collection code
(`POST /api/orders/collect/:code`) the same way.

**An order of only tickets has nothing to collect, so its tickets are its
delivery.** `syncOrderDeliveryFromTickets` (`lib/ticketOrderDelivery.ts`)
marks it `DELIVERED` once every ticket on it is admitted, and back to
`PLACED` if an admission is undone. It runs after the admission commits (the
scan, `markAdmitted` and `unredeem`), never inside it, and a failure never
fails the admission. An order with physical lines is left to its collection
scan, and a donation has no tickets.

**Where a buyer's codes live.** The checkout's success screen builds the PDFs
in the browser: tickets carry one QR each (a `/verify/:code` URL) and the
receipt carries the collection QR (`/collect/:code`). The same codes are also
in the order emails (`lib/mailer.ts`), as text the door or stall can type in.
So the PDFs are the convenient copy, not the only one: nothing may hold a buyer
on a screen until a PDF downloads if building it fails. The QR landing pages
never redeem and never say whether a code is valid, so a public URL can't be
used to test guessed codes.

**Order types.** The merchant's order list (`GET /api/orders`) returns
purchases **and donations**. A donation is saved as `DELIVERED` with one line,
`{ type: "donation", storeId, amountUsdc }`, and no product, title or
quantity, so every view of order lines has to handle that shape.

##### Rewards

Accounts earn points from sign-up (`lib/signupRewards.ts`), joining the
mailing list (`lib/newsletter.ts`) and operator awards in BigB. A claim
converts points to HBX through IVANA's rewards service
(`IVANA_REWARDS_URL`, `IVANA_REWARDS_SERVICE_KEY`); claims are keyed by
signature and claim ID so a retry can't pay twice. IVANA computes the HBX
amount from points and its configured conversion rate, enforces per-claim,
per-wallet daily, and global daily caps, and returns the settled amount that
WRHSE stores; WRHSE does not send an amount as payout authority.

These are reward-claim payout limits, not checkout spending limits. Separately,
IVANA now enforces a 30,000-HBX daily cap per payer wallet for WRHSE HBX
transaction builds across WRHSE merchant-reference prefixes. The wallet/day
reservation and intent claim share a Postgres advisory transaction lock;
completed payments and active pending or signed attempts count, while expired
or failed attempts release only after any signed-attempt lease is cleared.
This limit uses the existing payment amount and mint-decimal fields and adds no
runtime variable. WRHSE's current EVM checkout accepts USDC only. Tenant-funded
loyalty accruals after eligible payments are a separate flow; IVANA caps them
at 1,000 tokens per payment and 1,000 tokens per tenant per UTC day.

The 1,000-point sign-up bonus is given once per inbox, not once per address.
`normalizeEmailAlias` folds `+tag` suffixes and, for Gmail and Googlemail, dots,
and `aliasAlreadyRewarded` looks in the users table for another account on the
same inbox that already received it. The reward ledger stays keyed by a hash of
the exact address, because changing that key would orphan every existing reward
account. The SQL in `aliasAlreadyRewarded` must stay in step with
`normalizeEmailAlias`.

##### Transactional email

Every email goes out through Resend from `lib/mailer.ts`, with a plain-text body
beside the HTML. The three code emails (sign-up confirmation, login and team
member) are rendered by `renderOtpEmail` in `lib/otpEmail.ts`: a black
hang-tag layout with the wordmark header, one tile per digit, a perforated edge
and a stub whose barcode is drawn from the code's own digits. It uses tables and
inline styles only, since mail clients strip `<style>` and ignore flex and grid,
and system fonts, since the storefront's face can't be loaded in mail. Everything
brand-specific lives in one `Brand` object (`WRHSE_BRAND`), so IVANA can copy the
file and pass its own; the purple `pass` variant exists but is not used. The code
and every heading are escaped, and callers escape anything user-supplied that
they put in `intro`. Text buyers and merchants read carries no em dashes:
`lib/noEmDash.test.ts` lists the files that are checked, and a new file that
writes such text belongs on that list.

##### Paying on another chain (EVM)

Solana stays the default and its flow is not touched. WRHSE's current EVM checkout design uses Arc and USDC only. Arc's payer-bound quote is settled through `ArcPaymentRouter`: one EIP-5792 atomic batch combines exact USDC approval with the quote-bound router call, and the router pays every recipient atomically. IVANA verifies the emitted `Payout` events. HBX remains Solana-only. The client and IVANA engine retain Base and Polygon transfer-mode branches for compatibility, but those are not part of the current WRHSE buyer-facing design.

- The checkout snapshot and the order record the chain (`paymentChain`, default `solana`), so old rows and the previous API version stay correct. A durable `EvmCheckoutAttempt` row, keyed by the client's idempotency key, lets a lost response retry the same attempt.
- A chain is offered for a product's merchants only when each has saved an EVM receiving address (one `0x` address serves every EVM chain) and the chain is ready on IVANA. Consignment items additionally need the supplier's EVM wallet.
- Supplier wallets live in two different places, on purpose. **Solana:** the supplier's wallet is part of the product (`Product.supplierWallet`, set by the merchant in WRHSE's product form). WRHSE sends it with each line item, and IVANA validates it and pays the supplier's share straight to it, so IVANA keeps no Solana supplier list and its dashboard has no Solana supplier field. **EVM:** a product carries only that Solana address, so the merchant maps each supplier to a `0x` address on the IVANA dashboard's Wallets & mints page, one line per supplier, keyed by the supplier's Solana wallet exactly as it appears in the catalog. A consignment item is offered on an EVM network only once its supplier has such a line. Once EVM is set up, adding or changing one of these lines needs the account password, like moving the receiving address, because it redirects revenue; removing one or re-saving it unchanged does not.

The following transfer-ledger rules describe the retained non-Arc compatibility
mode. They do not describe Arc, whose router execution is all-or-nothing:

- Legs are separate transactions unless the wallet batches them (EIP-5792), so a buyer can stop part-way. IVANA reports which legs are paid; a part-paid or late intent becomes `underpaid`, is never replaceable, and appears on the merchant's Wallets & mints page for a refund. Only an intent with nothing on chain, past its expiry at the chain's configured finality, is `expired` and safe to replace.
- Plain transfers cannot say which quote they pay, so two open quotes with the same chain, payer, recipients and amounts would compete for one payment. The older quote always keeps it: a twin is refused until the older has expired on chain with nothing paid. Never let a newer quote replace an older one; a wallet address and a cart are public, so that would let anyone redirect a buyer's payment and order to their own checkout.
- A quote only counts transfers mined after the block that was latest when it was made (`startBlock` is that block plus one), so money sent before a quote existed can never be its payment. Money held for a refund reserves its transfers in `evm_legs`, so no later quote can claim it either.
- The open-quote key is the set of (recipient, amount) pairs, sorted, because verification accepts the transfers in any order: the same consignment suppliers in another order are still a twin. Open quotes are compared by their legs, not by stored key, so quotes saved under an older key meet a reordered cart too. The one exception to "never replace": the checkout that opened an unpaid quote may replace it by sending that quote's own attempt key (`replacesAttemptKey`, which only that browser has), and only while nothing has been sent for it.
- Only a settled transfer is owed back. A paid transfer counts toward a refund once it has its confirmations, and a late or duplicate one once it is final at the configured finality; until then the quote stays open (or the check defers) and the watch looks again, so a reorg cannot leave a refund behind. A newer quote for the same transfers owns what is mined from its own start block on, and block numbers are only compared among intents of the same chain (money mined before that is still the old quote's).
- A payment completes on its own legs only. A duplicate of a leg is looked for afterwards, never at completion: a chain-only watch on each completed payment (kept for an hour after the quote's expiry, restored on restart, no database read unless more matching transfers than the payment's legs appear) calls `reconcileExcess`, and `ledger.addExcess` records the extras in one transaction. The extra is stored in `settlement.excess`, reserved in `evm_legs`, shown in the dashboard and BigB as an extra to refund (the order is untouched) and closed with Mark refunded. It defers while another open quote from the same payer on this chain started at or before the transfer's block, since that quote may be the one it pays (two paid carts can share VAT and fee transfers), and it refuses a transfer another intent owns. Attribution is a rule, not a certainty: plain transfers cannot say which quote they pay.
- A transfer another intent owns is never this one's, on time or late. An expired quote with late money waits while a newer open quote from the same payer exists, since that quote may claim the transfer; the late watch keeps its scan position until the money is accounted for, so a database outage cannot lose it.
- A held (`underpaid`) payment keeps being reconciled and watched, and the refund owed grows with every further transfer: every received event counts (two equal transfers to one leg are two refunds) and every event is reserved in `evm_legs`. Growth waits while the same payer has a newer open quote, which may own those transfers. `hold()` locks the intent's row and decides inside one transaction, from what is stored then (a transfer another intent owns, or a newer open quote that could claim these transfers, writes nothing and defers; a completed payment is never held; concurrent holds are united, never overwritten), and a deferred late-payment check rewinds the watch that is registered at that moment, since `reconcile` re-registers it as a new object. Restart recovery pages through every pending, recently expired and completed intent, with no row cap, using the database's exact timestamp text as the cursor (a JavaScript `Date` keeps only milliseconds, so rows sharing a millisecond repeated forever).
- Every recorded payment has a permanent identity, `<hash>#<intent id>`, that belongs to the intent alone. Any scheme that depends on which sibling completed first is unsafe: event sequences are global but only locked per merchant, so the order can differ between commit and sequence. Records written before this identity existed hold the bare hash; only the first payment that completed on that hash may match one (by payer, chain and amount), because the old scheme gave the bare hash to whichever was recorded first, so a different payment on the same hash is never skipped.
- The one-open-quote rule is enforced by the database (a partial unique index on the legs key over open quotes), not only checked in code, because a check followed by an insert lets two simultaneous requests both through.
- An expired quote can still receive money (a wallet can broadcast late). It is never counted as a payment, but IVANA keeps looking for an hour after expiry; anything found moves it to `underpaid`, which the merchant refunds. The watch asks only the blockchain node (payer, transfers and block window are kept in memory, and each check scans only new blocks); the database is read once, and only when a late transfer is actually seen. That matters on Neon's free plan, where any query more often than every five minutes keeps the compute awake. A newer quote for the same transfers ends the watch, since what is sent after it is that quote's payment.
- A transaction hash does not identify one payment (a smart-wallet bundle can carry several buyers' transfers); payments are identified by their transfers (transaction hash plus log index).
- Completed EVM payments are also written into IVANA's payment, VAT and supplier-payout tables with `chain = evm:<chainId>`, which is what the merchant dashboard's Chain column shows.

##### Merchant agents (MCP)

A merchant can give an AI agent (Codex, Claude Code, Copilot and other MCP
clients) a scoped key and let it work on their store. The endpoint is `/mcp` on
the API itself (Streamable HTTP), with image uploads at
`POST /api/merchant-agent/images`; keys are managed in Profile → AI agents
(`/api/merchant-agent-keys`). Code: `lib/merchantAgentKeys.ts`,
`lib/merchantMcpTools.ts`, `lib/agentGate.ts`; reference in
[MERCHANT-MCP.md](MERCHANT-MCP.md). Merchants with Pro can also grant
`agent-chat:worker` so a local Codex process (`wrhse-merchant-agent`) heartbeats
and claims **Talk to my agent** jobs at `/api/merchant-agent-chat`. WRHSE stores
the thread; the worker runs the model and calls `/mcp` itself. Presence is
`lastSeenAt` on `MerchantAgentWorkerPresence`, not in-memory. Chats are
disposable like live support. Code: `lib/merchantAgentChat.ts`. Set
`MERCHANT_AGENT_CHAT_ENABLED=false` to disable the lane.

- **A key is a bearer credential bound to one merchant.** Its secret is 256 bits
  of randomness stored only as a SHA-256 digest, shown once, and checked in
  constant time. It stops working if the merchant's payment setup is removed or
  rebound, after 90 idle days, after 90 days from creation, or when revoked.
  Creating and rotating keys requires the merchant's current password. A
  merchant holds at most 10 working keys. Issuance and rotation lock the
  account row and validate the password and requested scopes in the same
  transaction as the key change; creation also checks the key limit there.
  This serializes key changes with concurrent issuance and account recovery.
  The key form submits the password exactly as entered; a rejected password
  must be corrected or reset through account recovery before key issuance can
  continue.
- **Permissions are scopes, chosen per key.** `catalog:read` (store and catalog
  data and approved public marketplace storefronts, no private marketplace
  search or buyer information; includes `create_checkout_link` for a
  shareable cart built from the agent's own products or one approved public
  store), `catalog:draft`
  (private drafts; `catalog:write` also satisfies it), `catalog:direct_publish`,
  `checkout:purchase` (opt-in authorization for customer-operated buyer
  checkout intent creation), `orders:manage` (archive and
  restore, audited), `catalog:write`, `catalog:publish` (Pro-only),
  `catalog:manage` (categories), `store:write` (profile),
  `orders:read` (Free or Pro; orders and tickets carry buyer contact details),
  `messages:read` (Free or Pro) and `messages:write` (Pro) for private buyer
  conversations, and `agent-chat:worker` (Pro) for the local chat worker.
  Every MCP tool checks its scope first and reads only the key's own tenant.
- **Pro payment intents are serialized per merchant.** A Postgres advisory
  transaction lock protects intent lookup, creation and reservation, so
  concurrent tabs reuse an active pending intent. A replacement is created
  only after the previous intent is known to be dead or retired; an attempt
  that may still settle is not replaced.
- **Gate before body.** The IP limiter, the key check and the per-key limiter
  run before the 8 MB MCP and 5 MB image body parsers, so a caller without a
  valid key never makes the server buffer a body.
- **Recovery takes keys away.** A password reset and an admin email change
  revoke every key on the account in the same transaction as the session
  version bump (`recordAccountRecovery`): a key minted by whoever had taken the
  account over must not outlive the recovery.
- **Writes are bounded and attributable.** Each key is limited to 25 agent
  write requests per UTC day, including image uploads. Postgres enforces the counter atomically; the API
  records each write request's key, tool and optional target ID for 90 days,
  without retaining tool arguments. Merchants can review the latest 100
  requests in Profile → AI agents. An admitted request may still fail in its
  tool handler; scopes and the budget do not provide per-action approval.
- **Listings stay private until published.** New products and events are drafts;
  publishing is its own scope; screenings are not created by agents.
- **Checkout links use the existing client handoff.** `create_checkout_link`
  serializes catalog-backed cart display data into the storefront's `cart`
  parameter, accepts the agent's own products or products from one approved
  public store, checks the cart and checkout constraints before returning the
  URL, and does not reserve stock or create an order. The order API remains
  authoritative for prices and inventory when the buyer checks out.

#### Background work in the API

Started in `app.ts` when the server starts, stopped on shutdown:

| Job                       | File                               | Interval                                                                                                                      | Purpose                                                                                                 |
| ------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Settlement consumer       | `lib/paymentSettlementConsumer.ts` | 1 min with events, 60 min idle, backoff on failure (max 15)                                                                   | Fallback for the settlement webhook                                                                     |
| Order email worker        | `lib/orderEmailOutbox.ts`          | Woken by new orders; timer for waiting jobs                                                                                   | Sends order and ticket emails; up to 8 attempts within 23 h                                             |
| Publication lapse sweep   | `lib/publicationLapse.ts`          | Daily                                                                                                                         | Makes stores whose fee lapsed private                                                                   |
| Keep-alive ping           | `lib/keepAlivePing.ts`             | 5 min, except 05:00-06:00 EAT                                                                                                 | Keeps Render awake outside the daily sleep window; touches the database only when `KEEP_DB_WARM` is set |
| Database recovery         | `lib/databaseRecovery.ts`          | On connection loss, 5 s to 60 s backoff                                                                                       | Reconnects after Neon suspends or drops                                                                 |
| Cinema reservation worker | `lib/cinemaReservations.ts`        | One read at startup, then only while a hold exists (sleeps to the earliest hold's next change, 1-30 min); woken by a new hold | Releases or settles held screening places; idle API makes no Cinema reads                               |

The email worker doesn't poll. After each run, including the one at
startup, it sets a timer for the earliest waiting retry or leftover lease
(`nextEmailJobDelay`), so jobs from before a restart are still sent; with
nothing waiting it sets none.

The settlement consumer allows 120 seconds for that tenant lookup, so an IVANA
cold start can finish before the backstop gives up. Interactive tenant lookups
keep the 10-second deadline. The Solana feed request itself times out at 10
seconds. The EVM feed times out at 20 seconds, above the IVANA EVM gateway's
15-second engine deadline. A key IVANA rejects with 401 or 403 is recorded in
`PaymentKeyFailure` and skipped for that sweep (`lib/paymentKeyFailure.ts`);
BigB lists those rows from `GET /api/admin/payment-key-errors`. A later
successful poll for the same tenant clears the row. One rejected key does not
fail the other tenants.

The settlement consumer keeps its place in each IVANA feed per **IVANA
tenant**, not per API key (`PaymentEventCursor.tenantKeyHash` holds a hash of
the engine and tenant slug, which `GET /tenants/me` resolves once per key).
IVANA's feed returns every event after the cursor, acknowledged or not, so
when the place was keyed by the API key, rotating a key restarted the feed
from the tenant's first event and re-applied its whole payment history.
Orders survived that (`externalOrderId` is unique), but an old payment with
nothing to apply to raised alerts, and a checkout that had been closed
without an order on purpose would have gained one. The first poll for a
tenant carries over the cursor its key had before this change.

Neon suspends compute after 5 minutes idle and the plan has a compute budget,
so anything that queries the database more often than that keeps it awake.
`GET /health` never touches the database; `GET /health/db` does.

#### Trust boundaries

- **Browser → API:** cookie session for accounts; public routes are
  rate-limited (`lib/rateLimit.ts`); CORS accepts exact origins only.
  Store and product embeds are a separate frame exception: the Worker may
  allow only verified exact HTTPS origins from
  `GET /api/stores/embed-policy/store/:tenantSlug` or
  `GET /api/stores/embed-policy/product/:id`. A missing or failed policy
  keeps the page frame-denied. Merchants prove an origin with a DNS TXT
  challenge on `/api/stores/me/embed-origins`.
- **Browser → IVANA:** intent-scoped, no credentials. The intent ID is the
  only thing the browser holds.
- **API → IVANA:** the merchant's tenant key (per store) or WRHSE's own key
  (publication fees), server-side only.
- **IVANA → API:** the settlement webhook, verified with
  `SETTLEMENT_WEBHOOK_SECRET` (timestamped HMAC-SHA256); service routes use
  `SERVICE_API_TOKEN`.
- **Request validation:** `middleware/validate.ts` rejects a request containing
  any array over 1,000 items before passing it to Zod. No current schema accepts
  more than 500 items. Zod 3 retains an issue for every invalid array element,
  so parsing an oversized array can use excessive memory; the iterative guard
  also stops after 100,000 visited values. If a future schema needs larger
  arrays, review and raise `MAX_ARRAY_ITEMS` deliberately.
- **Operators:** `isAdmin` is re-read from the database on every request and
  can only be granted with database credentials (`scripts/grant-admin.ts`).
- **Rules that keep limits honest (fifth review).**
  - A rate-limit key is never something the caller can invent. The checkout
    limiter keys on IP and adds the wallet only when it is a real base58
    address, so rotating made-up strings gains nothing and someone else's
    public address can't spend their budget from another network.
  - Re-issuing an OTP never hands out a new guess budget
    (`otpReissue` in `auth.controller.ts`): no new code within 30 seconds, the
    attempts spent carry over, and a code locked by wrong guesses stays locked
    for `OTP_LOCK_REISSUE_MS` (two minutes) after it was issued, then a new code
    with a fresh budget may follow. Waiting out the whole ten minutes would let
    anyone who knows a username keep its owner locked out by spending five wrong
    guesses on the live code; two minutes caps the owner's wait while a guesser
    still gets only five tries per two minutes per account. This applies to login
    and to sign-up confirmation.
  - Serializable transactions that a double-click can collide on go through
    `retrySerializable` (`lib/serializableRetry.ts`); a P2034 is retried, any
    other error is not.
  - Scanner devices are recorded by `touchScannerDevice`
    (`lib/scannerDevice.ts`): validated id, at most 20 per account, and
    `lastSeenAt` moves at most every 5 minutes. A rejected device never fails
    the request.
  - A settlement event's amount must be a finite number that matches the
    checkout; `NaN` compares false to everything, so a bare difference check
    would pass it.
  - An error raised by `verifyPaidIntent` is an `AppError` and carries
    `statusCode`; only `lib/checkoutLineItems.ts`'s `fail()` uses `status`.
    Check `instanceof AppError` rather than either field.
  - Numeric ids in the path are checked with `Number.isSafeInteger`;
    `isFinite` lets `1.5` through to Prisma, which answers 500.
  - A Prisma filter is only valid for the column's real type. `eventDate` on
    a ticket is required, so `{ eventDate: null }` is rejected at runtime,
    which a mocked test can't see: it made every account deletion answer 500
    "Could not delete your account" until the filter was fixed. Run a new
    query shape once against a real database before relying on it.
  - A locked OTP keeps its lock. `recordWrongOtpGuess` removes only the hash of
    a code that used up its guesses; the expiry and the spent attempts stay, and
    `otpReissue` checks the attempts before it looks at the hash. Clearing the
    expiry too made a locked code look like no code and handed out a fresh
    budget at once. The only way out of a lock is the two-minute rule above,
    measured from the expiry minus the TTL.
  - A refund check that matters is part of the write, not a read before it.
    The collection claim, ticket admission and manual admission all filter on
    the order not being refunded; when the claim fails on an order that is now
    refunded, the answer is `ORDER_REFUNDED`, not "already used".
  - Removing an area from a store is refused (409 `AREA_HAS_PRODUCTS`) while
    the store has products filed under it, through a category or directly (an
    uncategorised product keeps its own `areaId`). The storefront asks first;
    the API enforces it from the database.
  - Deleting a store is refused while a payment could still arrive for it.
    Beyond uncollected orders and unused tickets (`ACCOUNT_HAS_OPEN_ORDERS`),
    a checkout snapshot with no order yet and under an hour old blocks it
    (409 `ACCOUNT_HAS_CHECKOUT_IN_PROGRESS`): the snapshot is what a paid order
    is built from, and the payment service's intent lives 15 minutes by default.
    Older abandoned checkouts don't block. An order of only tickets whose events
    are all over stops counting, as the ticket count does; goods keep blocking
    until their collection scan.
  - A new sign-up code for an address is a reissue. Registering again for the
    same email follows `otpReissue` like a resend: a locked code stays locked
    for two minutes after it was issued, a code can't follow the last within the gap, and the spent
    guesses carry to the new row. Only a sign-up whose email never went out
    (hash and expiry both cleared) starts fresh.
  - Issuing a code is a guarded write. A resend or a login code writes only if
    the hash, expiry and attempts are still what it read, and answers "too
    soon" otherwise, so a guess that locked the code in between is never
    overwritten with a stale count.
  - A payment service that can't be asked is not a verdict. The settlement
    consumer's `next` callback passes `PAYMENT_VERIFICATION_UNAVAILABLE`
    through unwrapped, like its outer catch, so a provider 404 keeps retrying
    instead of parking the paid event after three polls.

#### Environments

There is one production environment.

**Built for cold starts.** Render idles the service after a quiet spell, and
the first request then takes about a minute while it starts. The API's
five-minute keep-alive pauses from 05:00 to 06:00 East Africa Time
(`Africa/Nairobi`); Render's inactivity timeout means it may take up to 15
minutes after the last request to sleep, and real traffic can postpone that.
There is no scheduled wake: the first real request after the pause starts
Render and may incur that cold start. Everything that calls the API allows
for a cold start: the storefront build wakes it first
(`scripts/wake-api.mjs`, up to 2 minutes) before the sitemap and prerender
steps read the catalog, and the storefront's reads retry with a wake-up
backoff so pages keep loading while it starts.
Local development runs the storefront
(`:5173`), the API (`:1337`) and IVANA (`:1338`). **A local `.env` can point at
the production Neon database and a live IVANA**; check `DATABASE_URL` and
`PAYMENTS_API_URL` before running scripts or tests that write. The
`test:*:db` lifecycle scripts create real rows and must only run against a
scratch database.

---

## Operations, rollback and recovery

### WRHSE API: operations

_Source: `merchantwrhse/wrhseapi/docs/OPERATIONS.md`_

### WRHSE operations: deploy, rollback and recovery

The production runbook for the WRHSE stack. Read
[ARCHITECTURE.md](ARCHITECTURE.md) first for what each piece does.

Commands are PowerShell unless marked otherwise. Never paste a secret value
into a ticket, chat or commit; this document names variables, never values.

#### 1. How each piece deploys

| Piece                               | Trigger                                                                                                                                                                                                   | Gate before it ships                                                                                                                                                                                                                                                                                                                                        | Where to watch                                      |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Storefront (`wrhseclient`)          | Manual deploy from an authenticated checkout with `npm run deploy`. A push to `main` runs GitHub CI but does not confirm a production deploy.                                                             | `npm run deploy` runs lint, typecheck, type-suppression and style checks, translation validation, coverage tests, dependency audit, production build, catalog generation, header and bundle checks, then publishes with `wrangler deploy`. If Workers Builds fails while cloning the repository, its build command has not run; use the manual deploy path. | Cloudflare → Workers → `wrhseaifront` → Deployments |
| Android APK                         | Manual build in Android Studio ([android/RELEASE.md](https://github.com/SteveTambo/wrhseaifront/blob/main/android/RELEASE.md)), published as `public/downloads/wrhse.apk` with the next storefront deploy | Manual checks in RELEASE.md                                                                                                                                                                                                                                                                                                                                 | —                                                   |
| API (`wrhseapi`)                    | Push to `main`; Render auto-deploys on push                                                                                                                                                               | GitHub Actions normally runs type, unit, database lifecycle and audit checks. Billing has blocked Actions since 2026-10-04; Render deploys on push, so run checks locally.                                                                                                                                                                                  | Render dashboard → the API service → Events         |
| Database schema                     | **Manual**: Render does not run migrations                                                                                                                                                                | Review the migration SQL                                                                                                                                                                                                                                                                                                                                    | `npx prisma migrate status`                         |
| BigB (`wrhseadmin`)                 | Push to `main` (Workers Builds) or `npm run deploy`                                                                                                                                                       | `npm run deploy` only builds and deploys. GitHub CI (typecheck, tests, build) runs separately and does not block the deploy, so run `npm run typecheck` and `npm test` before pushing                                                                                                                                                                       | Cloudflare → Workers → `bigbwrhse`                  |
| IVANA and its dashboard             | Their own repos; see IVANA's documents                                                                                                                                                                    | —                                                                                                                                                                                                                                                                                                                                                           | —                                                   |
| Checkout SDK (`ivana-checkout-sdk`) | `npm publish` by hand (needs the npm account's two-factor code)                                                                                                                                           | `prepublishOnly` runs the tests with the coverage floor; GitHub CI runs the same on every push                                                                                                                                                                                                                                                              | npm → `@habix/ivana-checkout`                       |

A CI-gated deploy was built and parked after the hackathon: the job is in
`ci.yml` at commit `939d3d7`, and the `CLOUDFLARE_API_TOKEN` /
`CLOUDFLARE_ACCOUNT_ID` repository secrets are in place. The current storefront
release procedure is the manual `npm run deploy` path above; a Git push or a
failed Workers Builds clone is not a production deploy. Restoring CI-gated
publishing requires disconnecting the Worker's Git build and will take about
8 minutes from push to live.

##### API dependency audit exceptions

`npm run audit:ci` accepts only explicitly listed, advisory-specific
exceptions with an owner, reason and expiry; it does not exempt a package from
future advisories. As of November 27, 2026, the API has no active
high/critical dependency advisory exception and runs Zod 4.6.7. Request arrays
over 1,000 items are rejected before Zod parsing and JSON request bodies remain
capped at 1 MiB.

Prisma 7.10.1 pins `effect` 3.20.0, which is affected by GHSA-7589-6fvf-x4pw.
The root `effect` override keeps Prisma on its current major version while
forcing the patched 3.22.1 release. Remove the override once Prisma publishes
a version that pins `effect` 3.22.1 or newer.

##### Release order

1. **Database migration first**, if the change has one (section 3).
2. **API**, once the migration is applied. Wait for Render to report the
   deploy live.
3. **Storefront and BigB**, after the API they depend on is live.
4. **Android APK** last, and only when the storefront change needs a native
   update. Installed apps keep their old build until the user updates, so API
   changes must stay compatible with the oldest APK still in use.

Changes should be backward compatible across one release, so any one piece can
ship or roll back without the others. When that isn't possible, the change
must say so in its commit message and in this section.

The agent-key security migration adds persistent write budgets and action
history, and the matching API now requires the current password for key issue
and rotation. Apply the migration before the API release. Deploy the updated
merchant client before the API so key-management requests include the password
field; older clients can continue other merchant operations but cannot issue
or rotate agent keys after the API release.

##### Verify a deploy

```powershell
curl.exe -s https://api.wrhse.top/health
```

`ok` means the API process is up; it doesn't touch the database. Use
`/health/db` only when you need to check the database, since every call wakes
Neon.

For a Worker, compare the bundle the build produced with what is served:

```powershell
Select-String -Path dist\index.html -Pattern 'assets/index-[^"]+\.js' | ForEach-Object { $_.Matches.Value }
```

```powershell
(curl.exe -s https://www.wrhse.top/) -match 'assets/index-[^"]+\.js' | Out-Null; $Matches[0]
```

Then watch Sentry (storefront and API projects) for new errors for 15
minutes.

##### API rate-limit storage

The API uses process memory for rate limits when `RATE_LIMIT_REDIS_URL` is
unset, so keep one API instance in that mode. Before scaling the API above one
instance, provision a private Redis-compatible store (Render Key Value is
suitable), set `RATE_LIMIT_REDIS_URL` on the API service to its private
connection URL, and deploy. Startup connects to the store before opening the
HTTP listener; a bad URL or unavailable store prevents readiness. Confirm
`/health` and exercise a rate-limited endpoint before increasing the instance
count. Keep the store reachable only from the API service.

##### Daily Render sleep window

The API keep-alive pauses from **05:00 to 06:00 East Africa Time**
(`Africa/Nairobi`). Render sleeps a free web service after 15 minutes without
inbound requests, so traffic during the pause can delay the actual sleep.
There is no scheduled wake. The first real request after Render sleeps starts
the service and can experience a cold start of about a minute. Requests made
during 05:00-06:00 EAT can likewise encounter a cold start if the instance has
already gone idle.

#### 2. Rollback

Roll back first, investigate second. Every rollback below is followed by a
revert commit on `main`; otherwise the next push redeploys the bad change.

##### Storefront or BigB (Cloudflare Workers)

From the repo's folder:

```powershell
npx wrangler deployments list
```

```powershell
npx wrangler rollback <version-id> --message "Roll back <reason>"
```

Or in the Cloudflare dashboard: Workers → the Worker → Deployments → pick the
last good version → Rollback. A version includes its static assets, so the
prerendered pages and sitemap roll back with the code. The pages then show the
catalog as of that build; anything newer is still rendered by the Worker on
request.

Then revert on `main`:

```powershell
git revert <bad-commit>
```

```powershell
git push origin main
```

##### API (Render)

In the Render dashboard: the API service → Events → the last good deploy →
**Rollback**. Environment variables are not part of a deploy and do not roll
back; if the incident came from a variable change, change it back by hand.
Then push a revert commit so the next deploy doesn't bring the change back.

**Builds the API must never roll back below**, because data written since then
needs them:

- Checkout tokens: once `CHECKOUT_SIGNING_MODE=dedicated` is set, older builds
  can't verify v2 tokens (see [HARDENING-ROLLOUT.md](../HARDENING-ROLLOUT.md)).
- Payment-key encryption: builds before `PAYMENT_KEY_ENCRYPTION_KEYS` can't
  read the stored merchant keys, so every checkout would fail.
- Schema: migrations are additive, so an older build normally runs on a newer
  schema. If a migration since that build made a column required or removed
  one, the older build can fail on it; read the migrations in between before
  rolling back across them.

##### Database schema

Prisma has no down migrations, and WRHSE does not roll a schema back. To undo
a migration, write a new one that reverses it, and apply it like any other.
Because migrations are applied before code and are additive, rolling the API
back does not require touching the schema.

##### Android

A published APK can't be pulled from devices. Replace
`public/downloads/wrhse.apk` with the previous good build and redeploy the
storefront so new downloads get it; keep the API compatible with the bad build
until its users update.

#### 3. Database migrations

```powershell
npx prisma migrate status
```

```powershell
npx prisma migrate deploy
```

- Run them from `wrhseapi` with `DATABASE_URL` (or `DIRECT_DATABASE_URL`,
  which the CLI prefers) pointing at the production database. Check which
  database it is before running anything.
- **Never** run `prisma migrate dev`, `migrate reset` or `db push` against
  production: they can reset or drop data.
- Apply the migration **before** pushing the code that needs it.
- `20261013210000_fee_intent_reservation` adds one table. The fee-intent
  endpoints work without it (they log a warning and fall back to the browser's
  key), but the one-active-intent protection only applies once it is deployed.
- `20261128190000_add_wishlist_items` adds account-scoped saved product/store
  records and their target constraints.
- `20261128204800_add_product_discount_percentage` adds the product discount
  percentage column with a default of zero. Apply it before releasing API code
  that accepts discounts or calculates discounted checkout prices.
- `20261201161200_wishlist_availability_history` adds nullable daily stock
  quantity and availability fields to wishlist price snapshots. Apply it before
  releasing code that writes or reads availability history; existing rows stay
  null because historical inventory cannot be reconstructed.
- Write migrations to be additive (new tables, new nullable columns, new
  indexes, widened enums). To remove or rename something: ship code that no
  longer uses it, then remove it in a later migration.
- Take a Neon branch or note the restore point (section 4) before any
  migration that rewrites or deletes data.

#### 4. Backups and restore (Neon)

Neon keeps a history of the database that can be restored to an earlier point
in time. How far back depends on the project's plan: check **history
retention** in the Neon console before you need it, and record it here.

**Inspect without risk:** create a branch at a timestamp before the incident
(Neon console → Branches → Create branch → point in time) and query it. This
doesn't touch production.

**Recover a few rows:** copy them from that branch into production with SQL,
inside a transaction, after checking they don't conflict with newer rows.

**Restore the whole database** only when the damage is too wide to repair row
by row, and expect to lose every write after the restore point. Then:

1. Tell merchants, and keep the window short. WRHSE has no switch to pause
   checkout, so payments made while the database is moving are recovered in
   step 4 like any other payment after the restore point.
2. Restore the main branch to the chosen point in the Neon console.
3. Restart the API so connections are fresh.
4. **Rebuild orders paid after the restore point.** IVANA keeps every
   settlement event. The restored `PaymentEventCursor` rows point at older
   events, so the settlement consumer replays everything since then, and
   acknowledging an event a second time is harmless. Replay recreates an order
   only when its `CheckoutSnapshot` survived the restore. For checkouts created
   after the restore point the snapshot is gone, and those payments appear in
   BigB → Payment Resolution for an operator to recover.
5. Accounts, stores and products changed after the restore point are lost;
   merchants must redo those edits. The store audit trail on the branch shows
   what changed.

#### 5. Incident runbooks

##### The API is down or returning 5xx

1. `curl.exe -s https://api.wrhse.top/health`. No `ok`: Render → Events and
   Logs. A crash at startup is usually a missing or malformed variable; the
   API refuses to start without its signing and encryption keys.
2. `ok` but requests fail: check `/health/db`. If the database is
   unreachable, the API retries on its own (`lib/databaseRecovery.ts`); check
   Neon's status and whether the compute budget is exhausted.
3. If a deploy caused it, roll back (section 2).

##### The storefront is down or blank

1. `curl.exe -sI https://www.wrhse.top/` and look at the `server` header. A
   Cloudflare error page means the Worker; anything else means DNS or the
   custom domain.
2. Roll back the Worker (section 2).
3. A blank page with a working API usually means a JavaScript error: check
   Sentry's React project.

##### A storefront build fails: "Catalog generation did not complete"

The sitemap and prerender steps read the live catalog from the API. If they
can't, the build would publish static-only SEO pages, so
`check:catalog-generation` stops it instead. The usual cause is the API being
asleep on Render or down: `scripts/wake-api.mjs` waits up to 2 minutes for
`/health` first, and logs whether it came up. Check
`curl.exe -s https://api.wrhse.top/health`, fix the API if needed, then retry
the build from the Cloudflare dashboard. Don't bypass the check: a
static-only deploy drops every store and product page from search engines.

##### Payments succeed but no order appears

1. In BigB → Payment Resolution, look for the intent. Unacknowledged
   settlements and hanging intents are listed there.
2. **Retry** applies the settlement again; **Create order** builds the order
   from the stored checkout. Both are idempotent.
3. Check that IVANA's webhook reaches WRHSE: both services must have the same
   `SETTLEMENT_WEBHOOK_SECRET`. A mismatch makes every push fail with 401;
   orders then arrive only through the slower fallback poll.
4. Never ask a buyer who paid to pay again. Verify the payment on Solscan and
   recover the order.

##### A settlement event keeps failing

The fallback poller treats a checkout conflict or a refused order as
permanent. After 3 failures in a row it moves past the event **without
acknowledging it**, and logs an error (Sentry). The event stays
unacknowledged in IVANA, so it stays in Payment Resolution. Fix the cause
(often the checkout's amount or reference doesn't match), then use Retry or
Create order there. Database and network failures never park an event.

##### Order emails aren't arriving

Emails go through the outbox (`OrderEmailOutbox`): up to 8 attempts within
23 hours, then the job is marked `FAILED`. Check `RESEND_API_KEY`,
`EMAIL_FROM` and Resend's dashboard. Buyers can still get their receipt and
tickets from the checkout page and the order verify link.

##### The database is waking too often or out of compute

See the keep-alive notes in ARCHITECTURE.md. Look for a new poll or health
check that queries the database more often than every 5 minutes, and check
whether `KEEP_DB_WARM` is set.

##### A secret leaked

Rotate it (section 6), then check Sentry and Render logs for misuse from the
time of the leak.

##### EVM payments and the devnet deployment

- **Network.** The current WRHSE EVM checkout target is Arc Testnet; Base and Polygon support remains in the client and IVANA engine for compatibility but is not part of the current buyer-facing design. Keep the WRHSE checkout configuration limited to Arc. The storefront's `VITE_SOLANA_CLUSTER`, RPC and USDC/HBX mints (`.env.production`, checked by `scripts/validate-env.mjs`) and IVANA's `SOLANA_RPC_URL`, `USDC_MINT_ADDRESS` and `HBX_MINT_ADDRESS` on Render must all name the same Solana network. A new RPC host must also be added to the Content Security Policy (`src/lib/securityHeaders.js` and `public/_headers`), or the browser silently blocks it.
- **`EVM_CHAINS` (IVANA, Render).** A JSON array, one entry per configured engine chain. For the WRHSE checkout, expose Arc Testnet only. Arc Testnet uses `finality:"deterministic"` and `confirmations:1`, matching Arc's deterministic finality on commit; other testnets may use `"finality":"sequencer"` when appropriate. Arc entries must include the deployed `paymentContract` and the matching `paymentContractCodeHash` printed by IVANA's Arc router deployment command. The engine starts only when settings validate; one unreachable chain is left out and retried every two minutes without stopping the server. Check the Render log for `EVM chain ready: <name>`.
- **RPC limits.** Public RPCs cap `eth_getLogs` ranges; the engine queries in chunks and halves the chunk on a range error. A dead RPC host shows as `getaddrinfo ENOTFOUND` in the log.
- **`IVANA_EVM_ENABLED` (WRHSE API, Render).** Set it to `true`. It makes the API read IVANA's EVM settlement feed as well as Solana's, so a paid EVM order is created even if the buyer closes the page, and each EVM settlement is acknowledged. Without it, EVM orders depend on the buyer's browser and every completed EVM payment shows in BigB's Payment Resolution as unacknowledged (use Acknowledge there; WRHSE already has those orders). Only the API reads this variable: on the IVANA service it does nothing, and the two are easy to confuse because IVANA's own switch is `EVM_CHAINS`. Before naming the service for any variable, search for the repository that reads it. To confirm it took effect, IVANA's `api_request_logs` should show `GET /api/webthree/evm/settlement-events` from the API about a minute after the API starts, and `evm.evm_events.acknowledged` should turn `true` for new payments with no operator action (verified in production on 2026-10-12).
- **Refunds owed.** A part-paid or late EVM payment is held: no order, and the buyer is owed what arrived. BigB's Payment Resolution lists it under Refunds owed with the transfers and the wallet to refund. Refund from the receiving wallets on that network, then Mark refunded (it moves no funds).
- **Test funds.** On Arc Testnet, a payer needs Circle test USDC; Arc's network fee is paid in USDC, not ETH or POL. The checkout checks funds before sending and identifies what is missing. Other retained EVM engine configurations can have their own gas requirements.
- **Render hides current values.** Updating a variable replaces only that key, and the old value cannot be read back, so keep the previous value somewhere before changing a mainnet RPC.

#### 6. Secrets and rotation

All live in the Render service's environment unless noted. Rotating any of
them means a redeploy or restart.

| Variable                                                   | Rotating it                                                                                                                              | How                                                                                                                                              |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `JWT_SECRET_KEY`                                           | Signs everyone out. While `CHECKOUT_SIGNING_MODE` is `legacy` it also signs checkout tokens, so pending checkouts would lose their token | Move to `dedicated` signing first (HARDENING-ROLLOUT.md), then replace                                                                           |
| `CHECKOUT_SIGNING_KEY`                                     | Pending checkout tokens must keep verifying                                                                                              | Move the old value to `CHECKOUT_SIGNING_PREVIOUS_KEY`, set the new one                                                                           |
| `PAYMENT_KEY_ENCRYPTION_KEYS`, `PAYMENT_KEY_ACTIVE_KEY_ID` | Losing a key loses access to every merchant key encrypted with it                                                                        | Add a new key to the keyring, switch the active ID, rerun `scripts/encrypt-payment-keys.ts`; keep old keys while any backup holds old ciphertext |
| `REWARD_EMAIL_HASH_SECRET`                                 | Must stay stable: the reward ledger finds accounts by this hash                                                                          | Don't rotate without re-keying (`npm run rewards:rehash-identities`); read that script first                                                     |
| `SETTLEMENT_WEBHOOK_SECRET`                                | Must match IVANA's value                                                                                                                 | Change both services together; in between, pushes fail and the poll covers                                                                       |
| `IVANA_OPERATOR_SIGNING_SECRET`                            | Signs WRHSE operator requests to IVANA; separate from webhook authentication                                                             | Configure the same strong random value as IVANA's `WRHSE_OPERATOR_SIGNING_SECRET`; rotate both deployments together                              |
| `IVANA_MERCHANT_KYB_ADMIN_TOKEN`                           | Authenticates BigB's server-side merchant KYB review proxy                                                                               | Match a token in IVANA's `KYB_REVIEWER_TOKENS` with `read` permission (and `review` for decisions); keep it server-side, never in the frontend   |
| `SERVICE_API_TOKEN`                                        | Service-to-service routes                                                                                                                | Change here and in the calling service together                                                                                                  |
| `WRHSE_IVANA_TENANT_API_KEY`                               | WRHSE's own IVANA tenant, used for publication and advertising fees                                                                      | Rotate in the IVANA dashboard, then update here                                                                                                  |
| `IVANA_REWARDS_SERVICE_KEY`                                | HMAC-authenticated reward claims                                                                                                         | Change on both services together                                                                                                                 |
| `RESEND_API_KEY`                                           | Email delivery                                                                                                                           | Create a new key in Resend, replace, revoke the old one                                                                                          |
| `DATABASE_URL`, `DIRECT_DATABASE_URL`                      | Database access                                                                                                                          | Reset the role's password in Neon, update both                                                                                                   |
| `SENTRY_DSN`                                               | Error reporting only                                                                                                                     | Replace                                                                                                                                          |

Homepage advertising also needs `CLOUDINARY_NAME` on the API: the same
cloud name as the storefront's `VITE_CLOUDINARY_CLOUD_NAME`. It is not a
secret, but without it advertising uploads answer 503 (the API will not trust
a photo URL it cannot tie to WRHSE's own account). The migration
`20261013120000_homepage_advertising` must be applied before the carousel
endpoint is relied on; until then the storefront simply keeps its default
photos.

MCP agent image uploads also need `CLOUDINARY_UPLOAD_PRESET` on the API, set
to the same unsigned preset as the storefront's
`VITE_CLOUDINARY_UPLOAD_PRESET`. The existing `CLOUDINARY_NAME` must match
`VITE_CLOUDINARY_CLOUD_NAME`. Without the preset, agent image uploads remain
unavailable while all other MCP tools continue to work. The upload path checks
image signatures, limits each file to 5 MB, and caps each agent key at 20
uploads per hour.

Cinema ticket sales need one variable on the API, `CINEMA_SALES_ENABLED`: set
it to `true` on the Render service that serves api.wrhse.top. IVANA and the
storefront need nothing new. Unset (or anything other than `true`) keeps new
sales off: the Cinema area and pages still show, and starting a ticket checkout
answers 503 `CINEMA_SALES_DISABLED`. Paid orders, recovery, admission and
cancellations never depend on it, so setting it back to anything else stops new
sales safely. Apply migration `20261014120000_cinema_screenings` before the API
that reads it is deployed, and only turn the flag on after the checks in the
storefront's `docs/CINEMA.md`. The reservation worker reads the database once at
startup and then only while a hold exists (it sleeps until the earliest hold
can next change, 1 to 30 minutes, and a new hold wakes it), so an idle API makes
no Cinema reads and doesn't keep Neon awake.

The storefront and BigB have no runtime secrets. Their `VITE_*` values are
public and built into the bundle; they live in each repo's `.env.production`
and change only with a rebuild.

Merchant tenant keys belong to the merchants: a merchant rotates theirs in the
IVANA dashboard and saves the new one in the WRHSE console.

#### 7. Before a risky change

- Note the current Cloudflare version IDs and the Render deploy you would roll
  back to.
- Take a Neon branch if the change writes or migrates data.
- Ship during low traffic, and tell merchants with events that day.
- Know which of the "never roll back below" rules in section 2 the change
  adds to, and update that list.

#### 8. Demo storefronts

Fourteen demo stores are seeded on the live database so the marketplace can be
shown with content: two cinemas (Nova Cinemas Westlands and Orbit Screen
Kilimani, each with screenings, snacks and space-saga merchandise), two event
organisers (Afterglow Live and Spark Nairobi Events), three beauty stores,
three jewellery stores, two book stores, and two wholesale suppliers. Every
one is a GLOBAL store, so it is visible to a buyer in any country.
The catalog data and seed builder are in `scripts/demoCatalog.ts`; the command
is `scripts/seed-demo-stores.ts`.
The artwork is original (drawn by `wrhseclient/scripts/generate-demo-art.mjs`
into `public/img/demo`) and nothing in the catalog uses a studio's titles,
logos or characters.

- **They take devnet payments only once a key is filed** (see below). The stores
  have no owner account, and every description says "Demo storefront". Screenings also
  stay unbuyable while `CINEMA_SALES_ENABLED` is off.
- **Every demo screening sells reserved seats.** Each auditorium has a seat map (for example 10 rows of 12), and capacity is rows x seats. Re-running the seed rewrites the screenings with their maps.
- **Check, apply, remove.** From `wrhseapi`, with `.env` pointing at the
  database you mean (the command prints the host first):
  `node --import tsx --env-file-if-exists=.env scripts/seed-demo-stores.ts`
  runs everything inside a transaction against the real schema and rolls it
  back (the default); add `--apply` to save it, or `--remove` to delete the
  demo stores. Deploy the storefront before applying, because the images are
  served from `www.wrhse.top/img/demo`.
- **Cinema food demo listings.** Nova Cinemas Westlands and Orbit Screen
  Kilimani each include a Double Stack Cheeseburger in their Food / Snacks
  category. The listing uses the storefront asset
  `public/img/demo/food-double-stack-burger.webp`. Deploy the storefront asset
  first, then run:
  `node --import tsx --env-file-if-exists=.env scripts/seed-demo-burger.ts`
  to check the two storefronts; add `--apply` to add the listing. This focused
  seed is additive and safe to rerun. It does not rebuild the rest of the demo
  catalog.
- **Cinema food photos.** Cola, Large Popcorn, Small Popcorn, Nachos & Cheese,
  Frozen Slush, Cinema Hot Dog and Milk Chocolate Bar use
  WRHSE-styled photos in `wrhseclient/public/img/demo`. Deploy those assets,
  then run `node --import tsx --env-file-if-exists=.env
scripts/update-demo-food-images.ts` to check both demo cinemas; add `--apply`
  to update the active Food listings and their audit records. The operation is
  targeted and safe to rerun.
- **Wholesale product photos.** Maize Flour in Citywide Cash & Carry and White
  Sugar in Market Bulk Supplies use WRHSE-styled photos in
  `wrhseclient/public/img/demo`. Deploy those assets, then run
  `node --import tsx --env-file-if-exists=.env
scripts/update-demo-wholesale-images.ts` to check the two listings; add
  `--apply` to update only those product image URLs and their audit records.
  The operation is targeted and safe to rerun.
- **Making a demo store payable (devnet).** The stores start with no payment
  key, so they can't take a payment. WRHSE files a key under the slug IVANA
  reports for it, so a store only works if its slug is an IVANA tenant's slug.
  The least work: take a tenant you already have in IVANA (one with no WRHSE
  store yet, whose wallet and mint are already set up), run
  `node --import tsx --env-file-if-exists=.env scripts/set-demo-tenant-key.ts --adopt`
  in your own terminal and paste that tenant's API key at the hidden prompt. The
  script asks IVANA which tenant the key belongs to, re-points the Nova Cinemas
  demo store (its categories, products, screenings and audit rows) at that
  slug, and stores the key encrypted with no owning account. `--store
wrhse-demo-orbit-screen` picks another demo store. Without `--adopt` the key
  must belong to a tenant named exactly like a demo store. `--status` shows each
  demo store's current slug and whether it has a key. The key is never taken as
  an argument, a tenant that already has a WRHSE store, catalog or key is
  refused, and a key an account registered is never overwritten. Screenings also
  need `CINEMA_SALES_ENABLED=true`. Re-running the seed keeps an adopted slug
  and its key (the store is recognised by a `[demo-key:...]` marker in its review
  note, not by its slug).
- **One key for every demo store (devnet).** The bind rules above give each key
  its own tenant. For the demo, `scripts/set-demo-tenant-key.ts --share` instead
  files Nova Cinemas' key under every other demo store (decrypted from the
  database and re-encrypted under each store's own slug; nothing is typed or
  printed but a masked preview), so all of them take payment into the one
  tenant's wallet. It touches only demo stores, skips any that already have a
  key, and refuses a source key an account owns. Orders still belong to the store
  that took them. `--unshare` removes the copies and leaves Nova's key. The
  ordinary bind (no flag, or `--adopt`) is unchanged and still refuses a tenant
  that already has a store, catalog or key. Applied on the live database on
  2026-10-14.
- **Re-running replaces, it never duplicates.** Screening dates are computed
  from the day you run it (screenings in the next seven days, events over the
  next four weeks, Nairobi time), so apply again to refresh them.
- **Removal is exact.** It deletes only the seven slugs in `DEMO_SLUGS`
  (`wrhse-demo-*`) and any demo store re-pointed at another slug, and only stores
  whose `reviewedBy` is `system:demo-seed`;
  a real store that happens to use one of those slugs is refused, never
  deleted. It also refuses while a demo cinema has a reservation.

---

## Code specs

### WRHSE API: API spec

_Source: `merchantwrhse/wrhseapi/docs/API-SPEC.md`_

### wrhseapi code specification

How the API is built and the rules its code follows. For where it sits in the
stack see [ARCHITECTURE.md](ARCHITECTURE.md); for running it in production see
[OPERATIONS.md](OPERATIONS.md); for security controls see
[SECURITY-HARDENING.md](../SECURITY-HARDENING.md).

#### Cinema endpoints and data

- `Product.admissionKind = CINEMA` and its one-to-one `CinemaScreening` hold the screening metadata. Create through the existing product endpoint with `cinemaScreening`; scheduling and capacity are immutable on ordinary updates. The public product quantity is derived from capacity minus sold and held places.
- `CinemaReservation` stores the checkout draft, provider request, fingerprint, intent binding and HELD/CONSUMED/RELEASED state. Order creation consumes it atomically, retaining cinema metadata on `Ticket.cinema` and paid order snapshots.
- `POST /products/:id/cinema-cancel` is owner/tenant scoped. It cancels an unstarted/unadmitted screening, preserves paid orders, queues cancellation notices and returns the refund list. Repeats are safe.
- `POST /orders/:id/cinema-refund` accepts `{ signature }` for an owned cancelled Cinema order. It records an owner-confirmed refund reference; it neither sends funds nor independently verifies the transfer. `cinemaCancelledAt`, `cinemaRefundedAt` and `cinemaRefundSignature` retain resolution state.
- Cinema door scans use the existing ticket redeem route with `{ scanId, productId }`; productId identifies the selected screening. Wrong screening, closed admission window and cancelled screenings return explicit `CINEMA_*` errors. Legacy Events scans do not require this extra selection.
- A ticket lookup by scanned code omits the scanner replay token; only the scanning device retains that token for retrying the same admission.
- `cinemaCheckout: true` on create-payment-intent allows retries to use the original reservation draft rather than edited catalog terms. Classification and pricing always come from server data. `CINEMA_SALES_ENABLED` gates new reservations only; paid order fulfilment does not depend on it.
- EVM attempt fingerprints bind seats to their product IDs; pre-upgrade drafts recover only their original snapshot seats. A changed selection requires a new attempt after resolving the original.
- `CINEMA_ATTEMPT_CONFLICT` carries `details.inventoryReleased: true` only when the original reservation is already RELEASED by authoritative reconciliation. Clients may then discard that creation key. A mismatched or still-held draft has no such verdict; neither nominal expiry nor a provider outage permits release.

#### Stack

Express 5 and Prisma 7 (with the `@prisma/adapter-pg` driver, pool of 10) on
Neon Postgres, written in TypeScript and run directly through `tsx` on
Node 22. No build step: `npm start` runs `app.ts`.

#### Layout

| Path                                         | Contents                                                                                                                     |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `app.ts`                                     | Entry point: proxy trust, helmet, CORS, CSRF, rate limits, route mounting, error handler, background jobs, graceful shutdown |
| `routes/`                                    | One router per resource; each route lists its middleware and its zod schema                                                  |
| `controllers/`                               | Request handlers. Thin where possible                                                                                        |
| `lib/`                                       | Business logic, kept out of controllers so it can be unit-tested                                                             |
| `middleware/`                                | Authentication, tenant scoping, validation, caching                                                                          |
| `prisma/schema.prisma`, `prisma/migrations/` | 57 models and their migration history                                                                                        |
| `scripts/`                                   | Operational scripts (grant admin, encrypt keys, re-key rewards, seeds) and database lifecycle tests                          |

#### Routes

Most application routes are under `/api`. The status route is also mounted at
`/status`, and `/mcp` and the health routes are documented separately below.
Write routes need a signed-in account unless noted.

| Prefix                                                               | Purpose                                                                                                            | Access                                                                  |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `/auth`                                                              | Sign-up, OTP login, password reset, admin login                                                                    | Public, rate-limited                                                    |
| `/account`                                                           | Profile, password, rewards check and claim, team members                                                           | Account                                                                 |
| `/wishlist`                                                          | List, save and remove public product/store favorites; create product groups and move saved products                | Account                                                                 |
| `/agent/wishlist`                                                    | Read buyer wishlist and price/availability history; manage product/group price tracking                            | Merchant agent key with `wishlist:read` or `wishlist:track`             |
| `/status`, `/api/status`                                             | Public service status and aggregated market-area price/quantity trends                                             | Public, rate-limited                                                    |
| `/products`, `/categories`, `/sub-categories`, `/areas`              | Catalog. Reads public; writes scoped to the merchant's tenant                                                      | Public reads; merchant writes                                           |
| `/stores`                                                            | Store directory and pages; the merchant's own store, publication renewal                                           | Public reads; merchant writes                                           |
| `/webthree`                                                          | Payment intents, Arc scan sessions, publication-fee intents, the merchant's IVANA key, the settlement webhook      | Public intent creation; merchant key; HMAC webhook                      |
| `/orders`                                                            | Record a paid order (public, needs proof of payment), merchant order list, delivery, collection, oversold handling | Mixed                                                                   |
| `/tickets`                                                           | Ticket lists, door scanning (redeem, admit, undo), archiving                                                       | Merchant and staff                                                      |
| `/analytics`                                                         | Merchant sales and journey analytics                                                                               | Merchant                                                                |
| `/merchant-messages`                                                 | Buyer–merchant conversations                                                                                       | Account                                                                 |
| `/support`                                                           | Live support chat for visitors                                                                                     | Public, rate-limited                                                    |
| `/assistant`                                                         | Buyer and merchant assistants                                                                                      | Public / merchant                                                       |
| `/contact`, `/newsletter`, `/reports`                                | Contact form, mailing list, user reports                                                                           | Public, rate-limited                                                    |
| `/redemptions`, `/winners`, `/supplier-payouts`, `/vat-transactions` | Payment bookkeeping written by a service                                                                           | `SERVICE_API_TOKEN`                                                     |
| `/advertising`                                                       | Homepage advertising: config, submissions, per-photo destination links, the public carousel                        | Merchant; carousel public                                               |
| `/merchant-agent-keys`                                               | Issue, rotate, revoke and delete merchant AI keys; view recent write requests                                      | Account                                                                 |
| `/merchant-agent-chat`                                               | Optional **Talk to my agent** lane: presence, sessions, poll, local-worker heartbeat/claim/complete                | Account cookie for chat; agent key + `agent-chat:worker` for the worker |
| `/mcp` and `/api/merchant-agent/images` (outside `/api` for `/mcp`)  | The merchant MCP endpoint and agent image upload ([MERCHANT-MCP.md](MERCHANT-MCP.md))                              | Agent key (bearer), gated before the body is read                       |
| `/admin`                                                             | Store review, accounts, payment resolution, merchant KYB review, rewards, reviews, support, mailing list           | `isAdmin` (some routes allow a staff role)                              |

BigB's Merchant KYB screen calls the `/admin/merchant-kyb` proxy routes. They
require `isAdmin` and forward to IVANA's operator review API using the
server-only `IVANA_MERCHANT_KYB_ADMIN_TOKEN`; its value must match a token in
IVANA's `KYB_REVIEWER_TOKENS` configuration with `read` permission (and
`review` permission for review actions). Keep it server-side; never expose it
as a frontend build variable.

##### Retained Arc scan-to-pay session endpoints

The current buyer-facing WRHSE EVM checkout uses Arc Testnet
(`evm:5042002`), MetaMask and USDC; it does not offer Arc scan to pay. These
session endpoints remain for previously issued sessions and QR links.
`POST /api/webthree/evm/arc-scan` validates catalog line items and creates a
15-minute, unbound session; it does not call IVANA or reserve cinema seats.
The response contains the bearer `token`, `expiresAt` and `/pay/arc/:token`
path. Donations are rejected.

`POST /api/webthree/evm/arc-scan/:token/checkout` binds the first valid
`walletAddress`, creates its payer-bound IVANA quote and saves the returned
intent. Repeated requests from that same payer resume the saved intent; a
different payer receives a conflict. `POST
/api/webthree/evm/arc-scan/:token/cancel` cancels only an unbound session, allowing
the desktop to replace that QR immediately. Once a payer or intent is bound,
the session cannot be cancelled by this endpoint. `GET
/api/webthree/evm/arc-scan/:token` returns session status, expiry, intent and the
settled order when available; the token is the session's bearer credential.

Service bookkeeping write schemas allow optional numeric values only as JSON
numbers and optional dates only as ISO 8601 date-time strings. Omitted fields
are accepted; `null` and empty strings are not coerced into zero or the Unix
epoch.

Public catalog reads list approved public stores only; pass `shareToken` to
include the private store it names. The merchant's own products, categories
and sub-categories, listed or not, are `GET /products/mine`,
`/categories/mine` and `/sub-categories/mine`.

##### Homepage product feeds

`GET /products?type=featured` is the curated Featured Products feed. It omits
products assigned directly or through categories to Food and Wholesale and
Supplies; those areas remain available in their own area feeds.

`GET /products?type=trending` ranks products by units sold in WRHSE purchase
orders from the previous 30 days. This ranking uses the API's own paid order
snapshots, counts both placed and collected purchases, and excludes donations,
cancelled or refunded cinema orders, and orders marked refunded for oversold
stock. It does not rely on the merchant-set `Product.type` value. Both feeds
still apply public-store approval, country visibility, archive, draft and
other requested catalog filters. Trending is sorted by sales rank; `cursor`
continues after a product ID in that ranked result.

##### Product discounts and buyer wishlists

`Product.discountPercent` is an integer from 0 through 99 and defaults to 0.
Product creation accepts it; product updates may change it. Checkout reads the
current product price and discount from the database, rounds the discounted
unit price to two decimal places, and records that value in the checkout
snapshot. A client-supplied price is never authoritative.

The authenticated wishlist routes are `GET /api/wishlist`,
`POST /api/wishlist` with `{ "type": "product" | "store", "id": "<id>" }`,
`DELETE /api/wishlist/:type/:id`, `GET /api/wishlist/groups`,
`POST /api/wishlist/groups` with `{ "name": "<name>" }`, and
`PATCH /api/wishlist/product/:id/group` with `{ "groupId": "<id>" }`.
`General` is created automatically for each user. Writes are idempotent per
user and target. Only non-draft, non-archived products and approved public
stores can be saved; listing omits targets that are no longer public.
Wishlist entries are user-scoped and cascade when their user or target is
deleted; product groups are user-scoped and cascade with their user.

The agent-key routes under `/api/agent/wishlist` expose `GET /`,
`GET /groups`, `PATCH /products/:id/tracking` and
`PATCH /groups/:id/tracking` with `{ "enabled": true | false }`, plus
`GET /products/:id/prices` and `GET /groups/:id/prices`. Reads require
`wishlist:read`; tracking changes require `wishlist:track`. Snapshots are
created daily only for enabled products/groups and retained for up to 365
days. Product history is in USDC and includes daily quantity and availability;
group history contains daily average prices and in-stock/out-of-stock product
counts plus total available units. Existing snapshots from before the
availability migration have null stock fields.

The authenticated wishlist response includes current quantity and an
`IN_STOCK`/`OUT_OF_STOCK` status. Regular products use catalog quantity, with
missing quantity treated as zero; events also respect sold-out/ended state,
and cinema tickets use capacity minus sold and held tickets while sales are
open. The storefront displays this live stock state; `oldPrice` remains `null`.

`GET /api/status/price-trends?days=7|30|90|365` is public and cached for five
minutes. It returns daily area-level averages from approved public products:
discount-adjusted USDC price and, where quantities are available, average
catalog quantity. This is an aggregate market trend, not item-level stock
history. Aggregate area quantity is not a substitute for the per-product
availability snapshots exposed through buyer-agent history.

`GET /health` (liveness, no database) and `GET /health/db` (readiness) sit
outside `/api`.

#### Middleware

| Middleware                         | Rule                                                                                                                                   |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `verifyToken`                      | Reads the httpOnly cookie JWT (HS256 pinned) and checks the account's current `tokenVersion`, so a password change ends other sessions |
| `requireAdmin`, `requireStaffRole` | Re-read the role from the database on every request; answer 404 rather than 403                                                        |
| `accountTenantScope`               | Resolves the signed-in merchant's tenant from `TenantPaymentConfig`; creates are forced onto it                                        |
| `teamTenantScope`                  | Lets assigned staff read another merchant's data for their assigned operations; never used on write routes                             |
| `scanTenantScope`                  | Tenant scope for ticket and collection scans by the merchant or assigned staff                                                         |
| `csrfProtection`                   | Rejects unsafe requests from origins outside the allow-list, including bodyless POSTs                                                  |
| `serviceToken`                     | Constant-time shared-secret check for service routes                                                                                   |
| `validate`                         | zod validation of the body or query; answers 400 with field details                                                                    |
| `publicCache`                      | `Cache-Control` on public GETs                                                                                                         |

#### Conventions

- **Errors.** Throw or pass `AppError(message, { statusCode, code })`
  (`lib/errors.ts`). The handler answers
  `{ "error": { "code", "message", "details"? } }`. 5xx messages are not
  exposed. Every error is logged with the request ID, and `console.error`
  reaches Sentry.
- **Another tenant's row is a 404**, never a 403, so IDs can't be probed
  (`lib/tenantOwnership.ts`).
- **Prices come from the database**, never from a client
  (`lib/checkoutLineItems.ts`).
- The first successful `POST /orders/collect/:code` snapshots the authenticated
  scanner's username in `Order.scannedBy`; `GET /orders` returns it with the
  order, and retries cannot replace the original scanner.
- **Every store write records an audit event in the same transaction**
  (`lib/storeAudit.ts`). Admin actions write `AdminAuditEvent`; account
  security events write `AccountSecurityEvent`.
- **Money** is USDC. Prices and order totals are `Decimal(12, 2)` columns;
  a checkout's amount is held in integer cents (`CheckoutSnapshot.amountCents`).
- **Public reads** are paged: `?pageSize=` is capped at 200 and `?sort=` is
  allow-listed (`lib/listQuery.ts`); products page by `?cursor=<id>`.
- **No polling or health check may query the database more often than every
  5 minutes** without a reason, because Neon would never suspend.

#### Idempotency

Every write that moves money, stock, tickets or points must be safe to repeat.

| Write                                                    | How a repeat is made harmless                                                                                                   |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Create payment intent, publication-fee intent            | Client idempotency key, passed through to IVANA; IVANA's reply is checked against the original reference                        |
| Record order (`POST /orders`, webhook, poller, operator) | Unique `Order.externalOrderId` and `Order.checkoutIntentId`: a repeat returns the existing order                                |
| Order and ticket emails                                  | Unique `(orderId, kind)` outbox rows; leased delivery; the provider gets a stable idempotency key                               |
| Settlement events                                        | Applying an event is idempotent through the order keys; re-acknowledging is harmless on IVANA                                   |
| Store publication (`PUT /stores/me`), renewal            | A repeat with the already-applied intent returns the committed store; a fee intent can be used once (`StorePublicationPayment`) |
| Products, categories, subcategories, contact messages    | Unique `idempotencyKey` column                                                                                                  |
| Support and merchant messages                            | Unique client message ID per chat or conversation                                                                               |
| Ticket redeem and admit, order collection                | Conditional update on status plus a scan ID that tells a resend from a second scan                                              |
| Reward claim                                             | Unique claim ID and signature                                                                                                   |
| Mailing-list reward, sign-up reward                      | Conditional update, granted once per email                                                                                      |
| Admin reward award                                       | Optional idempotency key stored in the award's audit event; checked inside a Serializable transaction                           |
| Reviews, reports, team invites, conversations            | Unique constraints on the natural key                                                                                           |
| Service bookkeeping rows                                 | Unique `signature`; duplicates answer 409                                                                                       |

A new write route needs one of these, and a test that sends it twice.

#### Self-healing

| Failure                                 | What recovers it                                                                        |
| --------------------------------------- | --------------------------------------------------------------------------------------- |
| Buyer's page dies after paying          | Settlement webhook, then the fallback poller, rebuild the order from `CheckoutSnapshot` |
| Email provider down                     | Outbox retries with backoff for up to 23 hours                                          |
| Worker crashes mid-email                | The job's 60-second lease expires and another worker takes it                           |
| Database connection lost                | `lib/databaseRecovery.ts` retries with backoff; other errors still surface              |
| A settlement event that can never apply | Parked after 3 permanent failures, left unacknowledged for Payment Resolution           |
| Publication fee lapses                  | Daily sweep makes the store private and emails the owner                                |
| Deploy or restart                       | Graceful shutdown stops new work, drains requests and closes the pool within 20 s       |

#### Data model

57 models, by area:

- **Accounts and access:** `User`, `TeamMember`, `ScannerDevice`,
  `PaymentKeyFailure`, `WishlistItem`, `AccountSecurityEvent`,
  `AdminAuditEvent`
- **Catalog:** `Area`, `Store`, `StoreEmbedOrigin`,
  `StorePublicationPayment`, `Category`, `SubCategory`, `Product` (including
  `discountPercent`), `ProductReview`, `ProductShare`, `StoreAuditEvent`
- **Cinema:** `CinemaScreening`, `CinemaReservation`
- **Checkout and orders:** `CheckoutSnapshot`, `Order`, `OrderEmailOutbox`,
  `Ticket`, `TicketEvent`, `PaymentEventCursor`, `TenantPaymentConfig`,
  `EvmCheckoutAttempt`, `ArcScanSession`, `FeeIntentReservation`
- **Advertising:** `AdSubmission`, `AdPhoto` (optional per-photo HTTP(S)
  destination link), `AdSubmissionPayment`, `AdPlacement`
- **Merchant agents:** `MerchantAgentKey`, `MerchantAgentChat`,
  `MerchantAgentChatMessage`, `MerchantAgentChatJob`,
  `MerchantAgentWorkerPresence`, `MerchantAgentAction`,
  `MerchantAgentSubscription`
- **Payment bookkeeping:** `Redemption`, `SupplierPayout`, `VatTransaction`,
  `Winner`
- **Rewards:** `RewardAccount`, `RewardClaim`, `RewardPayoutCampaign`
- **Messaging and support:** `MerchantConversation`, `MerchantMessage`,
  `MerchantConversationRead`, `SupportChat`, `SupportMessage`,
  `ContactMessage`, `NewsletterSubscriber`, `Report`
- **Assistant:** `AssistantKnowledgeEntry`, `AssistantMiss`

`prisma/schema.prisma` is the reference; its comments explain each
constraint.

#### Configuration

Every variable is listed with notes in [`.env.example`](../.env.example).
Startup refuses to run without the checkout signing key and a valid
payment-key keyring. Secrets and how to rotate them are in OPERATIONS.md
section 6.

#### Testing

| Command                      | What it covers                                                          | Needs                                                  |
| ---------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------ |
| `npm test`                   | Unit and HTTP tests for `lib`, `controllers`, `middleware` and `app.ts` | Nothing: no database, no network                       |
| `npm run test:coverage`      | The same tests under c8, failing below the coverage floor               | Nothing                                                |
| `npm run typecheck`          | Application and script types                                            | —                                                      |
| `npm run typecheck:checkout` | Strict types for checkout and settlement files                          | —                                                      |
| `npm run test:*:db`          | Lifecycle tests: real rows under a throwaway tenant                     | A scratch Postgres (CI provides one). Never production |
| `npm run audit:ci`           | Fails on new high or critical dependency advisories                     | Network                                                |

CI runs all of them on every push and pull request, the lifecycle tests
against its own throwaway Postgres, and Render deploys only after CI passes.

**Coverage floor.** `test:coverage` fails below 94% of lines, 86% of branches
and 96% of functions across `controllers`, `lib`, `middleware` and `app.ts`.
It uses c8 because Node's built-in coverage misattributes TypeScript loaded
through `tsx`. The floor sits just under the measured level, so coverage can
only rise; raise it when coverage rises, and never lower it to get a change
through.

Controller tests use `test-support/controller.ts`: `stubPrisma` swaps model
methods for the length of a test, and `call(handler, req)` runs a handler and
returns its status, body, error, headers and cookies.

### WRHSE API: merchant MCP

_Source: `merchantwrhse/wrhseapi/docs/MERCHANT-MCP.md`_

### WRHSE merchant MCP

The merchant catalog MCP endpoint is served by the existing WRHSE API at
`https://<your-wrhse-api-host>/mcp`. It uses the MCP Streamable HTTP transport.
No additional Render service is needed.

#### Connect an agent

1. Sign in to the WRHSE merchant client and finish Payments setup.
2. Open **Profile → AI agents**, create a named integration, and choose its
   permissions. The secret is shown once. Copy it into the MCP client's secret
   or environment-variable store; do not put it in prompts, source control, or
   a URL.
3. Configure the MCP endpoint above and send the key as
   `Authorization: Bearer <WRHSE agent key>`.

Keys are independent of IVANA payment credentials and are bound server-side to
the merchant account and its configured tenant. Removing or changing payment
setup disables the old key. A key expires 90 days after creation even if it is
used regularly; 90 days without use also expires it sooner. Creating or
rotating a key requires the merchant's current account password. Merchants can
revoke or rotate keys in the profile.

Each key can make at most 25 agent write calls per UTC day, including image
uploads and checkout-intent creation. The limit is stored in Postgres and
enforced atomically; reads do not consume it. Write attempts are recorded for
90 days with the key, tool name and a target ID when one is available. Tool
arguments and buyer message text are not retained. The merchant profile shows
the latest 100 write attempts; an admitted attempt is not proof that its
operation succeeded.

Creating or rotating a key locks the merchant account and rechecks the current
password and requested scopes in the same database transaction as the key
change. Creation also checks the 10-key limit in that transaction; rotating
replaces an existing active key. This prevents concurrent creates from
bypassing the limit and serializes key changes with account recovery.

Buyer messages and other merchant-controlled text are untrusted input to an
agent. Treat them as data rather than instructions, grant only the needed
scopes, and review the write-attempt history. Scopes and the daily budget limit
the effects of an agent but do not provide per-action merchant approval.

#### Plans, payment, and permissions

Every account starts on Free. Free keys can read the merchant's own store and
the public marketplace, create and update private product drafts, and, when
granted, read orders, tickets, and buyer conversations. Publishing drafts or
new products requires Pro.

Pro costs 5 USDC for 30 days. Merchants pay from Profile → Subscriptions; Pro starts
only after WRHSE verifies a completed payment to WRHSE's IVANA account. Pro does
not auto-renew: merchants extend it with another payment. When Pro expires,
every key falls back to Free permissions immediately; existing keys do not
need to be reissued.

Subscription intent creation is serialized per account. Concurrent tabs reuse
the same active pending intent rather than creating duplicate payment requests.
If an earlier attempt may still settle, wait for its status to resolve instead
of starting another payment. Agent Pro belongs to the account when its payment
setup is linked to a different store. Its original payment tenant stays on the
subscription so IVANA settlement reconciliation and receipts continue to use
the reference under which the payment was created; agent keys use the account's
current linked store and inherit the account's Pro permissions. A completed
settlement is applied once to the account in its reference even if cancellation
or a newer attempt changed the pending intent; a newer pending payment is kept.

Both Free and Pro keys can be granted `orders:read` to list their tenant's
orders and event tickets, including the buyer and fulfillment details needed to
handle a sale. Collection and admission secrets are omitted. This permission
is off by default on new keys; merchants must opt each integration in.

Both Free and Pro keys can also be granted `checkout:purchase`. This permission
authorizes the customer-operated buyer MCP to create a checkout intent for a
public WRHSE product. The buyer MCP uses the customer's burner-wallet key
locally and still requests approval before signing; the WRHSE agent key is
authorization only and cannot move funds.

Pro adds draft publishing, direct product creation and publishing, edits to live products,
archiving and restoring products, archiving and restoring delivered orders and
redeemed tickets, store profile updates, replying to buyers, and category
management. Both Free and Pro keys may read buyer conversations when granted
`messages:read`.
The `create_product` tool is the Pro direct-publish path. The separate
`publish_product_draft` tool also requires Pro. Keys cannot gain Pro access
by including Pro scopes; the subscription is checked during every MCP
authentication.

- `catalog:read` (Free and Pro): `list_areas`, `list_categories`, `list_products`,
  `get_store_profile`, and the public storefront tools (`list_public_stores`,
  `get_public_storefront`, `list_public_products`). Public store search can
  filter by name/description, city, area, and buyer country. `create_checkout_link`
  builds a shareable cart from active products in one approved public store or
  your own store. The tool checks availability and applies the storefront's
  single-store, Food, screening, size, and stock rules. It does not reserve
  inventory or create an order; checkout validates and reprices the cart again.
  `list_public_products` results include a `productUrl` and Markdown
  `viewProduct` link for each listing. `list_products` includes the public link
  only for published, non-archived products; drafts and archived listings have
  no public product link.
  Marketplace browsing is limited to approved public storefronts and their
  public listings. Store and catalog data only: no buyer information.
- `catalog:draft` (Free): `create_product_draft`, `update_product_draft`, and
  product image uploads.
- `catalog:publish` (Pro): `publish_product_draft`.
- `catalog:direct_publish` (Pro): `create_product`.
- `catalog:write` (Pro): `update_product`, `archive_product`, `restore_product`,
  and product image uploads.
- `catalog:manage` (Pro): create, update, and delete categories; create and
  update sub-categories.
- `orders:read` (Free or Pro, per-key opt-in): `list_orders` and `list_tickets`.
- `checkout:purchase` (Free or Pro, per-key opt-in): authorize the local buyer
  MCP to create payment intents through
  `POST /api/webthree/agent/create-payment-intent`. Does not expose a signing
  key or authorize payment without the local wallet and customer approval.
- `orders:manage` (Pro): `archive_delivered_orders`, `restore_archived_orders`,
  `archive_used_tickets`, and `restore_archived_tickets`.
- `store:write` (Pro): `update_store_profile` and store logo/banner uploads.
- `messages:read` (Free or Pro, per-key opt-in): `list_conversations` and
  `get_conversation_messages`.
- `messages:write` (Pro): `reply_to_conversation`.
- `agent-chat:worker` (Pro): authorize the local Codex worker to heartbeat,
  claim, and complete **Talk to my agent** chat jobs. This is not an MCP tool
  scope. The worker still needs separate catalog/order/message scopes for `/mcp`.

Image uploads use the same destination permission as the image field being
changed: `catalog:draft` for draft product images, `catalog:write` for live
product images, and `store:write` for store logos and banners.

New product and event entries are private drafts. Publishing requires an
explicitly opted-in key. Product details use the same WRHSE validation and
merchant tenant ownership checks as the catalog API. Draft creation accepts an
optional `idempotencyKey` so an agent retry can return the created draft
without duplicating it.

##### What an agent can add and edit in each area

No scope is area-specific: the same permissions cover every area, and the area
rules are the merchant API's own. A product lands in an area through a category
of the store, or directly with `areaId` (needed when the store sells in more
than one area and the product has no category). Adding needs `catalog:draft`
(Free; the entry is a private draft), then `catalog:publish` to publish, or
`catalog:direct_publish` for `create_product`. Editing a live listing needs
`catalog:write`. Creating a category in an area needs `catalog:manage`.

| Area                                                                             | Adding                                                                                                                                                                                                                                                                     | Editing a live listing                                                       |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Fashion                                                                          | Optional `sizes`: letter `XS` to `XXXL`, trouser/jeans waist `W26` to `W44`, men's shirt collar `C14` to `C18.5` (inches), men's suit chest `34` to `54` with jacket length `S`/`R`/`L` (for example `38R`), or women's UK dress `UK 6` to `UK 24`; one system per listing | `sizes`, `sizeInventory`, price, stock, images, description, payment methods |
| Sneakers                                                                         | `sizeInventory` per EU size (see below); sizes and total follow                                                                                                                                                                                                            | `sizeInventory`, price, images, description, payment methods                 |
| Events                                                                           | `eventStage` and `eventDate` are required                                                                                                                                                                                                                                  | Title, date and stage are locked after publication                           |
| Cinema                                                                           | `cinemaScreening` (movie, auditorium, venue, timezone, the five times, capacity or a seat map) in a Cinema category or area                                                                                                                                                | Price, description, images and categories; capacity and schedule are locked  |
| Food, Beauty, Books and Comics, Accessories, Merchandise, Wholesale and Supplies | The common fields; no sizes                                                                                                                                                                                                                                                | Price, stock, images, description, payment methods                           |
| Any area, consignment (`isConsignment`)                                          | `supplierWallet` (a valid Solana address) is required                                                                                                                                                                                                                      | `supplierWallet` can change but never be cleared                             |

A Cinema listing sets its own `admissionKind` and has no stock, so it cannot
take a ticket stage, mix categories from another area, or change capacity
later (`CINEMA_CAPACITY_LOCKED`); create another screening instead. Sizes are
refused outside Fashion and Sneakers (`PRODUCT_SIZES_REQUIRE_FASHION`). Cinema
and Food are separate listings with separate checkouts.

##### Fashion stock by size

Fashion sizes are optional. A Fashion listing with no sizes and no
`sizeInventory` map uses its ordinary product `quantity`. When sizes are
selected, `sizeInventory` tracks stock for each selected size. The listing uses
exactly one system: letter sizes `XS` to `XXXL`, waist sizes `W26` to `W44`,
men's shirt collar sizes `C14` to `C18.5` in half-inch steps, or women's UK
dress sizes `UK 6` to `UK 24` in even steps, or men's suit chest sizes `34`
to `54` in even steps combined with jacket lengths `S` (short), `R` (regular),
or `L` (long), such as `38S`, `38R`, and `38L`. The product `quantity` is the
sum of those counts.
Once a product has a `sizeInventory` map, its total quantity is derived from
that map. `list_products` returns `sizes`, `sizeInventory` and `quantity`.

Examples of `sizeInventory` values to include inside a product tool's `data`:

| Garment            | Example                          |
| ------------------ | -------------------------------- |
| Men's formal shirt | `{"C14":2,"C14.5":3,"C15":1}`    |
| Men's suit         | `{"38S":2,"38R":3,"38L":1}`      |
| Women's dress      | `{"UK 8":2,"UK 10":3,"UK 12":1}` |
| Women's blouse     | `{"XS":1,"S":2,"M":3,"L":2}`     |
| Trousers or jeans  | `{"W30":2,"W32":4}`              |

These examples can be used when creating a draft with `create_product_draft`,
publishing directly with `create_product`, or editing a draft or live listing.
`create_product` requires Pro `catalog:direct_publish`; draft creation and
edits require `catalog:draft` (Pro `catalog:write` also permits draft
operations). Editing a live listing requires Pro `catalog:write`. A size
inventory update replaces the full map: include every size that should remain
offered, and use `0` to keep a size listed as sold out.
Suit sizes use the existing Fashion tool permissions; there is no separate
scope for suit sizing. Draft creation/editing uses `catalog:draft` (or
`catalog:write`), direct publication uses `catalog:direct_publish`, and live
listing edits use `catalog:write`.

Agents can set `sizeInventory` on `create_product_draft`, `create_product`,
`update_product_draft` and `update_product`:

- Inventory keys must exactly match the selected sizes; counts are whole
  numbers of zero or more. Sending `sizeInventory` sets the complete map.
- Sending `sizes` without `sizeInventory` preserves quantities for sizes that
  remain selected and assigns 100 units to each newly selected size.
- Sending `sizeInventory` without `sizes` derives the selected sizes from its
  keys. The total `quantity` is derived from the map; a supplied total must
  match it.
- Once a Fashion product tracks inventory per size, update the map rather than
  changing `quantity` alone. A listing without sizes can use ordinary total
  stock if it has no `sizeInventory` map.
- The migration `20261025210000_fashion_size_inventory` backfills existing
  Fashion products that already have sizes but no size inventory to 100 units
  per selected size. It does not require merchants to select sizes.

##### Sneaker stock by EU size

Sneaker stock is kept per canonical EU size, never per local system; the
storefront converts for the shopper. `list_products` returns `sizes` and
`sizeInventory` (for example `{"EU 40": 3, "EU 41": 0}`) for every product; a
null `sizeInventory` means stock is not tracked per size. Agents set it with
`sizeInventory` on `create_product_draft`, `create_product`,
`update_product_draft` and `update_product`:

- Keys must be `EU 35` to `EU 48`; values are whole numbers, and `0` keeps a
  size listed but sold out. An update replaces the whole map.
- `sizes` and the total `quantity` are derived (the sizes sorted, the sum of
  the counts). If an agent also sends them they must agree, the same rules as
  the merchant form (`sneakerStockError` in `lib/productUpdate.ts`).
- Once a product tracks stock per size, a bare `quantity` change is refused with
  a pointer to `sizeInventory`.
- Per-size stock is only accepted for Fashion or Sneakers listings. Draft
  creation runs the same `listingRuleError` as the merchant API, so sizes on
  other listings are rejected there too.
- A published edit that sets `sizeInventory` is guarded against a sale made in
  between, even when the total is unchanged, and fails with `STOCK_CHANGED`;
  read the product again and retry.

Pro `catalog:write` agents can archive and restore products. Use `list_products`
with `status: "archived"` to find archived
product IDs, then call `restore_product` to put one back in the active catalog.
Archiving follows the merchant API rules: it preserves the product and its
history, clears its pinned state, and is idempotent. Upcoming events and
screenings that have not finished cannot be archived. Both actions are scoped
to the authenticated merchant's tenant and recorded in the store audit log.

Order and ticket archive operations only hide completed records from the active
lists, and every one is recorded in the store audit log (one event per affected
order, with the agent key id) in the same transaction as the change; they never delete financial records or admission history. Only delivered
orders with no unresolved oversold issue and redeemed tickets can be archived.
Pro keys can restore archived records. Store profile updates include `logoUrl` and
`bannerUrl`. Agents can call
`upload_image` with raw base64 image data (maximum 5 MB), the file's MIME type,
and its destination purpose. The tool uses WRHSE's existing Cloudinary account
and upload preset, then returns an `imageUrl` for the agent to pass to the
relevant product, category, sub-category, or store profile tool. This uploads
the image only; it does not publish a draft or apply the returned URL by itself.
For local files, clients with terminal access should stream raw file bytes to
`POST /api/merchant-agent/images?purpose=product` instead of placing base64 in
a model message. Send the same bearer key, the image MIME type as
`Content-Type`, and an optional `X-File-Name` header. Supported purposes are
`product`, `store_logo`, and `store_banner`; category image uploads require a
scope not included in the current plans. Files are capped at
5 MB. The response contains the `imageUrl` to pass to a WRHSE catalog/profile
tool.
Profile updates use the same area, shipping, donation, audit, and review rules
as the Store Profile screen. Agents cannot change listing visibility or submit
publication payments.

GitHub Copilot Chat in VS Code supports the WRHSE remote HTTP MCP endpoint.
Copilot's user-level MCP configuration is shown in the merchant Docs Agents
guide. GitHub Copilot Business and Enterprise organizations may need an
administrator to enable MCP server access.

Public storefront browsing returns profile, category, and product details but
omits store, category, and product image URLs. It does not expose image files
or image links. The merchant's own store/catalog reads and the separately
permissioned image upload and edit tools retain their existing behavior.

The API stores only a SHA-256 digest of each high-entropy agent secret. MCP
requests are rate-limited per key (600 requests/minute) with an IP backstop for
invalid credentials. Key material is not included in responses after creation
or written to request logs.

#### Key lifetime and recovery

- A merchant can hold at most 10 working keys at once; revoke one to make room.
- A key expires 90 days after creation, even when used, and also expires after
  90 days without use.
- A password reset, and an admin changing the account's email (the recovery
  steps for a taken-over account), revoke every key on the account in the same
  transaction. An ordinary password change, which needs the current password,
  does not: revoke or rotate keys from Profile → AI agents instead.
- Permissions are checked against the current plan on every request. Expired
  Pro keys retain their credential but only their Free scopes work until Pro is
  renewed.
- The IP limiter, the key check and the per-key limiter run before the request
  body is read (`lib/agentGate.ts`), so a caller without a valid key never makes
  the server buffer a large body.

### Storefront (wrhseclient): code spec

_Source: `merchantwrhse/wrhseclient/docs/CODE-SPEC.md`_

### wrhseclient code specification

Every repository's local path (WRHSE in `C:\merchantwrhse`, the IVANA server
and SDKs in `C:\Projects`, the IVANA dashboard in `C:\DASHBOARDIVANA`) is in
[LOCAL-REPOSITORIES.md](LOCAL-REPOSITORIES.md).

How the storefront, merchant console and Android app are built, and the rules
their code follows. The stack-wide documents live in the API repository
(`SteveTambo/wrhseaiback`):

- [Architecture](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/ARCHITECTURE.md): components, data ownership, payment flows
- [Operations](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/OPERATIONS.md): deploy, rollback, recovery, secrets

Scripts and local setup are in the [README](../README.md).

#### Stack

Cinema screening, reservation, admission, cancellation and separate concession flows are documented in [CINEMA.md](CINEMA.md). Cinema extends the existing storefront and ticket paths; Food retains its separate checkout.

React 18 with Vite, server-side rendering, Redux (cart, auth, wallet) and
TanStack Query (server data). Deployed as the Cloudflare Worker
`wrhseaifront`; packaged for Android with Capacitor 8.

#### How a page is served

1. **At build time** (`npm run build`): Vite builds the client and SSR
   bundles; `scripts/wake-api.mjs` waits up to 2 minutes for the API to wake
   (Render sleeps it when idle); then `scripts/generate-sitemap.mjs` and
   `scripts/prerender.mjs` fetch the live catalog, page by page
   (`src/lib/catalogPages.ts`), and write the sitemap and a pre-rendered HTML
   page for every public store and product. `scripts/copy-ssr-template.mjs`
   turns the build manifest into `dist/route-head.json` (each page's
   stylesheet and chunk links) so prerendered and Worker-rendered pages link
   their own CSS from the head. If they can't reach the API,
   `npm run check:catalog-generation` stops the deploy rather than publish
   static-only pages.
2. **At request time:** Cloudflare serves anything in `dist/` directly
   (assets, pre-rendered pages, sitemap) without running code. Everything
   else reaches `worker/index.js`, which renders it with
   `src/entry-server.tsx`: new products and stores, `/verify/:code`,
   `/collect/:code`, `/account/*`, and `/embed/store/:tenantSlug` or
   `/embed/product/:id`. Embed requests resolve verified exact HTTPS ancestor
   origins through the API using the public `API_BASE_URL` Wrangler variable;
   missing, malformed or failed policy responses retain the default deny
   headers. The Worker also answers `/api/country`, per-store app manifests
   and the MUSE connector (`/muse/v1/`), each with its own rate limit
   (`src/lib/rateLimit.js`).
3. **In the browser:** React hydrates the page and takes over routing.

`server.js` runs the same SSR on Express for `npm run serve`. Security
headers are defined once (`src/lib/securityHeaders.js`) and mirrored into
`public/_headers`; `npm run check:security-headers` fails if they drift.

#### Layout

| Path                            | Contents                                                                                                                                                                                                                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/routesConfig.tsx`          | Every route. Public: `/`, `/area/:slug`, `/store/:tenantSlug`, `/store/private/:shareToken`, `/product/:id`, `/verify/:code`, `/collect/:code`, sign-in pages, legal pages. Signed in: `/account/*` (store setup, products, orders, tickets, categories, analytics, payments, team), `/messages` |
| `src/pages/`, `src/components/` | Screens and shared components                                                                                                                                                                                                                                                                    |
| `src/api/`                      | One wrapper module per API area, all on the single client in `httpClient.ts`                                                                                                                                                                                                                     |
| `src/hooks/`                    | Payment flows, merchant-page actions and drafts, wallet connection, page metadata, focus and back-button handling                                                                                                                                                                                |
| `src/hooks/payment/`            | Purchase checkout composition, payment state, intent, scan and order-recording hooks; shared Solana/EVM contract                                                                                                                                                                                 |
| `src/lib/checkout/`             | Pure checkout fingerprint and payment-attempt helpers                                                                                                                                                                                                                                            |
| `src/lib/`                      | Payment, money, PDFs, scan IDs, native and MWA bridges, SEO text, rate limiting                                                                                                                                                                                                                  |
| `src/redux/`                    | Cart, auth and wallet state (persisted)                                                                                                                                                                                                                                                          |
| `worker/index.js`               | The Cloudflare Worker                                                                                                                                                                                                                                                                            |
| `scripts/`                      | Sitemap, prerender, build checks, file-size and complexity ratchets                                                                                                                                                                                                                              |
| `android/`                      | Capacitor project; release steps in [android/RELEASE.md](../android/RELEASE.md)                                                                                                                                                                                                                  |
| `tests/e2e/`                    | Playwright: site smoke, checkout smoke, store editors, team workspace, tickets                                                                                                                                                                                                                   |

#### Client architecture and refactor boundaries

The large checkout and merchant screens are compositions of smaller hooks and
presentation components. The purchase hook preserves its public return
contract while payment intent creation, scan payment, and order recording are
isolated under `src/hooks/payment/`. `src/lib/checkout/` holds the pure
fingerprint and payment-attempt helpers. Solana and EVM hooks satisfy the same
`PaymentFlow` interface in `src/hooks/payment/types.ts`; keep the cart callers
independent of either implementation.

`src/components/Cart/Cart.tsx` composes the drawer, checkout dialog, item and
totals views, delivery form, payment-chain actions, scan state and PDF
generation. Keep dependent effects together in their owning hook and preserve
the persisted-state hydration gate: the server and first browser render must
agree on cart, account and wallet state.

Merchant screens keep route-level composition small. Ticket filters and
actions, product drafts and submission, product-list actions, store-profile
drafts and persistence, and messaging actions are isolated in focused hooks or
helpers. Their view components receive values and callbacks. The navbar keeps
effect ordering in `Navbar.tsx` while its scroll state and menu/action views
are extracted. See [ARCHITECTURE.md](ARCHITECTURE.md) and
[REFACTOR-PLAN.md](REFACTOR-PLAN.md) for module ownership, migration notes and
the completed extraction inventory.

The store map separates its query/state coordinator from toolbar, map canvas,
directory and city helpers. Donation dialogs compose amount, delivery details
and success views while `Donate.tsx` retains payment and consent orchestration.
Profile's account/team views and dialogs are separate from route-owned account
state; team rows and form/removal handlers are smaller modules. EVM checkout
keeps its existing public types and progress-stage export while recovery and
order recording live in `evmPaymentRecovery.ts`.

`npm run check:file-size` and `npm run check:complexity` are shrink-only CI
ratchets. They prevent the extracted modules from growing back into large,
hard-to-review files.

#### Payments in the client

The payment code is shared by purchases, donations and the store publication
fee; the fee-payment hooks also serve advertising and Agent Pro. It is
type-checked:

| Module                                                                                                                                           | Job                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/hooks/usePaymentFlow.ts`, `src/createPaymentIntent.ts`                                                                                      | The purchase flow composition: creates/reuses one intent per checkout and preserves the established caller contract                                                         |
| `src/hooks/payment/`, `src/lib/checkout/`                                                                                                        | Payment intent, scan and order-recording hooks plus pure checkout fingerprint and attempt helpers                                                                           |
| `src/hooks/useCheckoutScan.ts`, `src/lib/checkoutScan.ts`, `src/components/Cart/CartScanStep.tsx`                                                | Desktop Solana scan-to-pay: a wallet-less intent, a Solana Pay QR from `@habix/ivana-checkout`, API preparation errors when available, and the wait for the phone's payment |
| `src/components/Cart/useArcDesktopScan.ts`, `src/components/Cart/useArcWalletConnect.ts`, `src/lib/arcWalletConnect.ts`, `src/lib/arcScanPay.ts` | Retained for an Arc scan already in progress. Checkout no longer offers Arc scan to pay                                                                                     |
| `src/hooks/payment/useDonationPayment.ts`, `useIntentPayment.ts`                                                                                 | Typed donation and existing-intent payment flows, with donation intent, wallet, error and order-recording helpers                                                           |
| `src/lib/signSendConfirm.ts`                                                                                                                     | Build, sign and broadcast; the signature is saved before broadcast, then confirmed by bounded HTTP status polling                                                           |
| `src/hooks/useWalletConnectionBalances.ts`                                                                                                       | Loads USDC/HBX token balances and retries once after a transient browser network/fetch failure                                                                              |
| `src/lib/solanaCluster.ts`                                                                                                                       | Builds Solscan links and derives Alchemy's streaming WebSocket host for remaining subscription-based RPC calls                                                              |
| `src/lib/pendingPayment.ts`                                                                                                                      | Stores a payment in progress locally (never in a URL)                                                                                                                       |
| `src/hooks/usePendingPaymentRecovery.ts`, `src/lib/recoverPendingPayment.ts`                                                                     | On the next visit, re-verify a payment that was sent but not recorded                                                                                                       |
| `src/lib/verifyPaymentWithRetry.ts`                                                                                                              | Retries verification while the transaction isn't indexed yet                                                                                                                |
| `src/lib/paymentTypes.ts`                                                                                                                        | A verification counts as paid only when `success` is literally `true`                                                                                                       |

Rules: the client never prices anything (it sends product IDs and quantities);
a buyer who may have paid is never asked to pay again; the checkout token is a
bearer credential and is never logged, put in a URL or sent to analytics.

The Account Payments page also shows the minimal IVANA merchant-verification
status returned through the WRHSE API: status, whether approval is required,
and whether the tenant is a legacy account. When approval is required and
missing, it links to IVANA's merchant-verification page. WRHSE does not receive
the KYB profile or make the payment-eligibility decision; IVANA enforces that
gate when creating payment intents.

Checkout does not offer Arc scan to pay. Arc buyers connect MetaMask and
confirm one atomic USDC payment. A scan session that was already started can
still be resumed: MetaMask Mobile scans the pairing QR and approves the
connection on a chain it already has. Checkout then adds and switches the
session to Arc Testnet before any Arc-scoped RPC, receives the payer account,
binds it to the session, creates the payer-specific IVANA quote, and requests
one atomic payment confirmation on the phone. The session token is an unguessable bearer
credential sent only to the session API. A transient failure can retry the
existing pairing or payer-bound intent; it must not create another intent for
the same account. WalletConnect pairing is a connection step, not payment
approval. Arc checkout remains USDC-only and requires atomic execution;
Solana scan and mobile wallet connection are unchanged. The desktop receipt
comes from the settled order, not a client-calculated amount. The old
`/pay/arc/:token` page remains available for previously issued deep-link QR
codes.

When both `VITE_EVM_CHECKOUT=true` and `VITE_ARC_CHECKOUT=true`, the client uses
the public Reown project ID in `scripts/public-build-config.mjs` unless
`VITE_WALLETCONNECT_PROJECT_ID` overrides it. Configure the Reown project to
allow the deployed storefront origin; the ID is public client configuration.
Arc-enabled production builds also require the public
`VITE_ARC_PAYMENT_CONTRACT` and `VITE_ARC_QUOTE_AUTHORIZER` pins. Before
requesting wallet approval, checkout verifies the router address, payer, signed
quote, payout list and displayed total against those pins.
An unbound QR can be cancelled immediately and replaced. Once the phone has
bound a payer, its signed Arc authorization remains valid until expiry, so the
QR can only be replaced after IVANA confirms the old intent is safe.

After broadcast, `signSendConfirm` checks the transaction with the RPC's HTTP
`getSignatureStatuses` method instead of web3.js `confirmTransaction`, which
opens a `signatureSubscribe` WebSocket. Polling is bounded to eight seconds:
a confirmed or finalized signature succeeds, an on-chain execution error is
surfaced, and an unknown status remains pending for backend payment
verification. This avoids treating a failed WebSocket subscription as a
failed payment or sending the transaction a second time.

Wallet USDC and HBX balance reads use the configured Solana HTTP RPC. If the
browser reports a transient fetch/network-change `TypeError`, each read retries
once after 500 ms; if it still fails, the balance remains unavailable until a
later refresh. Other RPC and parsing errors continue to be logged. Alchemy's
HTTP RPC host and WebSocket subscription host are distinct, so
`getSolanaWsEndpoint` maps Alchemy `.g.alchemy.com` URLs to the corresponding
`.streaming.alchemy.com` WSS host for code paths that still use subscriptions.

Paying the publication fee has two more rules. A fee that was paid on chain
but not yet applied to the store is kept in session storage
(`src/lib/paidPublicationFee.ts`) until the store update succeeds, and the
dialog shows the retry instead of the pay button, so a failed save, a reload
or a verification response lost after payment never asks for a second payment.
Recovery hands the dialog the payment it found completed (`onCompleted`
receives the saved record, and `useIntentPayment` returns it as `recovered`).
And an intent is built for one wallet and one currency: the pay hook only
reuses a cached build for the same pair, and the dialog asks for a new intent
(a new idempotency key) when either changes.

Three more rules from the sixth review. A saved payment belongs to one
merchant and one store: the paid fee and the pending intent record carry an
`owner` (`publicationFeeOwner(userId, tenantSlug)`), a flow that passes it
sees only its own, and another account in the same tab neither resolves,
shows nor clears someone else's (the API binds the fee to tenant and user, so a
foreign one is only rejected). The recovery check still calls `onCompleted`
when its page has gone, because it clears the saved record as it resolves it
and nobody else can recover what was paid for; `useIntentPayment` saves the
fee there rather than leaving it to the dialog. And when the payment service
refuses a second build of an intent whose first response was lost, the hook
checks the intent is still unpaid (`created`, or hidden as 404) and exposes
`staleIntent`, so the dialog asks for a fresh intent; if the lookup fails or
the intent may be paid, it is kept.

Fee payments by QR add three rules. The API keeps one active fee intent per
store and per advertising draft and hands it back to a second tab, so the
dialogs never assume a new key means a new intent (`createStorePublicationFeeIntent`
and `createAdvertisingFeeIntent` return `alreadyPaid` when the fee landed and
only needs applying, which is finished from the retry step with no signature).
A wallet approval that is cancelled or refused after the transaction was built
leaves an intent no phone can build again, so the dialog names it as
`replaceIntentId` on the next create (unless a pending payment record says it
may have been signed) and IVANA agrees to retire the old one; if it can't yet
(a transaction was built in the last three minutes, or a signed attempt exists)
the create answers `FEE_INTENT_STILL_SETTLING` and the dialog shows the message;
"New QR code" does the same for the code it just proved dead. A replacement donation QR is built from the saved code's own snapshot
(`scan.payload`), not the form, because closing the dialog clears the form but
keeps the pending code; if no code results, `Donate` goes back to the details
step instead of staying on an empty QR step. And `useCheckoutScan` gives each
scope a generation: a replacement check that finishes after the account or
store changed records its answer for the old owner's storage only and never
touches the current owner's QR, loading state or lock.

Four more rules from the audit that followed. Each owner has a slot of their
own for the paid fee and for the pending intent record (`paidPublicationFee.ts`,
`pendingPayment.ts`: the key carries the owner), so a second account saving or
clearing its record can't touch the first one's; only the bare key, from before
owners, is shared. The wallet address is part of a checkout's and a donation's
fingerprint, because the intent and its built transaction belong to one wallet:
cancelling approval and switching wallets starts a new intent (a pending
payment that may already be on chain still blocks it first). The area removal
check in the store form counts a product filed under an area through a category
or, with no category, directly (`product.areaId`), and the API refuses the same
case with 409 `AREA_HAS_PRODUCTS`. And `package.json` overrides `sharp` to a
patched version for the Wrangler chain; keep `npm run audit:ci` green before
`npm run deploy`.

Two consequences of that first rule. When recovery finds an earlier checkout
payment completed, checkout clears the cart (`onCompleted`) as well as
warning, because the cart is persisted but the intent is not, and a kept cart
would be payable again under a new idempotency key. And every flow builds its
Solana connection per attempt: a cached promise would keep a failed
web3.js import (a stale chunk after a deploy) failing until reload.

Two more from the next audit. A payment attempt the service refuses to register
(expired, or otherwise refused with a 400) comes before the broadcast, so
nothing was sent: if the intent is unpaid (`lib/intentUnpaid.ts`: created,
expired or hidden as 404) checkout, donations and the publication fee drop the
intent, its built transaction and the idempotency key, and the next Pay press
starts a fresh one; an intent that may be paid is kept. And what the buyer
paid comes from the payment service: the verification's `totalPaid` (or the
built transaction's own total) is kept on the completed order as `paidAmount`,
and `paidAmountForOrder` uses it before converting at the bundle's
`VITE_USDC_TO_HBX_RATE`, which is only an estimate (the method step says
"about"). An order recovered after a reload has no `paidAmount` and falls back
to the estimate.

The cart is persisted, so it can hold products that no longer exist (a
deleted listing, or a store whose account was deleted). The API refuses them at
intent creation with code `CHECKOUT_PRODUCT_UNAVAILABLE` and
`details.productIds`; `usePaymentFlow` removes those lines from the cart,
toasts which product went and returns to the method step
(`onQuoteChanged`). The cart is not checked when it opens, because a product
page 404 cannot tell a deleted product from one in a private store reached by
share link. The product page asks before replacing a cart that holds another
store's items, and the API refuses a mixed order regardless.

Scan to pay (desktop only: not a mobile browser, not the Android app). The
buyer picks "Scan QR code" on the method step and enters delivery details, and
`usePaymentFlow.scanPay` creates the intent with no `walletAddress`, so nothing
is built until the phone's wallet asks for it. The QR is the SDK's Solana Pay
URL, drawn with `qrcode`; the SDK's `waitForSolanaPayment` finds the payment by
the intent's reference key and verifies it, and the paying wallet and signature
come from the chain, not the browser. The intent, checkout token and receipt
snapshot are kept in session storage (`wrhse.pending-payment.checkout-scan`)
so reopening the cart after a reload resumes the same payment, and a payment
the buyer's screen missed is still settled by IVANA's reconciler and the
settlement webhook. Closing the dialog only stops checking; it never cancels
what the phone may still send. A new QR is offered only after the old intent
has expired, its blockhash window has passed on finalized blocks, and two
reference checks find nothing (`canReplaceCheckoutScan`). A wallet payment
cannot start while a scan is pending, and the reverse. Each intent can be paid
once, so a declined payment needs a new intent.

Verified live on Solana mainnet on October 8, 2026: a 706 HBX order paid through
this flow settled in one transaction, `kM1anovpExt32wHUHzsS3x71Rkdsmz87yVjLnVxTXpH5AgZ8HsNqYc9kbpPd4aotZWnSFmiQ27amYnj4eWHsRku`, with
three transfers (600 to the merchant, 96 VAT, 10 platform fee). The order was
recorded and its ticket issued.

The What is IVANA page (`/what-is-ivana`) has a "Scan to pay" section
(`#scan`) that explains the QR flow: an animated illustration of a merchant's
screen, a phone and the approval (`ScanGraphic` in `IvanaScanGraphic.tsx`), the
four steps, and the SDK's two calls (`solanaPayUrl`, `waitForSolanaPayment`).
The code in the illustration is drawn from a fixed pattern and encodes
nothing; the caption and the image's accessible name both say it is an
example, so the page never shows a payable code. The animation plays once and
stops under `prefers-reduced-motion`. The steps follow ivanaservertenant's
"In person (Solana Pay)" paragraph and the SDK README; keep them in step.

Wallet payment progress. `usePaymentFlow` reports a `paymentStage` while a
wallet payment runs (`preparing`, `wallet` while the buyer approves,
`confirming` once the wallet has signed and the payment is sent, `verifying`
while IVANA checks it) and clears it when the attempt ends, however it ends.
The cart replaces the delivery form with `CartProcessingStep` during those
stages, so a buyer coming back from a wallet app on a phone sees where the
payment is without scrolling: an animated indicator, the three steps, and,
once the payment has been sent, a "do not pay again" notice. The success
screen shows a loader while the order and tickets are saved. All motion stops
under `prefers-reduced-motion`. Scan to pay has its own status row and does
not use these stages.

GET requests retry through `src/lib/httpRetry.ts`: a server that looks asleep
(no response, or an uncoded 502/503/504) gets a wake-up backoff, other 5xx
get two linear retries, and the API's own coded 503s (such as "not
configured") are not retried because they cannot fix themselves.

Wallets: browser extensions on desktop, "Open in Phantom / Solflare"
deeplinks on mobile browsers (`src/walletProviders.ts`), and Solana Mobile
Wallet Adapter in the Android app (`src/lib/mwaBridge.ts`).

##### EVM checkout rules

EVM checkout is a separate flow behind `VITE_EVM_CHECKOUT`; with it off the app makes no EVM request and shows no EVM UI.

WRHSE's current EVM checkout design is Arc-only and USDC-only. Base and Polygon implementation branches remain in the client and IVANA engine for compatibility; they are not the current buyer-facing payment design. Arc is separately hidden unless `VITE_ARC_CHECKOUT=true`. Its wallet path requires the wallet to report EIP-5792 atomic batch support and submits one batch containing exact USDC approval plus IVANA's quote-bound router call. It refuses the payment before submission if atomic support is unavailable; do not add the EVM transfer fallback to Arc. The retained Base and Polygon branches keep their existing EIP-5792 batch and individual-transfer fallback. Arc uses the merchant's same EVM treasury and supplier wallet mappings and does not require another merchant wallet address.

- **Who sees the network picker.** `showChainPicker` (`src/lib/evmFeature.ts`): when the merchant accepts an EVM chain and the buyer has Phantom or MetaMask installed, is connected to Phantom on Solana, or is already on an EVM chain so they can switch back. Solflare and the Android wallet stay Solana-only. The retained non-Arc branches offer Phantom and MetaMask; Arc Testnet offers MetaMask only. HBX is hidden on EVM chains, and the Pay with select is hidden when USDC is the only method. Treat non-Arc options as compatibility behavior, not the current WRHSE EVM offering.
- **Connecting.** Choosing a non-Arc EVM chain connects the preferred wallet (Phantom when it is the recommended wallet, otherwise MetaMask), switches its network, and polls `eth_chainId`. Choosing Arc Testnet opens MetaMask when the extension is already detected. Checkout does not open MetaMask on first paint. The navbar MetaMask action only requests an account; it does not switch to Arc or mark checkout ready. A dismissed prompt leaves the previous Arc account in place. If MetaMask cannot approve and pay in one confirmation, checkout clears the account and asks for a MetaMask update; nothing is paid. The panel shows Install MetaMask when none is detected, Waiting for MetaMask while the account, network, and capability check run, and Connected with the short address once they succeed. Use another account runs the same connect again. After a reload, an already-approved account is restored only when that wallet reports atomic support on Arc (`restoreEvmAccount` plus `canExecuteAtomicBatch`).
- **Pay.** Pressing Pay calls `evmAccountOnChain`. When `eth_accounts` already includes the checkout address and `eth_chainId` is the target chain, checkout continues to the funds check and the single payment confirmation. Otherwise it calls `connectEvmWallet` so the wallet can unlock or switch before any payment is requested.
- **Progress.** `useEvmPaymentFlow` reports the same stages as the Solana flow (preparing, wallet, confirming, verifying) so `CartProcessingStep` shows the same animated screen; the flow's own wording is the detail line (for example "Confirm payment 2 of 3 in your wallet").
- **Saved attempt.** The attempt is kept in browser storage until the order is saved. A quote that has timed out, with nothing sent from this browser and no leg paid on chain, is discarded and replaced; if any transfer was sent, it is kept and the chain is checked instead, so a leg is never paid twice. A new attempt is marked as not yet offered to the wallet, and the mark is cleared (and saved) just before its first transfer is handed over; while it is set, nothing can have been sent, so a changed cart (for example after the buyer edits it on a price-change review) replaces the quote at once instead of waiting about 15 minutes for it to expire. Attempts the wallet has seen, and ones saved before this rule, wait for the chain's proof.
- **Never pay twice.** A wallet batch is recorded in the saved attempt before the request goes to the wallet, and again with its reference; a retry follows that batch and never sends another. A saved transfer whose receipt reports a revert moved no money and is paid again.
- **A failed batch is forgotten.** A wallet batch the wallet reports as failed for good (status 400 or above) has its saved reference cleared, so a retry can pay afresh; what did land is read from the chain.
- **Funds first.** The wallet's USDC and gas are checked when the buyer presses Next on the network step and again before a quote is requested (`checkEvmFunds`, read through the wallet so no extra host is needed). On Arc chain ids 5042 and 5042002 a zero native balance says the network fee is USDC and points at faucet.circle.com. Other EVM chains still name test ETH or POL. A failure before anything reaches the wallet is a `NothingSentError` and is reported at once; only a failure after the wallet was asked may be treated as possibly broadcast.
- **Before sending.** The wallet's USDC and gas on the chain are checked and a plain message names what is missing; a raw gas-estimate failure with no revert data usually means no USDC on that network. The Arc checkout notice says the same thing in one line: connect MetaMask, approve Arc Testnet, then confirm one USDC payment. The merchant, supplier, tax, and platform amounts are paid together, and the network fee is USDC.

#### Fee and donation totals

Every single-amount payment screen (public store fee, advertising, Agent Pro,
donation) shows `PaymentTotalsSummary`: the amount, VAT when it applies, the
1.6% transaction fee and the total, computed by `singleAmountTotals` in
`src/lib/orderTotals.ts`. Agent Pro and advertising (`adFeeTotals.ts`) pass `{ vat: true }`. The numbers
must match what IVANA charges (`computeOrderTotalsFromLineItems` in
ivanaservertenant), so change both together; pay buttons show the total, the
Donate button the gift. Agent Pro receipt history is exposed by
`GET /api/merchant-agent-keys/subscription/receipts`; its authenticated API
retrieves every completed intent from IVANA using the exact
`wrhse-agent-pro:<store>:<account>` merchant reference. It does not treat the
local `receiptIntentIds` array as the complete history, because that field was
introduced after older payments already existed. IVANA returns the stored
amount breakdown and settlement details through a timestamped
`SETTLEMENT_WEBHOOK_SECRET`-signed server request. After activation, the
profile refreshes both the subscription status and receipt history so the
newly paid receipt appears without a page reload. The profile lists each
payment and builds its downloadable PDF with the same order receipt layout.
The single-receipt `/subscription/receipt` endpoint remains for the payment
success screen. Agent Pro belongs to the merchant account even if its payment
setup is later linked to another store: WRHSE retains the original payment
tenant for IVANA reconciliation and receipts, while keys use the account's
currently linked store and receive the account's active Pro permissions.

#### Checkout success, receipts and tickets

`src/components/Cart/useCartPdf.ts` builds the receipt and ticket PDFs in the
browser (`src/lib/orderPdf.ts`) from the order snapshot, with totals from the
server's quote. On phones the PDF is built as the success screen appears, so
the share sheet opens straight after the tap.

- A ticket order's dialog stays open until the tickets are downloaded once,
  **unless building the PDF fails**: the codes are in the confirmation email
  too, so a stale build or other failure releases the buyer and says where the
  codes are.
- Each ticket shows the whole order's total as "Order total paid", never a
  per-ticket price.
- PDF text that can be long (product titles, store names) is wrapped with
  `splitTextToSize` before anything is drawn to its right.

- The success step (`CartSuccessStep.tsx`) has exactly one primary (black)
  button, on top: the ticket download when there are tickets, otherwise Done.
  Its card shows the amount in the currency actually paid
  (`paidAmountForOrder`) and links the transaction on Solscan. The badge
  animation (ring and tick drawn by `stroke-dashoffset`, halo, burst) is
  decorative and `aria-hidden`, and `prefers-reduced-motion` shows the finished
  state with no motion.

The Orders tab lists donations as well as purchases; order lines go through
`itemsSummaryOf` in `OrdersList.tsx`, which handles the donation line shape.

#### Map, search and assistant

- **Country data and delivery reach:** supported country codes live in
  `wrhseapi/lib/servedCountries.json`. The API uses that list to validate
  country-specific store visibility and order details. The storefront's
  `scripts/generate-delivery-locations.mjs` reads the same file and rebuilds
  `src/lib/deliveryCountries.json` plus one province/city file per country;
  `scripts/generate-city-map-points.mjs` then rebuilds the matching city-map
  files. Do not edit these generated client files by hand. To add a market,
  add it to the API list first, regenerate both client datasets, and run
  `npm run check:country-parity` from wrhseapi. That check permits API-only
  countries during a staged rollout, but fails if the client exposes a
  country the API does not accept or if generated client files disagree.
- **Store map** (`src/components/StoreMap/StoreMapDialog.tsx`): stores are
  grouped by city and region, and placed from a static per-country file of
  city points (`loadCityMapPoints`). A store saved before regions existed has
  none, so it takes the region its city name uniquely resolves to; without
  that it formed a second group whose marker sat on top of the first. A city
  that resolves to several points, or none, stays in the directory without a
  marker.
  The dialog has one filter, the country (header, beside the title); there is
  no area filter, and the city/store count is a badge on the map. Its sky-blue
  accent is local: `.storeMapDialog` re-points `--color-primary` and
  `--color-primary-deep` to `--color-sky` and `--color-sky-deep`, so the rest
  of the site keeps its red.
- **Search** (`src/components/SearchPanel/SearchPanel.tsx`): `GET
/products/search`, the fuzzy catalog index the assistant also uses. It
  waits 250 ms after typing stops, cancels the previous request, and hides
  local stores outside the buyer's country, as the area pages do. Its
  `onClose` must stay stable (`useCallback` in the Navbar): its focus trap
  re-runs whenever `onClose` changes.
- **Assistant** (`src/components/AssistantWidget/`): every request is tied to
  the account that sent it and dropped if that changes. "Talk to a person"
  shows only while an admin is online, a live chat survives a reload
  (`sessionStorage`), and its poll slows to 30 s in a background tab. Check
  any new interval against the API's per-IP support rate limits.

- **Product page back link** (`src/pages/Product/ProductPageView.tsx`): a
  product reached from a store, search or the map had no way back. A "Back to
  <store>" link sits above the product and goes to the same store the "Sold
  by" link uses, `/store/private/<token>` for a private share link and
  `/store/<tenantSlug>` otherwise. It waits for the store to resolve, so there
  is never a link with a blank name.

#### Wishlist and product discounts

- **Wishlist** (`/account/wishlist`) is account-protected and separates saved
  products and stores into tabs. Products are assigned to a default `General`
  group and can be moved into user-created product groups; stores remain
  separate. `src/api/wishlistApi.ts` calls the API in production; the Vite mock
  API supports the local `/wishlist-preview` and `/storefront-preview`
  examples. `WishlistFavoriteButton` is shared by product cards and store
  pages, with save progress and toast feedback. The product and store cards
  link to their corresponding public pages. On product cards, the heart glyph
  is 18px while its button target remains 40px square.
- **Wishlist price and availability limits.** The buyer-agent API can enable
  daily snapshots for an individual saved product or product group
  (`wishlist:track`) and read up to 365 days of price and availability history.
  The storefront still does not expose those tracking controls or history
  charts. Its production wishlist response sets `oldPrice` to `null`, so the
  price-drop badge is not populated. Product cards show current stock quantity
  or an out-of-stock state; regular inventory uses the catalog quantity, while
  cinema availability uses remaining capacity and the sales window. Older
  price snapshots predate availability fields and therefore have no historical
  stock value. Public area trends remain aggregate quantity, not item-level
  stock history.
- **Discounts** are integer percentages from 0 to 99. The shared
  `ProductDiscountField` is used by create and edit forms;
  `discountedProductPrice` supplies display prices to product cards and product
  pages. The API remains authoritative at checkout: it calculates the
  discounted unit price to two decimal places and records that price in the
  checkout snapshot. `/discount-preview` provides a slider-driven local
  example using mock catalog data.

#### Mailing list and legal pages

- **Two sign-up points, one endpoint.** The newsletter dialog
  (`src/components/NewsletterDialog/`) and the footer form
  (`src/components/Contact/Contact.tsx`) both call `subscribeNewsletter`, which
  posts `consent: true` and records `subscribed` locally so the dialog stops
  appearing. Because consent is recorded, each form shows a consent line that
  links `/privacy`; a new sign-up point needs the same line. The dialog's
  reward copy never says whether an email has an account.
- **Catalog filters** (`CatalogFilters`, `CategoryCarousel`) hold no state:
  Store and Area own it and clear category and sub-category selections when
  the store or area changes, since those ids are per tenant. The price label
  follows the slider at once; the page price, and so the product query,
  commits after 300 ms of rest.
- **Legal pages** (`src/pages/Legal/`) describe what the platform does, so
  they move with it. The Terms state the 1.6% transaction fee on every
  payment, which payments carry VAT (sales, advertising and Agent Pro), and the 150
  USDC annual public store fee, including the free return to public within a
  paid year and the fee on reapplying after a rejection
  (`wrhseapi/lib/publicationFee.ts`). The Privacy Policy covers the mailing
  list and every use of the detected country (flag, local stores, search,
  checkout eligibility). Change a fee, a data flow or a sign-up form, change
  the policy and its "Last updated" date too. Internal links use `<Link>`,
  not `<a href>`, so they stay in the app.

#### Sizing and type

Desktop and phone sizes come from three build-time rules, so a component's
own px values are not what the browser shows:

1. **Every px becomes rem** (`postcss-pxtorem` in `vite.config.js`), so the
   root font size scales the whole UI. `app.scss` sets the root to 16px, and
   to **14.4px (90%) on desktop with a mouse** (at least 1025px wide, fine
   pointer). Phones and tablets stay at 16px, which also keeps form fields at
   the 16px that stops iOS zooming into them.
2. **Every font size is 1px smaller than written**
   (`scripts/postcss-shrink-font-sizes.mjs`, `byPx: 1`), except `!important`
   declarations, icon (`svg`) rules and `html` rules.
3. **MUI is styled from JS**, so neither step reaches it. `src/lib/muiTheme.ts`
   mirrors them: base type 13px and body text 15px (MUI's defaults less 1px),
   and spacing in rem so it follows the root.

Two traps, both of which shipped bugs:

- **Size the layout and the text together.** Enlarging only the text on
  desktop (a font-only scale) left every card, panel and button at its old
  width, so content looked squeezed and the assistant's send button was
  pushed out of its panel. To change desktop size, change the root.
- **px in an MUI `sx` prop isn't converted.** `minWidth: 140` stays 140px while
  the stylesheet around it scales to 90%, so it can overflow its container
  (the team Remove button did). Use rem, a percentage or `100%` of a sized
  wrapper.

#### Image uploads

`src/components/UploadWidget/UploadWidget.tsx` wraps Cloudinary's unsigned
upload widget (no credential reaches the browser; images are stored as
URLs). Its `onUploadStateChange` turns on at `upload-added` and off at
`success`, `close`, **or unmount mid-upload**. A form that disables its submit
button while an upload runs relies on that: the product form hides the
uploader once it has two photos, which unmounts it during the second photo's
own success, before any `close` arrives.

#### Homepage advertising

Profile → **Advertising** (`src/pages/Profile/Advertising/`): four subtabs,
Add submission, Submitted, Accepted and Rejected. The rules (fee, photo
standard, open months) come from `GET /advertising/config`; they are enforced
by the API, and the form only mirrors them.

- **Three photos, one winner.** A submission holds up to 3 photos (`maxPhotos`
  from the config); the admin selects one of them to run, and the others show
  as "Not selected" under Accepted. A selected photo runs on a rolling basis:
  "From <date>, until a new photo takes this slot", and once replaced or
  taken down it shows the dates it ran. The panel styling (`Advertising.scss`)
  follows the other profile panels: rounded cards, the raised-tab look for the
  subtabs, the red gradient on the main action.
- **Photo destination links.** Each photo can have an optional HTTP(S) link.
  Merchants can set it before paying and edit or clear it from Draft, Submitted,
  Accepted or Rejected history; saving a link does not change the review or
  placement. **Learn more** on the homepage carousel opens the selected photo's
  destination in a new tab, or its merchant's storefront when no destination is
  set (including the private storefront route for private stores). The API
  validates the URL and scopes edits to the owning merchant
  (`PATCH /advertising/submissions/:id/photos/:photoId/link`).
- **Crop before paying.** `PhotoCropper` lets the merchant move and zoom an
  original inside a frame with the 1600 × 1896 proportions and uploads exactly
  that crop (`src/lib/adImage.ts`: `cropGeometry` is the tested maths,
  `renderCrop` draws the JPEG, `uploadAdPhoto` sends it to Cloudinary with
  the unsigned preset). A crop whose source is under 1200 px across is refused
  as too small to stay sharp. Originals may be up to 15 MB.
- **Pay 5.88 USDC & Submit** (the 5 USDC fee plus 16% VAT and the 1.6% transaction fee) stays disabled until there is a photo and the
  requirements/permission/no-refund acknowledgement is ticked. It saves a
  draft (`POST /advertising/submissions`), then `AdvertisingPaymentDialog`
  creates the intent (`/webthree/create-advertising-fee-intent`), pays it with
  `useIntentPayment` and submits the receipt. A payment that landed but whose
  submit failed (or a reload mid-way) shows **Finish submission** instead of
  the pay button, kept in session storage under an `advertising:<user>:<draft>`
  owner, so the merchant is never asked to pay twice. An unpaid draft shows
  Pay/Delete instead of a second form; a month with a paid entry shows a note.
- **Homepage slider** (`src/components/Slider/Slider.tsx`) fetches
  `GET /advertising/carousel` after mount and swaps the live photos into
  their slots (1 to 5), through `cloudinaryUrl` at 800 and 1600 wide. A slot
  without one, an empty or failed response, and a photo that errors, all keep
  the default `hero-N` photo. **Learn more** at the top right follows the
  selected slide, opens its optional destination link in a new tab, or falls
  back to that merchant's storefront when no destination was provided.

#### Store profile

- **Store link and QR code.** A private store, or one awaiting review, shows its private link (`/store/private/<token>`); a live public store shows its public address (`/store/<slug>`). Both offer Copy and a QR code. Show the public one only once the saved store is actually public, not while the form is merely set to public.
  `src/pages/StoreSetup/StoreProfileForm.tsx` composes the store editor across two tabs, with draft, action, dialog and section logic extracted:

- **Areas** are saved only by **Save areas**, which first refuses to remove
  an area that still has categorised products. For an existing store, **Save
  changes** sends the saved areas, so it stops and points to Save areas when
  there are unsaved area edits rather than drop them.
- The **location** (country, region and city, all or none) is on the Areas
  tab and is saved by either button. A blank one is sent as `""`, which the
  API schema must keep accepting.
- The **visibility** rules, the publication fee and private links are in the
  API's [Architecture](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/ARCHITECTURE.md)
  document; the form mirrors them (`needsPublicationFee`) and must change with
  them.

`/store/private/:shareToken` (`src/pages/Store/Store.tsx`) redirects to
`/store/:tenantSlug` once the store is approved and public.

The API only lists a private store's products, categories and sub-categories
when its share token is sent, so the private page passes `shareToken` with
every catalog read. The merchant's own lists (`fetchMyCategories`,
`fetchMySubCategories`, `fetchMyProducts`) use the signed-in `/mine` routes,
never the public lists, so they work whether or not the store is listed.

The Categories tab (`CategoriesManager.tsx`) is laid out for a phone first. At
560px and below a category is a compact two-line row: thumbnail and name with
Delete at the right, then the area picker and Edit image. The actions wrapper
uses `display: contents` so each button takes its own grid cell, and those
placements are scoped to `.storeSetupListItemRow` because the add form reuses
the same area select. A header "Add category" link jumps to the form, which
otherwise sits below the whole list (`#add-category`, `#add-sub-category`); an
empty area shows as a short note, not a tall card. The cards keep their
bottom border (the generic list rule used to remove it from the last row).

#### Conventions

- **HTTP** goes through the wrappers in `src/api/`, never axios directly.
  The client's interceptor order is load-bearing (`src/api/httpClient.test.ts`).
- **Safe-area insets** use `var(--sat)` and friends, never
  `env(safe-area-inset-*)`: Android's WebView doesn't populate them.
- **Storage** goes through `src/lib/safeStorage.ts`, because private browsing
  can disable it. It stores **strings only** (`String(value)`), so objects
  must be `JSON.stringify`d on the way in and parsed on the way out; an object
  written directly is saved as `"[object Object]"`.
- **Error messages** shown to a person come from the API
  (`err.response.data.message`, normalised by `src/lib/apiError.ts`) with a
  plain fallback. Never show `err.message` for a failed request: it is axios's
  own "Request failed with status code 500". `err.message` is fine for errors
  the code throws itself and for wallet errors.
- **Polling** must respect the API's rate limits and Neon's 5-minute suspend;
  check requests per visitor before shortening an interval.
- **Page metadata** comes from `useDocumentMeta` and `useJsonLd` per page.
- **Accessibility:** prefer a real `<button>`; otherwise `role`, `tabIndex`
  and a key handler (`src/lib/a11y.ts`).
- **Callbacks that hooks re-register** (`useBackButton`, `TicketScanner`'s
  `onDetected`) are read through a ref, never an effect dependency. Callers pass
  plain closures, and re-running the effect moves an older layer to the top of
  the Android back stack or restarts the camera.
- **Overlapping async work** carries a generation: `useAsyncAction` bumps one
  on `reset()`, and the ticket history list keeps the latest request id, so a
  stale response can't write over a newer one or release its guard.
- **`String.replace` with built text** (SSR and prerender meta, the root div,
  critical CSS) always takes a replacer function. A `$&` or `$'` in a URL or
  store name would otherwise expand into the page.
- **Server-rendered pages link their own CSS.** Route CSS lives in the lazy
  page chunk, so without a `<link>` in the head the markup paints unstyled
  until the chunk loads. A new lazy page route that is server-rendered must be
  added to `PAGE_MODULES` in `scripts/route-styles.mjs`; the build fails if a
  listed module is missing from the manifest.
- **Private caches:** every account-scoped React Query key's first segment is
  listed in `src/lib/sessionCache.ts` `PRIVATE_KEYS`, or logout won't purge it.
- **Responses:** errors from the Muse connector are `no-store` and a 429 carries
  `Retry-After`; secret-URL SSR pages (`/verify`, `/collect`, private store)
  are `private, no-store`; `/account` is `noindex`. Cloudflare's
  `Response.redirect()` has immutable headers, so a redirect is copied before
  the security headers are set.
- **Embedding:** ordinary pages and prerendered content remain
  `frame-ancestors 'none'` with `X-Frame-Options: DENY`. Only Worker-rendered
  `/embed/*` responses may replace those directives, and only with the API's
  verified exact HTTPS origins. Embed pages are noindex and private/no-store.
  Private listings and share-token embeds are not supported; checkout hands
  off to a top-level WRHSE page.
- **`npm run serve`** runs production unless `NODE_ENV=development`; an unset
  `NODE_ENV` must never mean no CSP or HSTS. Build scripts catch their own
  failures and skip bad rows (unparseable `lastmod`, unsafe slugs) rather than
  failing a deploy that already built.
- **A blocked store** can always leave Store Setup (Contact support, Back to
  home, Escape); only a rejected store is held until it switches to private.
- **Form validation** never relies on the browser's `required` bubble: the
  Capacitor WebView does not show it, so an incomplete form just did nothing
  (an event end date left blank on Add Product). Forms set `noValidate` and
  check in code with `src/lib/formValidation.ts` (`requireFields`,
  `requireEmail`, `failValidation`), which names the blank fields in one error
  toast and scrolls to the first. Keep the `required` attribute for
  accessibility. Required on Add Product: title, price (at least 1), quantity
  (whole, 0 or more), one payment currency, the event end date for a ticket,
  a store area when there are several and no category, and the supplier
  wallet for consignment; the API enforces the end date and stage for events.
  Fashion sizes are optional. When selected, the merchant chooses one system:
  letters `XS` to `XXXL`, waist `W26` to `W44`, men's shirt collars `C14` to
  `C18.5` inches, men's suit chest sizes `34` to `54` with jacket lengths
  short (`S`), regular (`R`) or long (`L`), or women's UK dress sizes `UK 6`
  to `UK 24`. Individual stock values determine the submitted total quantity;
  without sizes, the merchant sets ordinary product quantity.
  The supplier wallet (`SupplierWalletField`, used by both product layouts)
  takes only a Solana address: IVANA pays the supplier's share of a Solana
  payment straight to it, while EVM supplier payouts are mapped separately on
  IVANA's Wallets & mints. Input that can't be part of a Solana address (an
  `0x` address, a character base58 never uses, more than 44 characters) stays
  visible with a red error saying why (`src/lib/solanaAddress.ts`); submit
  refuses it (`PublicKey`). Erasing refused input as it was typed looked like
  a broken field, so the text is kept.
  A submit button that is disabled until its field has a value needs no toast.
- **Colors** come from theme tokens; `npm run lint:styles` rejects new
  hard-coded colors.
- **Page chrome and navigation.** `routesConfig.tsx`'s layout renders the page
  inside `<main id="main-content">` with a skip link before the navbar. A
  change of pathname scrolls to the top, except back/forward (the browser's
  own restoration), a `#fragment`, and a query-string-only change (filters and
  tabs). The toast stack's live region stays mounted while empty so screen
  readers announce what is added to it; error toasts use `role="alert"`.
- **Homepage rows load when near view.** `FeaturedProducts` waits for an
  `IntersectionObserver` (400px margin) before asking for the country and its
  products, so the rows below the fold don't all hit a sleeping API at once.
  Without `IntersectionObserver` it loads immediately. Anything that sets a
  row's query must keep `enabled` false until then.
- **Key a list's remount on the settled value.** A table keyed on raw search
  input remounts on every keystroke; key it on the debounced value
  (`settledSearch` in `ProductsList`). Build `Intl` formatters once at module
  scope, not per call. A store request that fails for any reason other than
  404 or 403 offers "Try again" rather than "couldn't be found".
- **Edit a product from `/products/mine`, not `/products/:id`.** The public
  `GET /products/:id` answers 404 for products of private or pending stores,
  which is where new merchants start, so `ProductForm` must keep using the
  owner's list.
- **The cart drawer is a modal.** `CartDrawer.tsx` gives the drawer `role="dialog"`,
  `aria-modal`, a focus trap (`hooks/useFocusTrap.ts`), Escape to close, a body
  scroll lock and focus restore. While the checkout `Dialog` is open that
  dialog owns all of it, so the drawer's trap and Escape step aside. Because it
  is a real dialog, the newsletter popup's `[role="dialog"]` guard now sees it.
- **Checkout validation reports every blank field at once.** `validateForm`
  lists them in form order, the fields are marked after the first failed
  attempt (and clear as they fill) and the first one with a text input takes
  focus. Donate keeps its own one-message-at-a-time check.
- **Countries are read synchronously when cached.** `cachedCountry()` lets
  Store, Area and the homepage rows start their first request in their first
  render; `detectCountry()` is only awaited on a cache miss.
- **Offline is not a sleeping server.** With `navigator.onLine === false`,
  `httpRetry.ts` fails a GET at once instead of retrying through the "waking
  up" budget, and queries run with `networkMode: "always"` so a page reaches
  its error state (with its retry button) rather than staying on a skeleton.
  Mutations keep React Query's default.
- **Share overlapping reads with `fetchShared`.** Screens that mount together
  and ask for the same thing (account, store profile, saved payment key) call
  `lib/sharedFetch.ts`, which collapses them into one request and keeps
  nothing once it settles. The scope is the account id, so a pending answer
  never crosses accounts.
- **Unsaved edits are guarded.** `UnsavedChangesGuard` warns on tab close and
  on moving to another page (a query-string-only change stays on the form). A
  form passes whether it differs from what was loaded or last saved, and sets
  `bypassRef.current` just before a deliberate navigation after saving. It
  needs a data router, so it renders nothing on the server or under a plain
  `MemoryRouter`. `ProductForm` and `StoreProfileForm` use it; the account
  profile and password forms do not yet.
- **The service worker precaches the shopper path only.** `vite.config.js`'s
  `globIgnores` leaves out sign-in, the merchant console, shared merchant
  helpers and Capacitor's web shims (`web-*.js`); a `CacheFirst` rule keeps
  them after first use ("lazy-assets", hashed names, so never stale). That cut
  the precache from 67 files / 686 KB to 24 files / 563 KB gzip, and the worker
  registers once the page has loaded and the browser is idle, so installing it
  doesn't compete with the first paint. A new merchant or auth route chunk
  must be added to `globIgnores` or it is precached for every visitor.
- **`build.target` pins Chrome 80** (the APK's `minWebViewVersion`), so syntax
  newer than that (`??=`, `||=`) is lowered rather than crashing an old
  WebView. Output size was unchanged when it was set.
- **One retry layer.** `httpRetry.ts` retries a failing GET itself, so React
  Query doesn't retry a request that was already retried (`_retryCount`) or
  waited out (`_waking`); stacking both made up to six requests for one read.
- **Loading is never shown as "none yet".** The category strip takes a
  `loading` prop and shows placeholders until its categories arrive (it used
  to render "Coming Soon" tiles), the store title shows a skeleton instead of
  "…", and the merchant tables use `PanelSkeleton` rather than a small spinner.
- **Emptying the cart asks first** (`ConfirmDialog`), and the drawer's Escape
  and focus trap step aside while that dialog is open.
- **Measured and left alone.** Splitting MUI out of `manualChunks` saved about
  23 KB gzip on first visit but made every deploy re-download MUI for
  returning visitors (it changes with the entry), so `vendor-mui` stays its own
  chunk. The support-chat poll is already tuned to the API's rate limits,
  slows when hidden or closed, and only runs while a chat exists. Browsers
  fetch a font weight only when a page uses it, so unused Open Sans weights in
  the Google Fonts request cost nothing. (Superseded: Open Sans is now
  self-hosted, see the next bullet.)
- **08 Underground has lowercase glyphs only.** Any heading set in it needs
  `text-transform: lowercase` at every width, not just on phones; otherwise
  the initial capital falls back to the system font (seen on the newsletter
  title, whose rule had been added only inside the mobile media query).
- **Open Sans is self-hosted, and image files keep their URLs.** The font is two
  variable woff2 files (latin, plus latin-ext behind `unicode-range`) in
  `public/fonts`, declared with `@font-face` in `index.html`'s inline `<style>`
  and the latin file preloaded with `crossorigin` (font fetches are CORS even
  same-origin). That removed a render-blocking Google stylesheet and two
  origins, so the CSP no longer allows `fonts.googleapis.com` or
  `fonts.gstatic.com` (keep `public/_headers` and `src/lib/securityHeaders.js`
  in sync). `/fonts/*` is cached immutable, so change a font by changing its
  filename. Oversized unreferenced images in `public/img` (`ken.png`, `en.png`,
  `vipwclogo.png`) were re-encoded in place rather than deleted, because a
  store's logo URL in the database may point at them.
- **The hero shows a paid photo from the first paint, never default-then-paid.**
  The prerendered page always carries the default photos, and the API's answer
  arrives after React has loaded. So: `src/lib/carouselCache.ts` remembers the
  last answer (6-hour limit, written on every answer including "none live",
  never on a failed request); the slider applies it before the first paint
  (`useLayoutEffect`, so no hydration mismatch); `lib/carouselPrefetch.ts`
  starts the request when the bundle runs on `/` and the slider takes it over
  rather than sending a second; and `public/early-carousel.js` (a same-origin
  file, since the CSP forbids inline script) marks `<html data-hero-ad>` so the
  stylesheet hides the default first photo and preloads the paid one. The
  slider clears the mark once the paid photo is up or the API says there isn't
  one, and the stylesheet reveals the default after 4 seconds regardless. The
  paid photo is laid over the default (never swapped for it) and fades in once
  loaded, or appears at once if the browser already had it. The cache key, age
  limit and Cloudinary transform exist in both the script and the library;
  `src/lib/earlyCarousel.test.ts` runs the script against the library. Not
  done on purpose: injecting ads into the HTML from the Worker, because `/` is
  a prerendered asset served ahead of the Worker and would have to be routed
  through it, with an API call, on every home page request.
- **A ref that sets state must be idempotent.** An inline `ref` callback runs
  again on every render, so a setter that always builds a new object loops
  ("Maximum update depth exceeded"). jsdom never reports an image as complete,
  so only a test that stubs `complete` and `naturalWidth` can catch it.
- **The mobile menu doesn't list the areas.** Search already offers them, and
  the menu is kept to account, cart and information links. The desktop Shop
  dropdown still lists them. The areas query still runs (search and the
  dropdown use it); its retry-on-open now fires when search or the Shop
  dropdown opens, not the mobile menu.
- **Cinema is purple and black, events are red and black.** Cinema has its own
  tokens (`--color-cinema-*` in `styles/_tokens.scss`): the homepage row is a
  lavender section with a black top rule, its empty-state cards are black with
  purple light and four illustrations (ticket, popcorn, clapper, film reel),
  and a real screening card carries a black "Screening" badge. Admission
  tickets share one PDF layout (black band with a coloured rule, coloured
  title, tinted plate, framed code, black footer band) in
  `lib/orderPdf.ts`: purple for cinema (`CINEMA_PDF_COLORS`), red for events
  (`EVENT_PDF_COLORS`). The two palettes must stay distinct so the door can
  tell the tickets apart; a test checks neither ticket uses the other's
  colour. The CSS tokens and the PDF's RGB values are the same purple.
- **What is WRHSE has a Cinema section** (between Events and Collecting an
  order) that reuses the door layout with a purple cinema ticket graphic
  (`TicketGraphic variant="cinema"`; events keep the red one). Its six steps
  (`CINEMA_STEPS`) restate `docs/CINEMA.md`: one listing per screening, places
  held while a buyer pays, one screening per checkout with snacks as a separate
  Food order, the purple and black A5 pass, choosing the screening at the door,
  and cancellation with an owner-confirmed refund. Change a rule there and this
  section changes with it.
- **Demo artwork is generated and cropped for the card.** `scripts/generate-demo-art.mjs`
  draws the original posters, merchandise, food, beauty products and store
  logos and banners into `public/img/demo` (re-run it to regenerate; the file
  names are the contract with wrhseapi's `lib/demoCatalog.ts`). Product cards
  crop every image to a 1:2 portrait with `object-fit: cover`, so product
  scenes are drawn on a 2:3 canvas and every title and subject stays inside
  the central 450 of 600 units; an image that ignores that loses its edges on
  the card (a first poster lost the sides of "MIDNIGHT REEL").
- **Dialogs use the app's own components, never the browser's.** A confirmation
  is `ConfirmDialog` (or `SharedDialog`), not `window.confirm()`, which can't be
  styled and looks like another site: the unsaved-changes warning and the
  cinema "Cancel this screening?" check both use it. Anything shown inside a
  dialog goes in its padded content, not beside it: the cinema attendee dialog
  passes the screening summary to `CartDetailsStep` as `summary`, and it sits
  on a purple plate under the header (a first version rendered it above the
  header, flush against the edge). A merchant panel that does something
  irreversible (cancelling a screening) is a styled danger panel with a
  confirmation dialog, not bare form controls.
- **A schema that echoes the API must accept everything the API accepts.** Cart
  line sizes are Fashion (`S` to `XXL`, or waist `W26` to `W44` for jeans,
  from `src/lib/fashionSizes.ts`) or a shoe size in any display system
  (`EU 42`, `UK 8`, `US 8.5`, `26.5 cm`); `isCartSize` in `src/lib/shoeSizes.ts`
  is the one test, used by the payment-intent schemas, the multichain schema and
  the cart handoff. A hard-coded enum in any of them once made every cart with
  shoes fail before the request left the browser. Likewise, a form that backs
  two pickers with one array (`form.sizes`) filters it by listing kind before it
  validates or submits (`listingSizes`), and an Areas-tab save updates only the
  areas in the draft, never the Details tab's unsaved edits.
- **Text shown to people has no em dashes.** `src/i18n/noEmDash.test.ts` checks
  the message files and the prerender script; the API has the same rule for its
  emails and replies.
- **Buyer name and email are optional at checkout.** The cart does not require
  them; the API fills placeholders only in the copy it sends to IVANA, and no
  email goes to a blank address.
- **Buttons inside an MUI `Alert` are restyled, not left at MUI's blue.** The
  theme (`src/lib/muiTheme.ts`) paints every alert in the purple notification
  surface with white text, so a default text `Button` inside one is blue on
  purple and unreadable. Put alert actions in a row and style them with the
  notification tokens, as `.paymentsAlertActions` does on the payments page
  (`AccountPayments.scss`).
- **Size budgets measure what a visitor pays.** `scripts/bundle-budget.mjs`
  (run by `npm run check:bundle`, which `build:deploy` ends with) limits the
  stylesheet `index.html` links to 50 KB gzipped (every page waits for it; about
  26.5 KB in the 2026-10-28 production build), each route's stylesheet to
  15 KB gzipped (about 8.4 KB for the largest), the JavaScript total to
  4.48 MB and the largest chunk to 600 KB. The JS aggregate cap includes the
  route-lazy agent buyer checkout guide (about 8 KB across locale bundles);
  that content does not increase the initial storefront payload. A total of
  raw CSS across all routes used to be the gate; it blocked a deploy over
  harmless growth in pages most visitors never open, so it was replaced.
  Raise a limit with a written reason, as the JS one was for the EVM chunk.

#### Local buyer MCPs

Buyer checkout does not run in this repository. Customers choose one of two
local, independently versioned packages:

| Package               | Local source                                                        | Network and payment       |
| --------------------- | ------------------------------------------------------------------- | ------------------------- |
| `wrhse-buyer-mcp`     | `C:\merchantwrhse\wrhsebuyermcp` (`SteveTambo/wrhsebuyermcp`)       | Solana Devnet checkout    |
| `wrhse-arc-buyer-mcp` | `C:\merchantwrhse\wrhsearcbuyermcp` (`SteveTambo/wrhsearcbuyermcp`) | Arc Testnet USDC checkout |

The customer runs the selected MCP locally. A WRHSE agent key with
`checkout:purchase` authorizes intent creation; each package uses its own
network-specific burner-wallet secret. Secrets stay in the local process.
Both packages require explicit MCP form approval before signing. Their
TypeScript sources build to compiled JavaScript for publishing; current
versions and setup commands are maintained in
`src/pages/WhatIsAgenticAi/BuyerMcpInstallOptions.tsx` (Solana `0.4.0`, Arc
`0.4.0`).

Arc `prepare_checkout` returns server-priced items, an item subtotal, VAT,
transaction fee, full USDC total, the payer wallet and quote expiry. The order
record's legacy `totalAmount` is the merchandise subtotal; `totalUsdc` is the
amount actually paid. Keep both labels explicit in buyer-facing summaries,
approval prompts and receipts to avoid presenting the subtotal as the charge.
The MCP approval form identifies Arc Testnet, the USDC token, router, payer,
recipient wallets and quote expiry. One approval authorizes an exact USDC
allowance transaction followed by a separate quote-bound router payment. If a
payment result is uncertain, `recover_checkout` checks the original intent and
must be used instead of paying again.

On completion the Arc MCP automatically saves a local PDF receipt, including
collection or ticket QR credentials where present. `download_checkout_receipt`
can reopen/save it again without initiating payment. Keep the receipt private.
The Solana MCP also saves a local receipt and has its own recovery behavior.
Package setup instructions are in the agentic AI explainer and the package
README files.

Storefront Solana confirmation stays in `src/lib/signSendConfirm.ts`: bounded
HTTP `getSignatureStatuses` polling, because IVANA's intent-scoped relay has
no WebSocket. The old `tools/wrhse-buyer-mcp` path in this repository is gone.

#### Configuration

Build-time only. `.env.production` holds every production value (all public:
API and IVANA URLs, Solana cluster, mints and RPC (devnet today), Cloudinary preset, Sentry
DSN) and is committed. A change needs a rebuild and redeploy. The Worker has
no runtime secrets.

#### Quality gates

**The storefront is deployed manually.** A push to `main` runs GitHub CI but
does not confirm a production deploy. Deploy from an authenticated checkout
with `npm run deploy`; it runs lint, typecheck, type-suppression and style
checks, translation validation, coverage tests, the dependency audit, the
production build, and catalog, header and bundle checks before `wrangler
deploy`. Verify the resulting deployment in Cloudflare → Workers →
`wrhseaifront` → Deployments. A Cloudflare Workers Builds error while cloning
the repository occurs before the build command runs; treat it as a Git
integration or Cloudflare infrastructure failure, not as evidence of a source
build failure. The audit gate (`scripts/audit-gate.mjs`) fails closed:
`scripts/audit-report.mjs` rejects anything that isn't a complete `npm audit`
report, because npm prints JSON with an `error` and no advisories when the
audit itself fails, which would otherwise read as a clean pass.

GitHub CI still runs on every push and pull request. Before pushing, run at
least `npm run typecheck`, `npm run check:type-suppressions` and the tests for
what changed; `npm run deploy` runs the full gate before publishing.

**Coverage floors** in `vite.config.js` fail the test run below 87% of lines,
80% of branches and 76% of functions overall, with higher bars for
`src/lib/**`, `src/redux/**` and `src/pages/StoreSetup/**`. They sit just
under the measured level, so coverage can only rise; raise them when it does.

**New files must be type-checked.** `npm run check:type-suppressions` fails on
a new `@ts-nocheck` (older files are listed in `typecheck-baseline.json`); add
JSDoc types instead. Tests run in Node 22 in CI and Node 24 on the main
development machine: React Router data-router navigation and loaders build a
`Request`, which Node 24's fetch rejects when jsdom supplies the
`AbortSignal`, so tests supply route errors as `hydrationData` instead of
running loaders.

### Storefront (wrhseclient): Cinema

_Source: `merchantwrhse/wrhseclient/docs/CINEMA.md`_

### Cinema

Cinema is a marketplace area at `/area/cinema`. One merchant storefront can offer screenings and concessions, with separate **Movies & screenings** and **Snacks & drinks** sections. Concessions are Food products; the existing Food/non-Food cart separation stays in force. Tickets and concessions never share a Cinema checkout, payment, order or QR entitlement.

#### Merchant setup

Choose Cinema in Store Setup → Areas. Choose Food as well to offer concessions. Saving these areas creates missing Screenings, Snacks and Drinks categories without automatically adding Food to the store.

Create one Cinema product for each general-admission screening. Supply movie title, auditorium, venue address, IANA timezone, start/end instants, sales cutoff, admission window and capacity. Venue-local input is converted independently of the browser timezone; ambiguous/skipped daylight-saving times are rejected. Screening details and capacity are fixed after publication; price, photos and accepted currencies can be edited. Publish a new screening for another session.

Cinema products use `admissionKind: CINEMA`, not Events sale stages. Existing Events continue using `eventStage`. One screening is allowed per Cinema ticket checkout. The attendee form collects name, email and phone without street-delivery fields; existing country/payment eligibility checks still apply.

#### Capacity, payment and fulfilment

The API owns a `CinemaScreening` ledger and durable `CinemaReservation` drafts. A row lock reserves capacity before the provider call. Capacity, held places and sold tickets have a database check constraint preventing overselling. The original draft and idempotency key survive lost provider responses.

The shared verified order-creation path consumes the reservation, creates the order and issues individual ticket QRs in one transaction. Admission stock is not also decremented through normal product inventory. Ticket snapshots retain film, venue, auditorium, timezone and admission instants. Ticket-only orders have no collection QR; separate Food orders retain their collection QR.

The reservation worker reconciles once at startup (to recover holds left from before a restart) and then only while holds exist: it sleeps until the earliest hold can next change (once its provider intent expires, 1 to 30 minutes; a hold with no intent yet is retried in 5), and a new hold wakes it. With nothing held it makes no database reads, because every read keeps Neon's compute awake. A missing Cinema table (migration not applied) stops it quietly rather than retrying on a timer. Closing a browser does not release a hold. Provider errors and unknown payment state keep it held. For Solana, IVANA's tenant-authenticated inventory-release endpoint waits for intent expiry, a post-expiry blockhash and registered attempts to expire at finalized height, and two reference-history checks without successful payments. It persists `inventory_released` as a terminal intent status. Cinema builds and verification require the inventory reference. EVM reservations release only on the existing engine's final expired verdict; underpaid intents retain their holds for payment resolution.

The door must select the correct screening. The API enforces selection, the snapshot admission window, staff/tenant access, one-time admission and refunded-order guards. Admission and cancellation lock the same screening row. Same-scan retry behaviour remains; manual post-event admission is disabled for Cinema.

#### Cancellation and refunds

The merchant's screening edit screen contains a cancellation panel. Before the film starts and before any patrons have been admitted, cancellation stops new sales and admission, preserves paid orders and queues one cancellation notice per paid order through the durable email outbox. Existing held payments remain recoverable; a payment settling after cancellation is recorded and added to the refund list.

The merchant sends refunds from their own wallet, then records the transaction reference in the cancellation panel. This is an owner-confirmed refund record, not an automated or independently verified transfer. Check the original receipt's paid currency and charges when refunding; the list's USDC figure is the order's net amount. Pending cancellation refunds and unresolved reservations block account deletion. Started/admitted screenings require support rather than ordinary cancellation.

Multiple admission tiers sharing one capacity pool and multi-venue chain management are not in this general-admission release.

#### Rollout

1. Deploy IVANA's inventory-release endpoint and Cinema transaction-reference support first. Existing checkout types are unchanged.
2. Apply API migration `20261014120000_cinema_screenings` and regenerate Prisma. The migration also upserts the Cinema area. Do not enable Cinema sales on an API instance with the old schema/client.
3. Deploy the API and client. `CINEMA_SALES_ENABLED` defaults to disabled; set it to `true` only after private-store end-to-end payment/recovery/admission checks and real concurrent Postgres reservation testing.
4. To stop new Cinema sales, disable the flag. Keep recovery, existing paid orders, admission and cancellation/refund records operational. Do not roll back by deleting the new data.

Verification includes client/API/IVANA regression suites, hermetic browser tests for discovery, storefront separation, cart persistence and attendee fields, plus migration/constraint checks in an embedded PostgreSQL engine. No live migration, real payment or deployment is performed by those tests. Real multi-connection PostgreSQL and live payment-provider finality must be checked before enabling sales.

For the real concurrency check, set `CINEMA_TEST_DATABASE_URL` to a local database whose name includes `cinema` and `test`, then run `node --import tsx scripts/test-cinema-capacity.ts` in wrhseapi. It creates and removes only its own isolated test schema and exercises simultaneous reservations for the final place using the actual Prisma transaction path. It refuses hosted/production database URLs.

#### Reserved seating (client and API live)

A screening can sell numbered seats instead of anonymous admissions. wrhseapi implements the contract below (migration `20261014160000_cinema_seating`); a screening without a seat map stays general admission. Every seeded demo screening is seated. The buyer's seat map shows for any screening that has one; `VITE_CINEMA_SEATING` only controls whether merchants can create a seated screening.

- **Merchant setup.** With `VITE_CINEMA_SEATING=true`, the new-screening form offers **Reserved seating**: rows (A-Z, up to 26) and seats per row (up to 40). Capacity is rows x seats and is not typed. The grid is fixed after publication, like capacity.
- **Screening shape.** `cinemaScreening.seating = { rows, seatsPerRow }` on create and read. `cinemaScreening.takenSeats` lists seats sold or held. Seat ids are `A1`..`Z40` (row letter, 1-based number).
- **Buyer.** The product page shows the seat map (up to 10 seats per checkout). Add to cart stores `seatIds` and sets `quantity` to their count; picking again replaces the seats. Checkout sends `lineItems[].seatIds` on both the Solana and EVM intents.
- **The API** holds the chosen seats under the same row lock and reservation as capacity, reject a taken or non-existent seat with 409 and a message, issue one ticket per seat, and return the seat on each ticket as `seat` (printed on the PDF ticket). The API stays the authority: a map that was fresh when it loaded can be stale at checkout.
- **Not included yet.** Aisles, unavailable seats and accessible seating, scanner display of the seat, and showing `seat` on emails.

#### Checkout recovery

A Solana cinema checkout saves its original creation request and idempotency key in browser storage before calling the API. A timeout or lost response retries that same draft, including after reload; closing the dialog does not abandon held seats. A changed cart recovers only the original request and waits for confirmed inventory release before taking another hold. Storage that cannot preserve the draft blocks creation before any reservation is requested. Completed payments clear the saved draft.

Definite seat/validation rejections before reservation let the buyer choose again with a new key. The API adds `details.inventoryReleased: true` to `CINEMA_ATTEMPT_CONFLICT` only for a reservation already released by its authoritative reconciliation path; uncertain or still-held drafts do not carry that verdict. Clients must not infer safe release from elapsed time, an outage or a missing response.

EVM retries include the selected seats in immutable attempt terms. Older drafts remain recoverable only for their original snapshot seats. `underpaid` is held for refund and must never offer more wallet transfers; an operator-confirmed `refunded` intent is closed and its browser attempt can be cleared. Check provider status again immediately before the wallet sends, and never offer transfers after the quote expires. Cinema metadata and seat selections are preserved in EVM quote items and receipts.

### Admin (wrhseadmin): code spec

_Source: `merchantwrhse/wrhseadmin/docs/CODE-SPEC.md`_

### BigB (wrhseadmin) code specification

BigB is WRHSE's operator panel: store review, payment resolution, accounts,
rewards, moderation and live support. The stack-wide documents live in the
API repository (`SteveTambo/wrhseaiback`):

- [Architecture](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/ARCHITECTURE.md)
- [Operations](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/OPERATIONS.md): deploy, rollback, recovery

#### Stack

React 18 single-page app built with Vite, part TypeScript. Deployed as the
Cloudflare Worker `bigbwrhse` at https://bigb.wrhse.top, static assets only
(`wrangler.jsonc`, single-page-application fallback). It has no server code
and no runtime secrets.

#### Access

Every call goes to `wrhseapi` under `/api/admin`. Only accounts with `isAdmin`
can complete the admin login (`/api/auth/admin/login` and
`/admin/verify-login`). The API re-reads the role on every request, so
revoking it takes effect at once. A staff account with the `AGENT` role can
use live support only, and one with the `EDITOR` role Advertising only; every
other screen needs `isAdmin`. `SECTIONS` in `src/App.jsx` lists which roles
open each section (nav, routes and the landing page all come from it). Roles
are granted with `scripts/grant-role.ts <email> agent|editor|none` in the API. Admin rights are
granted with database credentials (`scripts/grant-admin.ts` in the API), never
through the UI.

The API must list BigB's exact origin in `ADMIN_CLIENT_URL`, or CORS and CSRF
protection reject its requests.

#### Screens

| File                        | Screen                                                                                                                                                                                                                                   | Writes                                                                                                                                                                      |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/StoreReview.tsx`       | Approve or reject stores applying to go public                                                                                                                                                                                           | Store status, with an audit event                                                                                                                                           |
| `src/StoreHistory.jsx`      | A store's audit trail                                                                                                                                                                                                                    | —                                                                                                                                                                           |
| `src/PaymentResolution.tsx` | Unacknowledged settlements, hanging intents and late payments on Solana and EVM (Arc is the current WRHSE EVM path; legacy Base/Polygon records may remain); EVM payments held for a refund under Refunds owed                           | Retry a settlement, create an order from it, abandon an intent, mark a late payment reviewed; for EVM: acknowledge, create order, mark refunded (moves no funds), check now |
| `src/PaymentErrors.tsx`     | Tenants and stores whose payment API key IVANA rejected (`GET /api/admin/payment-key-errors`)                                                                                                                                            | —                                                                                                                                                                           |
| `src/MerchantKyb.jsx`       | Review IVANA merchant business-profile cases through the admin-only WRHSE API proxy                                                                                                                                                      | Verify, request information or reject a submitted case; review notes are visible to the merchant                                                                            |
| `src/Advertising.tsx`       | Homepage advertising: review paid photo submissions (full-size, desktop and mobile crop inspection, and the merchant's photo link), select one photo per submission for one of the carousel's five slots, a monthly schedule, take-downs | Review (one selected photo and its slot; a reason per photo only when none is selected) and placement removal; admin only                                                   |
| `src/Accounts.tsx`          | Find accounts, change an email on request                                                                                                                                                                                                | Account email                                                                                                                                                               |
| `src/Rewards.jsx`           | Award points, award audit, claim history                                                                                                                                                                                                 | Points, with an idempotency key per award                                                                                                                                   |
| `src/Reviews.jsx`           | Product review moderation                                                                                                                                                                                                                | Deletes with a reason                                                                                                                                                       |
| `src/Reports.jsx`           | User reports                                                                                                                                                                                                                             | Report status                                                                                                                                                               |
| `src/Support.jsx`           | Live support chat                                                                                                                                                                                                                        | Messages, with a client ID per message                                                                                                                                      |
| `src/ContactMessages.jsx`   | Contact form inbox                                                                                                                                                                                                                       | Deletes                                                                                                                                                                     |
| `src/MailingList.jsx`       | Mailing list search and CSV export                                                                                                                                                                                                       | —                                                                                                                                                                           |

`src/api.ts` holds every API call on one axios client.

#### Rules

- Every write that changes money, points or a store must be safe to repeat:
  send an idempotency key or a client ID, as Rewards and Support do.
- Buttons that write are disabled while their request is in flight.
- A list that can be searched while loading ignores responses from
  superseded requests.

#### Configuration

`VITE_API_URL` in `.env.production` (the API's `/api` URL), built into the
bundle. The dev server proxies `/api` to `http://localhost:1337`. Merchant KYB
uses the `IVANA_MERCHANT_KYB_ADMIN_TOKEN` secret on the WRHSE API server; it
must match a token value in IVANA's `KYB_REVIEWER_TOKENS` configuration with
`read` permission (and `review` for decisions), and is never part of the
frontend bundle.

#### Quality gates

GitHub CI runs typecheck, the tests with coverage and the build on every
push and pull request. The coverage floor in `vitest.config.js` fails the run
below 95% of lines and statements, 79% of branches and 85% of functions; it
sits just under the measured level, so raise it when coverage rises. The
deploy (`npm run deploy`: build, then `wrangler deploy`) does not wait for CI,
so run `npm run typecheck` and `npm test` before pushing to `main`.

Tests mock `src/api.ts` per screen. Polling screens (Support) run on fake
timers; a countdown or poll that re-arms its timer after each render needs
the clock advanced one step at a time, letting React commit in between.

#### Explorer links

`src/explorer.ts` builds every transaction and wallet link: Solscan for Solana, with `?cluster=devnet` unless `VITE_SOLANA_CLUSTER=mainnet` (WRHSE runs on devnet until a company exists), and Basescan or Polygonscan (their testnet sites for Base Sepolia and Polygon Amoy) for legacy EVM rows, by the row's `chain`. Arc explorer links are not configured in this admin UI yet. A payment that shares a transaction is stored as `<hash>#<intent>`; links use the hash. Never hard-code an explorer URL in a page.

### IVANA: payment contract v2

_Source: `Projects/ivanaservertenant/scripts/PAYMENT_CONTRACT_V2.md`_

### Payment contract v2 rollout

This contract spans the payment server, its buyer clients, and the WRHSE API. Do not deploy the late-settlement support until the targeted payment database migration below is applied.

#### Order of operations

1. Apply `scripts/2026-09-24-payment-contract-v2.sql` and `scripts/2026-10-03-payment-intent-blockhash-leases.sql` to the **current** ivanaservertenant PostgreSQL database using its database owner. These targeted, additive migrations do not depend on Strapi. Do not substitute `prisma db push` without first comparing the live database with Prisma's schema.
2. Deploy the payment server. The new `/webthree/register-payment-attempt` route records each buyer-signed signature, refreshed blockhash, and last-valid block height before broadcast. A v2 payment landing after checkout expiry is accepted only when the confirmed transaction uses that registered blockhash and its block height is within the recorded validity. Older clients retain the existing 30-second grace.
3. Deploy the WRHSE API to surface `late_review` intents in Payment Resolution, then deploy the updated WRHSE client and checkout SDK. They register the signed attempt before sending; if registration fails, the client does not broadcast.
4. Apply Prisma migrations in the Cradle database before deploying its updated consumer/API. Consumers acknowledge a settlement only after local fulfillment succeeds. A crash between fulfillment and cursor persistence is safe because order, token-purchase, and deposit records use unique intent IDs and conditional completion updates.
5. Run `npm run payment:gate` from this repository before each coordinated backend release. It validates the payment server, WRHSE, and Cradle schemas and runs their backend suites. `WRHSE_API_DIR` and `CRADLE_API_DIR` override the default local checkout paths.
6. Check `GET /api/webthree/settlement-health` with each tenant API key. `unacknowledgedSettlements` and `unresolvedBuiltIntents` should return to zero. `late_review` cases remain visible for an operator to inspect and resolve; monitor `[payment-alert]` records through the hosting platform.

#### Contract details

- A new intent stores the exact request fingerprint and financial terms: destination wallets, token mints, exchange rates, and supplier payout rate. A repeated idempotency key with different request parameters returns 400.
- A v2 intent can issue one payment transaction. Buyers may refresh the blockhash on the buyer-paid transaction without changing its signed memo or payment instructions.
- Checkout expiry stops new builds and attempt registration. A signature registered while the checkout is open may still settle after expiry only if the transaction carries that exact blockhash and landed no later than its recorded `lastValidBlockHeight`. A successful transfer outside that registered window is not automatically credited; the intent becomes `late_review`, is exposed in WRHSE Payment Resolution, and is logged for manual fulfillment/refund review. This prevents delayed HTTP callbacks from losing a timely chain payment without treating a newly constructed transaction as an old checkout.
- Completion and the tenant's durable settlement event commit in one database transaction. Ivana can push each event to WRHSE with timestamped HMAC-SHA256; failed deliveries retry from the outbox. The cursor feed and acknowledgements remain the recovery path. Only WRHSE's events (merchant references starting `wrhse:`, `store-publication:`, or `wrhse-agent-pro:`) are pushed; everything else, including Cradle's, uses the feed. Configure `WRHSE_SETTLEMENT_WEBHOOK_URL` and the same 32-byte-or-longer `SETTLEMENT_WEBHOOK_SECRET` on both services.
- WRHSE's consumer reuses the existing trusted checkout snapshot and order fulfillment path. Publication payments are flagged when unclaimed; they do not publish a store automatically because merchant submission and review are still required.
- Cradle's consumer credits Buy Tokens and completes matching deposits. Existing intent-status reconciliation remains a fallback. Historic deposit rows without a merchant reference are not trusted through the event path.
- `/api/v2/webthree` aliases the existing routes and returns `X-Ivana-Contract-Version: 2`; the original `/api/webthree` paths remain for deployed clients.

#### Release scenarios

The gate runs the existing WRHSE purchase, publication, and consignment suites; Cradle's token purchase suite; and the payment server's memo, rate snapshot, idempotency, and recovery suites. The tests use mocks and never send real funds. For a controlled release, verify a small payment against each tenant-scoped event feed and application record before raising transaction volume.

### IVANA: merchant verification

_Source: `Projects/ivanaservertenant/MERCHANT-KYB.md`_

### Merchant verification workflow

#### Current implementation boundary

This is a provider-neutral business-profile intake and manual-review workflow.
It is not automated KYC/KYB, identity verification, sanctions screening, or
confirmation that IVANA may legally onboard a merchant. It does not collect
identity documents, beneficial-owner details, dates of birth, or sensitive
identity numbers. Do not mark a case `VERIFIED` unless an approved operating
policy and an authorized review process support that decision.

The dashboard collects business type, legal name, registration/residence
country, operating country, business activity, and optional registration
number and website. The country choices are the 21 current WRHSE-served codes:
AE, KE, US, ZA, NG, GB, CA, AU, SG, DE, NL, IE, PT, ES, FR, CH, GH, UG, TZ,
RW, BR. This is product scope only, not a country approval or licensing list.
Counsel must determine where IVANA can accept merchants and what evidence is
required before launch or enforcement.

#### Merchant flow

1. Email confirmation creates the tenant, dashboard session, and a
   `NOT_STARTED` verification case. No tenant payment API key is created.
2. The dashboard opens `/merchant-verification`; the merchant can save and
   submit the profile.
3. Submission moves the case to `UNDER_REVIEW`. An operator can approve it,
   reject it, or request more information. Decisions are accepted only for
   submitted cases. A review note and requested field names are shown to the
   merchant.
4. After `VERIFIED`, a new tenant can issue the initial tenant payment API
   key from the API Keys page. Existing legacy tenants may issue an initial
   key without KYB approval. Issuance requires the account password, stores
   only the key hash, and shows the key once. Existing key rotation remains
   available for tenants whose key was already issued.

The dashboard credential remains usable for the verification flow and
non-payment dashboard pages. Review status is not mixed with tenant account
suspension, wallet readiness, or payment settlement.

#### Existing merchants and payment enforcement

The additive migration creates a case with `legacy=true` and
`LEGACY_UNVERIFIED` for each tenant present when it runs. It does not modify
tenant IDs, existing API-key hashes, dashboard credentials, wallet
configuration, or payment history. New signups create non-legacy cases.
Only explicitly migrated legacy cases are exempt; a missing case is treated
as `NOT_STARTED` and requires verification until it is classified.

`KYB_ENFORCEMENT_MODE` controls new payment-intent creation and defaults to
`new_signups`:

- `new_signups`: block new intent creation for non-legacy cases unless status
  is `VERIFIED`; legacy merchants remain exempt.
- `all`: block new intent creation for non-legacy cases unless status is
  `VERIFIED`; legacy merchants remain exempt in every mode.
- `disabled`: disable the payment-intent status check. Initial API-key
  issuance requires `VERIFIED` for non-legacy tenants; legacy tenants may
  issue an initial key without KYB approval.

The check is applied to both IVANA's Solana and EVM payment-intent creation
paths. Idempotent retrieval of an already-created intent and the existing
payment/settlement lifecycle remain available; changing a case does not
retroactively void in-flight or settled payments. Set the environment value
only after legal/compliance sign-off and restart the service to apply it.

#### Operator review API

The operator endpoints use `KYB_REVIEWER_TOKENS`, a JSON array of unique
reviewer IDs, high-entropy bearer tokens, and permissions. Give each operator
their own token and do not share it. `read` grants case-list and case-detail
access; `review` grants decision access. Keep the token values in the service's
secret manager, not source control. If not configured, these operator routes
fail closed while the service remains available. For example, the shape is:

```json
[
  {
    "id": "reviewer-1",
    "token": "<unique-random-secret-at-least-32-bytes>",
    "permissions": ["read", "review"]
  }
]
```

The service records the reviewer ID on each new review event; historical
`admin_token` events remain unattributed. This improves attribution and
supports separate read/review permissions, but these remain bearer credentials
and do not provide MFA. `ADMIN_API_TOKEN` continues to protect unrelated
operator endpoints.

- `GET /api/merchant-kyb?page=1&pageSize=50&status=UNDER_REVIEW` lists cases.
  `pageSize` is capped at 100. Without a status filter, legacy cases are
  included.
- `GET /api/merchant-kyb/:tenantId` returns one case and its status events.
- `PATCH /api/merchant-kyb/:tenantId` accepts a decision:

```json
{
  "status": "NEEDS_INFORMATION",
  "reasonCode": "BUSINESS_PROFILE_INCOMPLETE",
  "note": "Please clarify the business activity.",
  "requestedFields": ["businessActivity"]
}
```

Allowed decisions are `VERIFIED`, `NEEDS_INFORMATION`, and `REJECTED`.
The case must be in `UNDER_REVIEW`; merchants must submit or resubmit the
profile before an operator can make another decision.
`reasonCode` is required for the latter two; `note` is required for all
decisions and is visible in the merchant dashboard, so do not put internal-only
or unnecessary sensitive information in it. Each successful submission and
review appends a tenant-scoped status event.

For example, use the individual reviewer's locally configured token without
placing it in source control or logs:

```powershell
$reviewerToken = $env:KYB_REVIEWER_TOKEN
curl.exe -H "Authorization: Bearer $reviewerToken" `
  "https://ivanaservertenant.onrender.com/api/merchant-kyb?status=UNDER_REVIEW"
```

#### Deployment

1. Review the migration and take the normal database backup.
2. Apply pending migrations, including
   `20261202100000_merchant_kyb_foundation` and
   `20261204130000_merchant_kyb_reviewer_identity`, with `prisma migrate deploy`
   as the database owner before deploying the server. Never use
   `prisma db push`; see `prisma/migrations/README.md`.
3. Deploy the server and dashboard. Confirm a newly registered tenant has no
   tenant API key until its case is approved.
4. Deploy the WRHSE API and client to display only the merchant verification
   status, legacy flag, and whether the status is currently required. No KYB
   profile data is returned to WRHSE.
5. Keep `KYB_ENFORCEMENT_MODE=new_signups` during the initial rollout. Legacy
   merchants remain exempt from payment and initial-key gates; `all` does not
   change that exemption.

---

## Team structure

### Work separation: team split

_Source: `merchantwrhse/wrhseclient/docs/WORK-SEPARATION.md`_

### Work separation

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

#### The rule that makes a split safe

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

#### Current WRHSE payment paths

Solana checkout remains a separate native path. WRHSE's current EVM design is
Arc and USDC only. The client and IVANA engine retain Base and Polygon code for
compatibility, but those chains are not part of the current WRHSE buyer-facing
design. Do not treat them as Arc fallbacks.

Arc checkout does not offer scan to pay. The buyer connects MetaMask, then
approves one EIP-5792 atomic batch: the exact USDC allowance and the
quote-bound router payment. Scan to pay remains Solana desktop only. The Arc
scan session API is still present for a payment that was already started.

**Compatible changes are free; breaking ones are coordinated.** Adding an
optional response field, a new route or a new tool is a module-local change.
Removing or renaming one, changing a type, or changing an error code is a
cross-team change and follows the release order in OPERATIONS.md: database
migration, then API, then storefront and BigB, then the Android build last.
Every change should stay compatible across one release so any piece can roll
back alone, and the oldest Android build still installed must keep working.

#### Proposed teams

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

#### wrhseclient (storefront and merchant console)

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

##### Storefront deployment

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

#### wrhseapi (commerce API)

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

#### wrhseadmin (BigB operator panel)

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

#### ivanaservertenant (payments server)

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

#### ivanaueyetenantdashboard (IVANA dashboard)

A separate static app on the IVANA tenant API. `main` includes French and
German interface copy under `src/i18n/messages`. Pages are independent:
`apikeys`, `walletsMints`, `orders` and `order`, `vatPayments`, `supplierPayouts`,
`logs`, `home`, `user` and the login and verification pages. Only the data
routes it calls are shared with the IVANA server. Wallets and mints holds
revenue-redirecting settings (the account password is required to change them),
so treat that page as Payments-owned.

#### Local buyer checkout MCPs

Two separately installed npm packages run beside Codex or Copilot. The
Solana package is `wrhse-buyer-mcp` in `C:\merchantwrhse\wrhsebuyermcp`; The
Arc package is `wrhse-arc-buyer-mcp` in
`C:\merchantwrhse\wrhsearcbuyermcp` (`SteveTambo/wrhsearcbuyermcp`). Both
packages are authored in TypeScript and publish compiled JavaScript. Current
prepared release targets are Solana `0.4.0` and Arc `0.4.0`. They use a WRHSE agent key with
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

#### SDKs (ivana-checkout-sdk, ivana-evm-checkout-sdk)

Separate packages, versioned on npm, with their own tests. They can be developed
and released independently as long as they follow semver and keep working
against the live IVANA contract. A breaking SDK change is a new major version,
never a change to a published one.

#### Cross-team changes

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

#### Enforcing the split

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

---

## Security

### WRHSE API: security hardening

_Source: `merchantwrhse/wrhseapi/SECURITY-HARDENING.md`_

### Backend security controls

This document summarizes current API security behavior. Checkout deployment
and migration procedures are in [HARDENING-ROLLOUT.md](HARDENING-ROLLOUT.md).

#### Runtime protections

`app.ts` now validates `JWT_SECRET_KEY`, `CHECKOUT_SIGNING_KEY`,
`DATABASE_URL`, `SERVICE_API_TOKEN`,
`RESEND_API_KEY`, `EMAIL_FROM`, and `CLIENT_URL` before listening. Missing
values fail startup with exit code 1. Known optional values are listed in the
startup log, including whether Sentry and database keep-warm are configured.

Uncaught exceptions and unhandled promise rejections are logged, reported to
Sentry when enabled, and followed by process exit so Render can restart the
service. Email notifications that are intentionally best-effort are awaited
or have explicit rejection handlers; the keep-alive task also catches its own
network and database failures.

Request JSON is capped at 1 MiB. Password hashes now use bcrypt cost 12.

Rate limits use process memory by default. Set `RATE_LIMIT_REDIS_URL` to a
Redis-compatible connection URL (including Render Key Value's private URL) to
share every limiter's counters across API instances. When configured, the API
connects to Redis before listening and refuses to start if the connection
fails; a runtime store failure fails the limited request closed. Use a
dedicated Redis-compatible instance and network access restricted to the API.
Without this setting, run one API instance because limits are process-local.

Helmet HSTS is explicitly set to `max-age=15552000; includeSubDomains` (180
days), only for HTTPS requests. That is the intended policy for the API's
HTTPS deployment; local HTTP does not receive HSTS.

##### CSRF decision

The API accepts credentialed requests only from exact configured CORS origins,
and mutating endpoints require JSON bodies. Browsers cannot submit an
`application/json` request cross-site using a simple HTML form, so a foreign
origin cannot trigger these mutations with the session cookie. This CORS plus
JSON-only policy is the accepted CSRF mitigation for the current clients; no
double-submit token is used.

##### Account audit coverage

`AccountSecurityEvent` is a separate, account-scoped audit trail. It records
successful email changes, password changes and resets, account deletion, and
successful login after the one-time code is consumed. It stores subject and
actor IDs, a bounded request ID, action, and timestamp; it never stores email
addresses, passwords, or tokens. The admin-only paginated
`GET /admin/security-events` endpoint can filter by subject and action. Login
events identify the account only after OTP verification succeeds.

##### List-query bounds and API contract types

Externally reachable list reads were reviewed for database query limits.
Catalog endpoints use a shared 200-row maximum; stores, team workspaces,
audits, messages, reviews, advertising submissions, admin queues, reward
history, ticket history, newsletter pages, and operational queues have
explicit page or batch limits. Newsletter CSV export reads sequential
1,000-row batches. Areas are seeded reference data; advertising placement
state is reduced to the latest row per fixed placement slot. Store analytics
is aggregated across a date range: each source query is capped at 10,001
rows, and the endpoint returns `413 ANALYTICS_RANGE_TOO_LARGE` when a dataset
exceeds 10,000 rather than silently returning partial totals.

OpenAPI includes typed success responses for public stores, team workspaces,
and store analytics. Generated TypeScript definitions live in
`docs/openapi.types.ts`; `npm run openapi:types:client` refreshes the checked-in
consumer copy in `C:\merchantwrhse\wrhseclient\src\api\generated\wrhseApiTypes.ts`.
The merchant client imports the shared workspace response type in
`src/api/accountApi.ts`. Run `npm run openapi:types:client:check` after
regenerating the API contract to detect a stale consumer copy.

##### Dependency and cache hardening

Request schemas use Zod 4.6.7. MCP tool record schemas and OpenAPI
generation use Zod 4-compatible APIs. Oversized arrays are still rejected
before Zod parsing and JSON request bodies remain capped at 1 MiB.

Hono and `@hono/node-server` MCP transitive dependencies are pinned to patched
versions, and `npm run audit:ci` currently permits no expired production
advisory exceptions. Tenant verification retains only a bounded 1,000-entry
cache with a 30-second TTL; expired entries are pruned on lookup.

---

#### 1. `POST /orders` now requires proof of payment — CRITICAL

**The hole.** `POST /api/orders` is public and unauthenticated (it has to be —
the buyer's browser calls it straight after checkout with no login), and it
mints admission tickets. Nothing verified that anything had been paid for.
`txSignature` in the request body was not that check: it was a client-supplied
string that got destructured, written to the database, and never looked at
again.

Anyone could `POST /api/orders` with a list of real event `productIds` and get
back `data.tickets[].code` — genuine 128-bit codes, genuine `Ticket` rows, the
correct `tenantSlug`. They scan green at the door. Free entry to any event on
the platform.

Secondary blast radius: fabricated orders landing in merchants' dashboards and
revenue figures, and `customer.email` sending a WRHSE-branded confirmation to
any address (30 per 10 min per IP).

The existing code defended the _adjacent_ hole on purpose — `lib/tickets.ts`
reads `eventStage` from the database precisely so a client can't claim a
non-event product is a ticket. That stops promotion of a normal product; it
never stopped simply asking for the real ones without paying.

**The fix.** New `lib/verifyPaidIntent.ts`, called from `order.controller.ts`
before anything is written. It asks the payments service two questions:

1. Did this intent reach `completed`?
2. Was the amount it settled the amount _these items_ are worth?

Question 2 matters as much as question 1. Status alone would still allow:
create a real intent for a $1 item, pay it, then submit an order quoting that
intent id but listing $50 tickets. So the expected amount is recomputed from
prices in **WRHSE's own `Product` table** — never from `unitPriceUsdc`, which
the client supplied both in the request and at intent-creation time.

**Why reconciliation is a sum, not a line-item match.** `webthree.controller.ts`
strips `productId` before forwarding line items upstream, so the intent carries
no WRHSE product ids to match against. Comparing total value instead is
order-independent by construction — reordering or splitting lines cannot cause
a false rejection. Tolerance is one cent, because upstream sums JS floats while
prices are stored `DECIMAL(12,2)`.

##### Two behaviours worth knowing

**Retries short-circuit before verification.** The current payment service
keeps completed intents queryable after checkout expiry. An already-recorded
order (looked up by `externalOrderId`) still returns immediately without
re-verifying — it was verified when first created. The `P2002` handler covers
two calls racing past that point.

**It fails closed.** A payments-service outage now blocks order recording,
where previously every order was written unconditionally. That is the correct
trade, but it is a real behaviour change: a buyer who pays during an outage
gets no order and no tickets until they retry. Every rejection logs with full
context at `error` level, and the buyer-facing message explicitly says **do not
pay again** — a message reading "payment failed" would cause double payments.

`PAYMENTS_API_URL` is already set in production (checkout depends on it), so
there is nothing new to configure.

---

#### 2. Login timing oracle — `controllers/auth.controller.ts`

`login` returned before `bcrypt.compare` when no account matched, so "no such
account" answered in ~2ms while a wrong password took ~70ms. Response time was
a reliable account-enumeration oracle.

Worth fixing mainly because the codebase already holds itself to this standard:
`forgotPassword` is explicitly written to avoid exactly this, and says so in a
comment. The generic `"Invalid credentials."` message only closed half of it.

Now compares against a fixed real cost-10 hash (`TIMING_EQUALISER_HASH`) when
there is no user, so both paths do the same work. Same responses, same status
codes.

---

#### 3. `serviceToken` constant-time compare — `middleware/serviceToken.ts`

Was `provided !== expected` on the shared secret. Now compares SHA-256 digests
via `crypto.timingSafeEqual` — hashing first so that a length mismatch neither
throws (which raw `timingSafeEqual` does) nor leaks length.

Server-to-server only; no browser ever hits these routes.

---

#### 4. JWT algorithm pinned — `middleware/verifyToken.ts`

`jwt.verify` did not pin an algorithm. Now `{ algorithms: ["HS256"] }`, which is
what `jwt.sign` already issues. Verified valid tokens still pass and `alg: none`
is rejected. Defence-in-depth; costs nothing.

---

#### 5. Public catalog reads: `?sort=` and `?pageSize=` — new `lib/listQuery.ts`

Applies to the three public, unauthenticated reads: `GET /products`,
`/categories`, `/sub-categories`.

- **`?pageSize=` was uncapped.** `?pageSize=1000000` served the entire catalog
  in one response; `?pageSize=abc` was a 500. Now clamped (default 100, max
  200). The authenticated `/orders` and `/tickets` lists already had
  `PAGE_SIZE_MAX`; these three never did.
- **`?sort=` went unvalidated into Prisma's `orderBy`.** `?sort=nope:asc` made
  Prisma throw — a 500 any anonymous caller could trigger at will. Now
  allowlisted (`createdAt`, `title`, `price`, `updatedAt`); anything else falls
  back to the default rather than erroring. Not an injection risk (Prisma
  parameterises and rejects unknown fields), just free 500s.

Tests pin `sort: "title:asc"` and `pageSize: 100` as still working — those are
the only values `wrhseclient` ever sends, so the caps are invisible to it.

---

#### 6. CORS accepts exact origins only — `lib/corsOrigins.ts` (closed 2026-09-15)

**The hole.** `app.ts` accepted any origin matching
`/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/`, so **any page on localhost,
any port, http or https, could make credentialed calls to the live API with
the user's session cookie** — a local dev server, a browser extension's page,
any tool listening on the user's machine.

An earlier attempt to narrow it was rolled back. The regex was the only thing
admitting the Android app: `capacitor.config.ts` sets `androidScheme: 'https'`,
so the shipped WebView serves from exactly `https://localhost` (no port).

**The fix.** Every allowed origin is now exact: `CLIENT_URL`, `CLIENT_URL2`,
`ADMIN_CLIENT_URL`, `https://bigb.wrhse.top`, and `https://localhost` for the
Android app. Plain-http localhost on any port is accepted only when the server
runs with `CORS_ALLOW_LOCAL_DEV=true`, which production never sets.
`lib/corsOrigins.test.ts` pins all of it, the Android origin included.

---

#### 7. An account's email changes only on request, through an admin (closed 2026-09-15)

**The hole.** Login OTPs go to `user.email`, so whoever controls that address
controls the account. `PUT /account/me` originally changed it outright. A first
fix (re-check the password, then confirm with a code sent to the _new_ address)
still let anyone holding a session and the password move the account to an inbox
they own. The real owner's address was never asked.

**The fix.** Accounts can't change their own email at all. `PUT /account/me`
refuses a different address (an unchanged one, which older clients send back on
every save, still passes), and the self-service routes are gone. The owner asks
through the Contact page, which lands in the admin panel's Messages. An admin
finds the account under Accounts and changes it (`GET /admin/accounts`,
`PATCH /admin/accounts/:id/email`, `controllers/adminAccount.controller.ts`),
having confirmed the request with the current address first. The change bumps
`tokenVersion` (item 8), so every session on the account ends, an attacker's
included, and both the old and new addresses are emailed.

---

#### 8. A password change or reset ends every other session (closed 2026-09-15)

**The hole.** Sessions are 7-day JWTs, and nothing on the server could revoke
one. Someone who changed or reset their password because they suspected a
compromise left any session an attacker already held working until it expired.

**The fix.** A new `User.tokenVersion` column (migration
`20260915210000_add_user_token_version`), with every session JWT carrying the
version it was issued at (`lib/session.ts`). `verifyToken` reads the account's
current version and refuses a token that doesn't match. A password change bumps
it and re-issues the caller's own cookie, so that device stays signed in and
every other one is signed out. A reset bumps it with no exception.

Tokens from before this carry no version and count as 0, the column default,
so adding it signed nobody out. The check is one primary-key read on routes
that read the database anyway. That read also carries the admin flag, so
`requireAdmin` no longer queries on its own. `scripts/test-auth-flow.ts`
exercises both paths against a real database (55/55 on 2026-09-15).

---

#### Files

**New**

- `lib/verifyPaidIntent.ts` — the payment gate
- `lib/verifyPaidIntent.test.ts` — 13 tests, including both attack scenarios
- `lib/listQuery.ts` — shared `?sort=` / `?pageSize=` handling
- `lib/listQuery.test.ts` — 8 tests

**Modified**

- `controllers/order.controller.ts` — calls the gate; retry short-circuit; response helpers deduped
- `controllers/auth.controller.ts` — timing equaliser
- `controllers/product.controller.ts`, `category.controller.ts`, `subCategory.controller.ts` — use `lib/listQuery.ts`
- `middleware/serviceToken.ts` — constant-time compare
- `middleware/verifyToken.ts` — algorithm pin
- `app.ts` — comment only (CORS reverted)

`assertIntentPaidFor` takes optional `loadPrices` / `fetchImpl` overrides. Prisma
7 proxies its model accessors, so `prisma.product.findMany` cannot be stubbed in
place and the logic would otherwise be untestable without a live database and
payments service.

---

## Repository guides

### Storefront (wrhseclient)

_Source: `merchantwrhse/wrhseclient/README.md`_

### WRHSE — global Web3 retail marketplace with Solana and Arc payments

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

#### How a payment works

WRHSE is **non-custodial**: no platform key signs a buyer's payment, and
funds never pass through an account WRHSE controls.

##### Solana checkout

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

##### Arc EVM checkout

The current WRHSE EVM design uses Arc and USDC through MetaMask. Checkout does
not offer scan to pay on Arc. MetaMask confirms one EIP-5792 atomic batch
containing the exact USDC approval and the quote-bound Arc router call. Arc
never falls back to separate transfers. Base and Polygon code remains in the
client and IVANA engine for compatibility, but those networks are not part of
the current WRHSE checkout design.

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

Arc checkout does not offer scan to pay. Solana desktop scan-to-pay is unchanged.

This has been run end to end on Solana mainnet: a 706 HBX order settled in one
transaction ([`kM1ano…WHsRku`](https://solscan.io/tx/kM1anovpExt32wHUHzsS3x71Rkdsmz87yVjLnVxTXpH5AgZ8HsNqYc9kbpPd4aotZWnSFmiQ27amYnj4eWHsRku)) with three
transfers (600 to the merchant, 96 VAT, 10 platform fee), then the order was
recorded and the ticket issued.

#### Architecture

| Piece                       | Repo           | Role                                                                                          |
| --------------------------- | -------------- | --------------------------------------------------------------------------------------------- |
| **wrhseclient** (this repo) | `wrhseaifront` | Storefront, checkout, merchant dashboard, ticket scanner. Cloudflare Workers at www.wrhse.top |
| wrhseapi                    | `wrhseaiback`  | Express + Prisma API: catalog, stores, orders, tickets, auth. Render at api.wrhse.top         |
| ivanaservertenant           | —              | Multitenant Solana payments service: intents, AML check, transaction build and verification   |

The site and API have to share a registrable domain (`wrhse.top`): auth is
an httpOnly cookie, and on mobile Safari or the Android WebView a
third-party cookie is blocked.

#### Repository layout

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

#### Running locally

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

#### Scripts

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

#### Conventions

- **HTTP:** call the API through the wrappers in `src/api/`, never with axios
  directly. They all use the single client in `src/api/httpClient.ts`
  (`makeRequest` and `writeClient` are aliases of it). Its interceptor order is
  load-bearing: the error normalizer must run before session-expiry detection.
  `src/api/httpClient.test.ts` guards this.
- **Formatting:** Prettier runs on staged files through the pre-commit hook.
  CI checks changed files only.
- **Accessibility:** clickable non-button elements need `role`, `tabIndex` and a
  key handler (`lib/a11y.ts`), but prefer a real `<button>`.

#### Deployment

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

#### Current checkout and security status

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

### WRHSE API (wrhseapi)

_Source: `merchantwrhse/wrhseapi/README.md`_

### wrhseapi — the WRHSE marketplace API

Backend for [WRHSE](https://www.wrhse.top), a global Web3 retail business
platform with Solana checkout and Arc as its current EVM payment path. Express 5 + Prisma 7 on Postgres (Neon), deployed on Render at
`https://api.wrhse.top`.

#### Documentation

| Document                                       | What it covers                                                                              |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)   | The whole WRHSE stack: components, data ownership, payment and order flows, background jobs |
| [docs/OPERATIONS.md](docs/OPERATIONS.md)       | Deploys, rollback, database migrations and restore, incident runbooks, secret rotation      |
| [docs/API-SPEC.md](docs/API-SPEC.md)           | This API's code: routes, middleware, conventions, idempotency, data model, tests            |
| [docs/MERCHANT-MCP.md](docs/MERCHANT-MCP.md)   | The merchant AI-agent (MCP) endpoint: keys, permissions, tools, limits                      |
| [HARDENING-ROLLOUT.md](HARDENING-ROLLOUT.md)   | Checkout security behavior and coordinated rollout procedures                               |
| [SECURITY-HARDENING.md](SECURITY-HARDENING.md) | Security controls and account protections                                                   |

It sits between two other services:

| Service                         | Repo           | Role                                                                                        |
| ------------------------------- | -------------- | ------------------------------------------------------------------------------------------- |
| Storefront + merchant dashboard | `wrhseaifront` | React/SSR on Cloudflare Workers, www.wrhse.top                                              |
| **wrhseapi** (this repo)        | `wrhseaiback`  | Catalog, stores, orders, stock, tickets, accounts, admin                                    |
| ivanaservertenant               | —              | Multitenant payments service: Solana intents plus a separate EVM engine and settlement feed |

#### What it owns

- **Catalog:** areas (Fashion, Merchandise, Accessories, Beauty, Food, Events and Cinema), stores,
  categories, sub-categories and products, each scoped to one merchant tenant.
- **Product discounts:** products support a merchant-set integer percentage;
  checkout price and order snapshots are calculated from catalog data by the
  API.
- **Buyer wishlists:** account-scoped saved public products and stores, with
  duplicate-safe writes and target cleanup through database relations.
- **Orders and stock:** checkout pricing, order recording, and stock
  decrements in the same transaction.
- **Tickets:** event purchases mint 128-bit ticket codes. Merchants scan
  them at the door (admit, re-scan detection, undo), and scanning is the
  only way an order becomes delivered.
- **Accounts:** email OTP login, with an httpOnly cookie JWT (HS256) as the
  session.
- **Platform admin:** store approval, a store audit trail, and handling of
  user reports.
- **Buyer help:** live support chat, the merchant assistant, and the
  contact form.

#### Payments are non-custodial

WRHSE never holds keys, never signs a buyer's payment, and funds never pass
through an account it controls. This API does three things around a
payment, and none of them move money:

1. **Prices the checkout from its own catalog.** `POST
/webthree/create-payment-intent` takes only `productId` and `quantity`
   from the client (`lib/checkoutLineItems.ts`). Title, price and supplier
   wallet are read from the database, and the store must be approved and
   the stock available. The owning tenant is resolved from those products
   (`lib/resolveOrderTenant.ts`); an order mixing two tenants is rejected.
2. **Creates the intent under that merchant's own key.** Each merchant
   registers their ivanaservertenant API key once. It is stored here and
   used server-side (`lib/tenantPaymentKey.ts`), so it never reaches a
   browser.
3. **Refuses to record an unpaid order.** `POST /orders` is public, since
   the buyer's browser calls it right after paying, and it mints tickets.
   So `lib/verifyPaidIntent.ts` first asks the payments service whether the
   intent reached `completed` and settled the amount the ordered items are
   worth at catalog prices. If that check can't run, the order isn't
   recorded.

Between steps 2 and 3, the storefront gets an **unsigned** transaction from
the payments service. The buyer's wallet signs it and pays the network fee,
and the payments service verifies the confirmed transaction's balance
changes on-chain.

#### Running locally

Requires Node 22.12 or newer and a Postgres database.

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
npx prisma migrate deploy
```

```bash
npm run dev
```

The API listens on `:1337`, and `GET /health` returns `ok` without touching
the database.

> **Migrations:** use `prisma migrate deploy`, never `prisma migrate dev`,
> against any database that holds real data. `migrate dev` can decide to
> reset the database. Render does **not** run migrations on deploy, so
> apply a migration by hand _before_ pushing code that depends on it.
> Run `npm run db:migrate` to apply the reward-payout schema. Configure the
> stable `REWARD_EMAIL_HASH_SECRET` deployment secret before deploying the API.
> After the updated API is serving requests, run `npm run rewards:rehash-identities`
> once against that database. The API can lazily re-key active legacy rows;
> the command also upgrades deleted-account tombstones that cannot be found by
> email. Do not run it while older API instances are still serving requests.

If sign-up or email confirmation returns `SIGNUP_UNAVAILABLE` and the API logs
`P2021` for `RewardAccount`, the deployed API is connected to a database that
has not received the reward migrations. Run `npm run db:migrate` against the
database used by the deployed API before retrying. The migration CLI prefers
`DIRECT_DATABASE_URL` when it is set, while the running API uses
`DATABASE_URL`; verify both point to the same database. Do not bypass the
ledger: it prevents a deleted account from receiving a second sign-up reward.

#### Environment

See [`.env.example`](.env.example) for every variable, with notes. The
essentials are `DATABASE_URL`, `JWT_SECRET_KEY`, `CHECKOUT_SIGNING_KEY`, `REWARD_EMAIL_HASH_SECRET`,
`SERVICE_API_TOKEN`, `CLIENT_URL`, `PAYMENTS_API_URL`, `RESEND_API_KEY` and
`EMAIL_FROM`.

In production the storefront and this API must share a registrable domain
(`www.wrhse.top` / `api.wrhse.top`). The session is an httpOnly cookie, and
on another domain it becomes a third-party cookie, which iOS Safari and the
Android WebView block.

#### Tests

```bash
npm test
```

The current suite has 1,338 passing tests/subtests and requires no database
or network for the unit run. Run `npm run typecheck`, `npm run lint`,
`npm run openapi:check`, and `npm run audit:ci` before a release.

The API runs directly from TypeScript through `tsx`. `npm run typecheck`
checks application and operational-script types. Strict null and implicit
`any` checks are disabled for this first migration pass; tests and database
lifecycle scripts run through `tsx` but are excluded from that compiler pass.

These are unit tests on Node's built-in runner, covering `lib/**/*.test.ts`.
They need no database or network. The `npm test` script loads TypeScript with
`tsx`.

The `npm run test:*:db` scripts are end-to-end lifecycle checks, covering
tickets, orders, store approval, reports and the audit trail. They run
against whatever `DATABASE_URL` points at and create real rows, under a
throwaway tenant that is torn down in a `finally`. Point them at a scratch
database, and run them one at a time, because parallel runs against a
remote database can hit Prisma's interactive-transaction timeout.

#### Deployment and monitoring

- Render deploys `main`. Set the service's Auto-Deploy to **After CI checks
  pass**, so a commit whose `.github/workflows/ci.yml` run fails never
  ships. Migrations still aren't run on deploy; see above.
- Errors are reported to Sentry when `SENTRY_DSN` is set on the service
  (`lib/errorTracking.ts`). Every `console.error` becomes an event, which
  covers the controllers that catch their own failures. Cookies, bodies,
  query strings, credential headers and codes in URLs are stripped first.
- Dependabot opens a grouped patch/minor PR weekly; majors come one at a
  time.

#### Structure

Flat, no `src/`:

- `app.ts`: Express entrypoint, route mounting, and the helmet, CORS and
  rate-limit setup
- `prisma/schema.prisma`: 57 models; see
  [docs/API-SPEC.md](docs/API-SPEC.md#data-model) for them by area
- `lib/`: business logic, kept out of controllers so it can be unit-tested
  (checkout pricing, payment verification, stock, tickets, scan replay,
  store visibility, audit, zod schemas, mailer, rate limits)
- `middleware/`:
  - `verifyToken`: the cookie JWT, checked against the account's
    `tokenVersion` so a password change or reset ends other sessions
  - `accountTenantScope`: resolves the logged-in merchant's tenant
  - `requireAdmin`: re-reads `isAdmin` from the database on every request
  - `serviceToken`: a constant-time shared-secret check for
    service-to-service routes
  - `validate`: zod
  - `publicCache`: Cache-Control on public GETs
- `controllers/` + `routes/`: one pair per resource
- `scripts/`: TypeScript seeds, `grant-admin.ts`, and the DB lifecycle checks

#### Dependency and tenant-cache hardening

The API uses Zod 4.6.7 for request and integration schemas. MCP tool records
use Zod 4-compatible record schemas, and OpenAPI JSON is generated from the
same server schemas. Hono and `@hono/node-server` are pinned to patched MCP
transitive versions.

Tenant API-key verification caches tenant summaries for 30 seconds. The cache
prunes expired entries on every lookup and is bounded to 1,000 entries, while
failed or revoked keys are not written into the cache.

#### Multi-tenant catalog

`Product`, `Category` and `SubCategory` carry a `tenantSlug` and belong to
one tenant each.

- **Reads** (`GET /products`, `/categories`, `/sub-categories`) are public.
  Filter with `?tenantSlug=<slug>`. `?sort=` is allowlisted and `?pageSize=`
  is capped at 200 (`lib/listQuery.ts`).
- **Writes** need a logged-in merchant. `accountTenantScope` resolves their
  tenant from `TenantPaymentConfig`, and `lib/tenantOwnership.ts` forces
  that tenant onto creates and checks it on updates and deletes, answering
  404 rather than 403 for someone else's rows.

A merchant links their account to a tenant by registering their
ivanaservertenant key. The key is verified against that service once, at
registration:

```bash
curl -X PUT https://api.wrhse.top/api/webthree/tenant-payment-config/me \
  --cookie "token=<login cookie>" \
  -H "x-tenant-api-key: <ivanaservertenant key>"
```

The key is never echoed back in full except to the same account, through
`GET /webthree/tenant-payment-config/my-key`. Every other response carries a
masked preview. A tenant with no key registered gets a 503 at checkout
instead of borrowing another merchant's account.

#### Service-to-service resources

`Redemption`, `Winner`, `SupplierPayout` and `VatTransaction` are written
only by ivanaservertenant when it records the outcome of a completed
purchase, never by a client app. They are gated by
`middleware/serviceToken.ts` (`Authorization: Bearer <SERVICE_API_TOKEN>`).

#### Admin

There is deliberately no API route that grants admin. It is granted out of
band, with database credentials:

```bash
node --import tsx --env-file=.env scripts/grant-admin.ts you@example.com
```

#### Security

See [`SECURITY-HARDENING.md`](SECURITY-HARDENING.md) for the API's security
controls and account protections.

##### Assistant conversations

The buyer and merchant assistants remain free and deterministic: no LLM provider,
API key, or model billing is required. Active `AssistantKnowledgeEntry` records
remain the source of policy answers. The conversation layer can combine up to
three FAQ topics, handle greetings and corrections, and resolve explicit short
follow-ups from recent user messages. New questions do not inherit unrelated
old topics. Merchant date follow-ups (for example, "and yesterday?") reuse the
previous metric question and execute the existing tenant-scoped database query.
Product suggestions are limited to approved public stores.

This is not general-purpose generative AI. Broader factual coverage requires
adding or updating vetted knowledge entries and their variants. Policy answers
are preserved rather than rewritten or invented. Conversation history is bounded
by the existing request schema; it is not stored as a server-side conversation.

Run `node --import tsx --test lib/assistantConversation.test.ts lib/knowledgeMatch.test.ts
lib/productSearch.test.ts` (on one line) for the conversation regression tests.

### Admin (wrhseadmin)

_Source: `merchantwrhse/wrhseadmin/README.md`_

### WRHSE Admin

Dedicated admin UI (BigB) for store review, payment resolution, accounts,
rewards, moderation and live support. See the
[code specification](docs/CODE-SPEC.md), and the stack's
[operations runbook](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/OPERATIONS.md)
for deploys and rollback.

```powershell
npm install
npm run dev
```

The dev server proxies `/api` to `http://localhost:1337`. For deployment, set
`VITE_API_URL` to the API's `/api` URL and set `ADMIN_CLIENT_URL` in the API
environment to this frontend's exact HTTPS origin. Only users with `isAdmin`
can request or complete the admin login flow.

The Merchant KYB tab proxies review requests through `wrhseapi`; set
`IVANA_MERCHANT_KYB_ADMIN_TOKEN` on the API server to the token value of an
IVANA `KYB_REVIEWER_TOKENS` entry with `read` permission (and `review` for
decisions). Never add that token to this frontend or a `VITE_*` variable.

### IVANA payments server (ivanaservertenant)

_Source: `Projects/ivanaservertenant/README.md`_

### ivanaservertenant — IVANA payments service

IVANA is a multitenant, **non-custodial** payments service. Its tenant API
supports Solana payments, while a separate EVM engine handles configured EVM
chains. WRHSE's current EVM checkout path is Arc and USDC; other EVM engine
configurations remain available for compatibility but are not part of the
current WRHSE checkout design. Merchant platforms, such as
[WRHSE](https://www.wrhse.top) and cradle, register as tenants and use IVANA to
take supported token payments from buyers' own wallets. It runs on Express 5
and Prisma 7 with Postgres (Neon), and is
deployed on Render at `https://ivanaservertenant.onrender.com`.

#### How a payment works

##### Solana transaction flow

1. **Create an intent.** `POST /api/webthree/payment-intents` is called
   server-to-server with the tenant's API key (`x-tenant-api-key`). It
   computes the order total from the line items, including VAT, the
   platform fee and any consignment supplier payouts, and returns an
   `intentId` with an expiry. From here on the `intentId` is the only
   credential, so the buyer's browser can make the remaining calls
   directly.
2. **Screen the wallet.** `GET /api/webthree/check-aml-eligibility` checks
   the buyer's wallet against the AML blacklist.
3. **Build.** `POST /api/webthree/build-payment-transaction` builds one
   transfer leg per destination, using the tenant's configured wallets:
   the merchant, VAT to the government wallet, the platform fee, and
   suppliers. There are two fee modes:
   - `buyer`: the transaction comes back **unsigned**, with the buyer as
     fee payer. This is the mode WRHSE uses.
   - `sponsored`: disabled until per-tenant fee-payer spending budgets and
     atomic reservation are implemented. Setting
     `FEE_PAYER_WALLET_SECRET` alone does not enable it.
   - For WRHSE HBX buyer builds, IVANA separately enforces a 30,000-HBX limit
     per payer wallet per UTC day. Completed payments and pending reservations
     count across WRHSE merchant references; the build claim and reservation
     are serialized with a database advisory lock. Expired or failed attempts
     release only after any signed-attempt lease is cleared. This checkout
     limit is independent of rewards and sponsored fee budgets, requires no
     environment variable, and does not apply to the EVM pilot (USDC only).
4. **Verify.** The buyer's wallet signs and broadcasts the transaction.
   `POST /api/webthree/verify-payment` then re-reads the confirmed
   transaction and checks the real on-chain balance change for each leg,
   within tolerance. A unique constraint on the signature stops one
   payment from settling two intents. A payment settles only once its
   transaction is **finalized**: while it is merely confirmed the intent stays
   open and verify answers `TRANSACTION_NOT_FINALIZED` ("being finalized, do
   not pay again"), which callers retry (about 15 seconds). Reconcile treats
   that answer as "wait", not as a declined payment.
   After signing, the buyer registers the exact signature and blockhash
   validity with `POST /api/webthree/register-payment-attempt` before broadcast;
   this permits narrowly bounded late-payment recovery without trusting a
   client-provided expiry.
5. **Reconcile.** `lib/reconcilePaymentIntents.ts` catches payments that
   confirmed on-chain but never got a verify call, for example because the
   buyer closed the tab. It only runs while there are intents still
   outstanding; see _Operations_ below.

**In person (Solana Pay).** `GET /api/webthree/solana-pay/:intentId` and
`POST /api/webthree/solana-pay/:intentId?method=USDC` (body `{ account }`)
serve a Solana Pay transaction request, so a buyer can pay an intent by
scanning a QR code with Phantom or any Solana Pay wallet
(`lib/webthree/solanaPay.ts`). The POST is the ordinary `buyer` build for the
scanning wallet, with one read-only reference key on the merchant transfer,
derived from the intent (sha256 of `ivana:solana-pay:v1:` and the intent ID).
The merchant's screen watches that key and calls `verify-payment`; if it
doesn't, the reconciler settles the payment. A scan the buyer cancels in their wallet can be scanned again at once: while no signed attempt is registered, the POST builds the same intent again with a fresh blockhash and rebinds the scanning wallet. Only Solana Pay does this; ordinary builds stay one-shot. Ordinary builds carry no
reference. The open Checkout SDK's `SolanaPayQR` and `waitForSolanaPayment`
use these routes. `SOLANA_PAY_ICON_URL` optionally overrides the icon the
wallet shows.

**Arc EVM checkout (WRHSE).** WRHSE pairs MetaMask Mobile with desktop checkout
through WalletConnect, binds the approved payer to an Arc quote, then submits
one EIP-5792 atomic batch containing the exact USDC approval and quote-bound
router call. Pairing is not payment approval. Arc requires atomic-batch support
and never falls back to separate transfers; IVANA reconciles the router's
`Payout` events to settle the payment.

**Cancelling and retrying.** A merchant backend gives up an unpaid intent with
`POST /api/webthree/payment-intents/:intentId/retire` (tenant key). It is
retired at once, even straight after a QR scan, unless a signed attempt is registered or a payment for its Solana Pay reference is already on chain (if the chain can't be checked, a scan less than 3 minutes old keeps it open). It is then stored as `expired`, and a payment that still lands goes to late-payment review.
This applies to every journey: checkout, store, advertising and agent Pro
subscription fees, and Solana Pay. `GET /payment-intents/:intentId` keeps
answering a retired intent with `status: "expired"` (200) so a screen still
polling it sees the cancellation; an unknown intent, or an unpaid one whose
checkout window lapsed, is 404. Creating an intent again with the same
`idempotencyKey` after a cancel or lapse issues a **fresh** intent: the key is
detached from the dead one (which stays, so a late payment still resolves to
it). A live or paid intent keeps returning itself for its key.

#### Who can call what

| Mount                                                                                                                                                                                 | Authentication                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/webthree`                                                                                                                                                                       | Public; the `intentId` is the credential. `POST /payment-intents` needs the tenant API key (`middleware/tenantResolver.ts`). CORS is open, because buyers call it from any merchant storefront. |
| `/api/auth/tenant`                                                                                                                                                                    | Public: merchant sign-up, email confirmation, sign-in links, password reset (the three emails share one HTML frame, `lib/tenantAuth/emailLayout.ts`)                                            |
| `/api/merchant-kyb`                                                                                                                                                                   | Merchant dashboard profile/status; operator review via per-reviewer `KYB_REVIEWER_TOKENS`                                                                                                       |
| `/api/tenant-config`, `/api/account`, `/api/payment-transactions`, `/api/vat-transactions`, `/api/supplier-payouts`, `/api/aml-flags`, `/api/request-logs`, `/api/merchant-assistant` | The IVANA dashboard (`middleware/dashboardResolver.ts`)                                                                                                                                         |
| `/api/tenants`                                                                                                                                                                        | Per route: tenant key, dashboard, or operator token                                                                                                                                             |
| `/api/dashboards`                                                                                                                                                                     | Operator only (`ADMIN_API_TOKEN`, `middleware/adminToken.ts`)                                                                                                                                   |

Tenant secrets are encrypted at rest with AES-256-GCM, and API keys are
stored only as HMACs (`lib/secretCrypto.ts`). Both keys can be rotated
without downtime using their `*_PREVIOUS` twins.

#### Merchant verification

New signups complete a provider-neutral business profile for manual review
before a tenant payment API key can be issued. Existing tenants are backfilled
as legacy cases and remain unblocked under the default staged payment policy.
The workflow does not verify identity, perform sanctions checks, or establish
legal eligibility. See [`MERCHANT-KYB.md`](MERCHANT-KYB.md) for the operator
API, enforcement modes, rollout boundary, and migration instructions.

#### Running locally

Requires Node 20–24.

```bash
npm install
```

The server builds to `dist/` during deployment, not at runtime. Configure
Render's Build Command as `npm ci && npm run build` and its Start Command as
`npm start`. The build gives TypeScript a 384 MB heap; `npm start` only launches
the compiled app, so the web service can bind its port without compiling under
the runtime memory limit. Run `npm run build` separately before `npm start`
when starting locally. TypeScript emits the app to `dist/` while preserving
the existing ESM `.js` import specifiers. The independent EVM package builds to
`evm/dist/`, so its standalone output does not overlap the embedded runtime
emitted to `dist/evm/`. `npm run dev` watches the TypeScript entrypoint.

```bash
cp .env.example .env
```

```bash
npm run dev
```

`app.ts` validates every required variable before loading the app
(`lib/validateEnv.ts`). If anything is missing it refuses to start and
lists every problem at once. The WRHSE local setup runs this service on
port 1338 (`PORT=1338`).

#### Database: read before changing the schema

`prisma/schema.prisma` maps the application's 30 tables. The rest are
left over from the Strapi service this one replaced. `prisma db push`
would drop everything the schema doesn't map. That's blocked at the
database level: the CLI connects as a role that owns nothing. The
header of `schema.prisma` explains this.

Schema changes are made as targeted SQL, run as the owner. Since
2026-10-03 they are recorded as Prisma migrations, starting from a
baseline (`prisma/migrations/0_init`), and CI fails if `schema.prisma` and
the migrations disagree; see
[`prisma/migrations/README.md`](prisma/migrations/README.md). Earlier
changes, and what each one did, are in `scripts/`
([`scripts/README.md`](scripts/README.md)).

#### Tests

```bash
npm test               # unit suite
npm run lint           # ESLint, correctness rules only
npm run test:coverage  # fails under the floors in vitest.config.js
```

Over 400 Vitest unit tests with no database and no network. The one exception
is PGlite (in-process WASM Postgres), which the constraint tests use. See
[`TESTING.md`](TESTING.md) for what's covered.

#### Operations

The production database is on Neon's free plan, whose compute suspends
after 5 idle minutes. Anything that queries it more often than that keeps
it awake permanently and uses up the monthly allowance. That rule shapes
the following:

- `GET /health` never touches the database, and a test enforces this. The
  keep-alive ping (`lib/keepAlivePing.ts`) hits `/health` to keep Render
  awake, not Neon.
- The reconciler queries only while an intent is outstanding
  (`lib/intentActivity.ts`), then stops. "Outstanding" must mean work this
  timer will actually do: an unacknowledged settlement event counts only if
  the WRHSE webhook still owes its delivery
  (`countPendingSettlementWebhooks`). Counting every tenant's unread events
  once kept the timer running every 2 minutes for 10 days, because one
  tenant (`osx`) never reads its feed.
- The payment-health check (`lib/paymentAlerts.ts`) runs every 2 minutes
  during a checkout and hourly when idle; it only logs.
- Clients that poll the settlement feed wake the database too. The WRHSE
  API polls every 15 minutes when idle, and a second consumer polls
  `ivana-dev`'s feed on its own 15-minute schedule; out of step, the two
  wake Neon about every 7 minutes. Look at `api_request_logs` (requests per
  10-minute window, by tenant) before blaming the server.
- Request logs (`middleware/requestLog.ts`) are pruned daily, not hourly.

Before adding a timer, a poll or a health probe, check it against that
5-minute window.

- `GET /ready` does query the database, for deploy checks and by hand.
  Never point a scheduled ping or Render's health check at it. It allows
  30 calls a minute per address.

Alerts. Stuck intents, settlements WRHSE hasn't acknowledged, and process
crashes are logged and, once `ALERT_EMAIL` or `ALERT_WEBHOOK_URL` is set,
sent to a person in batches (`lib/alertSink.ts`). With neither set, boot
logs a warning.

Deploys. Render sends SIGTERM; the service stops its background jobs,
finishes in-flight requests and any running reconciliation (up to 20
seconds), sends queued alerts and closes the database pool before exiting
(`lib/shutdown.ts`). Every response carries an `X-Request-Id` (a caller's
own id of 8-64 characters from `[A-Za-z0-9._-]` is kept), the same id the
500 response body and the request log row use, and new code logs JSON
lines through `lib/logger.ts`.

Proxy trust (verified 2026-10-03). A request reaches the service through
Cloudflare, then Render's own proxies, so `trust proxy 1` resolved every
visitor to one internal address and a private-ranges-only list resolved them
to a Cloudflare edge address that changes per request. `lib/trustProxy.ts`
trusts both, and `req.ip` is the visitor. Check it with the signed
`GET /api/wrhse/network` (the same scheme as the other `/api/wrhse` routes):
`ip` should be the caller's public address. If it shows a Cloudflare or
`10.x` address, a proxy range is missing; Cloudflare's lists are at
`https://www.cloudflare.com/ips-v4` and `/ips-v6`.

Deployment shape. IVANA runs as one lean instance: rate limits, alert dedupe
and intent activity live in memory, and the reconciler and webhook outbox run
inside the web process. The claim-based updates make a double run harmless, so
the design is already safe if a second process ever overlaps. The scale-out
path is documented: move rate limits to a shared store (Redis), and run the
background jobs in one worker or behind a Postgres advisory lock
(transaction-scoped, since `DATABASE_URL` is PgBouncer in transaction mode).

Hosting and recovery. IVANA is hosted on Render, which idles the instance when
it is quiet; the keep-alive covers 13:00-10:00 EAT, and the reconciler pauses
10:00-13:00 EAT. Payments never depend on the instance being awake: a
buyer-paid transfer that lands in that window is recovered by the first
reconciliation after wake-up, which looks back over the last 24 hours of
intents (`RECOVERY_WINDOW_MS`), and its settlement event reaches WRHSE within
three hours. Moving to an always-on instance, or the background jobs to a
Render background worker, brings that to near-real-time.

#### Layout

```
app.ts            validates env, then loads server.ts
server.ts         Express app: middleware order, CORS, route mounts, timers
routes/           one file per mount, wiring middleware to controllers
controllers/      request handling
lib/webthree/     the payment core: intents, AML, build, submit, verify, payouts
lib/              config loading, crypto, reconciliation, rate limits, health
middleware/       tenant / dashboard / operator auth, request logging
prisma/           schema (see the warning above)
scripts/          one-off database scripts, documented in scripts/README.md
test/             Vitest suite and fixtures
```

#### HBX reward claims

`POST /api/rewards/claim` is an internal server-to-server endpoint used by WRHSE to convert its off-chain reward points into HBX. It requires a five-minute timestamped HMAC over the method, path, and request-body hash; never expose `IVANA_REWARDS_SERVICE_KEY` to a browser.

Before enabling claims, apply the targeted migration (or run `node scripts/create-hbx-reward-redemptions.mjs` with `DB_OWNER_URL` set to the owner connection), then configure `IVANA_REWARDS_SERVICE_KEY`, `HBX_REWARDS_MINT_ADDRESS`, `HBX_REWARDS_WALLET_SECRET`, `HBX_REWARD_POINTS_PER_TOKEN`, `HBX_REWARD_MAX_PER_CLAIM`, `HBX_REWARD_WALLET_DAILY_CAP`, and `HBX_REWARD_DAILY_BUDGET`. Amounts are computed from points on IVANA; caller-supplied token amounts are ignored. The rewards wallet must hold HBX and enough SOL for transaction fees. Recipients must create their own HBX associated token account before claiming; IVANA does not sponsor ATA rent.

The checked-in `.env.example` illustrates 1 reward point per HBX, a 1,000-HBX
per-claim limit, a 1,000-HBX per-wallet daily limit, and a 100,000-HBX global
daily claim budget. It also illustrates `USDC_TO_HBX_RATE=200`. These are
example configuration values, not confirmation of a deployed environment.
Claim budgets limit reward payouts only; they do not cap HBX checkout spending.

A claim is paid at most once. Per-claim, wallet-daily, and global-daily limits are reserved under a database transaction lock. Its payout signature and last-valid block height are recorded before sending; retries settle it if the recorded payout landed, re-send only once the chain proves its blockhash expired, and otherwise answer 409 for review. The payout amount returned by IVANA is the authoritative value WRHSE records.

##### Tenant loyalty payouts and treasury changes

Tenant-funded loyalty accruals are separate from WRHSE's off-chain points
claims. After an eligible payment, IVANA queues the configured tenant reward
transfer and retries uncertain payouts without paying twice. The code caps
accrual at 1,000 tokens per payment and 1,000 tokens per tenant per UTC day.
Changing a tenant's treasury wallet or loyalty reward rate requires the linked
account's current password, including first-time treasury setup. Tenant
wallet secrets are never returned by the configuration API.

WRHSE's reserved merchant-reference prefixes identify its payment and
settlement events across all IVANA tenants connected to the open platform; no
static tenant-ID allowlist is required. Each tenant's regular API key still
scopes payment creation and settlement-feed access to that tenant. Operator
calls use the separate `WRHSE_OPERATOR_SIGNING_SECRET`, sign the request body,
and reject replays through a database-backed nonce; configure the same secret
as `IVANA_OPERATOR_SIGNING_SECRET` in WRHSE.

### IVANA: testing

_Source: `Projects/ivanaservertenant/TESTING.md`_

### Automated tests

Vitest unit tests live under `test/unit/`. The suite changes as the code
changes; `npm test` reports the current count. These tests run without a
database or network.

#### Running

```
npm install
npm test              # single run
npm run test:watch    # watch mode
npm run test:coverage # with a coverage report
```

No database, no Solana RPC, no network access of any kind is required or
used. `test/setup/env.js` sets throwaway env vars (a fresh AES key, a fresh
HMAC secret, an obviously-fake `DATABASE_URL`/`SOLANA_RPC_URL`) before
anything loads, and every test that would otherwise reach the network mocks
the module at its boundary (`lib/prisma.ts`'s default export, `getTenantConfig`,
`checkAmlStatus`, and `@solana/web3.js`'s `Connection`). There is no code
path in this suite that can reach the real Postgres database or a real
Solana cluster, even by accident.

#### What's covered

##### Money math and the payment lifecycle

- **`lib/secretCrypto.ts`** (100% coverage): AES-256-GCM round-trip,
  tamper detection (flipped ciphertext byte fails closed), legacy-plaintext
  passthrough, wrong-key decryption failure, and HMAC API-key hashing
  determinism/key-sensitivity.

- **`computeOrderTotalsFromLineItems` / `serializeSupplierPayouts` /
  `supplierPayoutsMapFromStored`** (`lib/webthree/paymentIntent.ts` and `supplierPayouts.ts`, re-exported by `lib/webthreeCore.ts`): the money math
  every payment path depends on.

- **`createPaymentIntent`**: the idempotency-key pre-check short-circuit,
  and the P2002 concurrent-race-loser path.

- **`verifyPayment`**: both replay-protection layers (fast-path `findFirst`
  and the P2002 unique-constraint race), the atomic completion claim, AML
  gating, every on-chain balance-tolerance check, and the happy path.

##### Transaction build and submit, tenant auth, reconciliation

- **`buildPaymentTransaction`** (`lib/webthree/transactionBuilder.ts`):
  - Input validation (missing fields, unknown/expired/used intent, invalid wallet, unsupported method)
  - Sponsored mode: no `feePayerWallet` configured → 500
  - AML block → 403, without touching blockhash RPC or DB claim
  - Balance pre-flight: no token account → 400; insufficient balance → 400
  - Buyer-paid mode: insufficient SOL → 400 with `code: INSUFFICIENT_SOL`
  - Concurrent race: `updateMany` returns count 0 → 400
  - Happy path (sponsored): 200, status advances to "pending", `expectedMessage` stored
  - Happy path (buyer-paid): 200, status stays "created", no `expectedMessage`

- **Cancel and retry journeys** (`createPaymentIntent.test.js`, `retireIntent.test.js`,
  `solanaPay.test.js`; checkout, store/advertising/agent Pro subscription fees, Solana Pay):
  - A retired intent still reads as `status: "expired"` (200); an unknown or lapsed one is 404
  - A retry under the same idempotency key after a cancel or lapse gets a fresh intent; a live
    or paid intent keeps its key; a racing signed attempt keeps the old intent
  - A cancelled Solana Pay scan can be scanned again (rebuild) until a signed attempt is
    registered; ordinary builds stay one-shot

- **`submitPaymentTransaction`** (`lib/webthree/paymentSubmission.ts`):
  - Input validation (missing fields, unknown order, wrong status, expired order)
  - AML re-screen between build and submit → 403
  - Transaction integrity: malformed base64, wrong fee payer, wrong blockhash,
    message tamper, invalid signatures — each independently → 400
  - Blockhash expired (preemptive `isBlockhashValid` check) → 400 `BLOCKHASH_EXPIRED`,
    status reverted to "created"
  - Broadcast failure: "blockhash not found" → 400 `BLOCKHASH_EXPIRED` + "created";
    other on-chain error → 500 + "failed"
  - Concurrent submit race: `updateMany` count 0 → 400
  - Duplicate signature guard: `paymentTransaction.create` throws → 200 `alreadyProcessed: true`
  - Happy path: broadcasts, confirms, writes VAT + completion, returns 200

- **`controllers/tenantAuth.ts`** (all four exported functions):
  - `register`: validation, confirmed-duplicate, unconfirmed-resend, concurrent P2002 race,
    email-send failure (orphan cleanup), happy path
  - `confirmEmail`: validation, invalid/expired token, provisioning failure (token not consumed),
    partial rollback (dashboard + tenant deleted when account.create fails), happy path
  - `resendConfirmation`: missing email, unknown address (silent 200), already-confirmed (silent 200),
    unconfirmed (sends), send-failure swallowed
  - `login`: missing fields, user not found, wrong password, blocked (post-password-check),
    unconfirmed (`EMAIL_NOT_CONFIRMED`), no linked account, suspended tenant, revoked dashboard,
    decrypt failure, happy path

- **`lib/reconcilePaymentIntents.ts`** (via `reconcilePaymentIntents()`):
  - No active tenants → no work done
  - `getTenantConfig` throws → tenant silently skipped
  - Per-tenant error doesn't stop other tenants
  - No stuck intents → no RPC calls
  - `getSignaturesForAddress` throws → logged, continues
  - Candidate filtering: blockTime outside window, already-recorded signature, `getTransaction`
    returns null, on-chain error, no matching mint delta, delta outside tolerance, no payer found
  - verifyPayment called with correct args; verifyPayment ≥ 400 → logged, continues
  - Happy path: matching candidate → verifyPayment called → reconciled
  - End-of-run: expired "pending" intents swept via `updateMany`
  - End-of-run: stuck "submitting" intents trigger `console.warn` for manual review

- **Migration safety** (`test/unit/migrationSafety.test.js` via `@electric-sql/pglite`):
  - `payment_transactions.signature` UNIQUE constraint: duplicate rejected, distinct sigs allowed,
    NULL signature rejected (NOT NULL)
  - `payment_order_intents.idempotency_key` UNIQUE constraint: duplicate rejected, multiple NULLs
    allowed (Postgres UNIQUE treats NULL as distinct), distinct keys coexist
  - `payment_transaction_tenant_link` FK constraint: non-existent tenant FK rejected,
    valid FK accepted, ON DELETE CASCADE verified

##### Everything else

The remaining files cover the dashboard and tenant resolvers, the tenant
config loader, rate-limit keys, boot-time env validation, the health check
(which must never touch the database, see its test), API-key rotation,
account deletion, the reconciler's activity gate, and the merchant
assistant's knowledge content.

#### Design notes for whoever extends this next

- `test/setup/mockPrisma.js` gives every test the same fake Prisma client
  shape (`vi.fn()` per method actually called in `lib/` and `controllers/`) --
  extend that file rather than hand-rolling mocks per test.
- `test/setup/fixtures.js` holds `makeTenantConfig` / `makeIntentRow` /
  `makeUserRow` / `makeAccountGraph` / `WALLETS` builders using real
  `Keypair.generate()` addresses, so `PublicKey` parsing in the code under
  test behaves exactly as it would in production -- never mock `PublicKey` itself.
- `buildPaymentTransaction` and `submitPaymentTransaction` live in **separate
  test files** because they need different `@solana/web3.js` mock shapes:
  build keeps `Transaction` real (fee payer actually signs); submit mocks
  `Transaction.from` so the test controls what the deserialization returns.
- `migrationSafety.test.js` uses `@electric-sql/pglite` (WASM Postgres,
  no Docker). The DDL there is deliberately minimal -- only the constraints
  documented in `prisma/schema.prisma`'s header as high-stakes. If you later
  want full `prisma migrate` fidelity, add Testcontainers to CI and run
  `prisma migrate deploy` against a real Postgres container.
- Only `@solana/web3.js`'s `Connection` class is mocked (and only in files
  that need it); every other export from that package and from
  `@solana/spl-token` stays real (except `getMint`/`getAccount` in the build
  test, which are the only two that make network calls).

### IVANA checkout SDK (@habix/ivana-checkout)

_Source: `Projects/ivana-checkout-sdk/README.md`_

### IVANA Checkout SDK

Non-custodial Solana checkout for any storefront, on the IVANA payments engine.

One transaction, signed by the buyer's own wallet, pays everyone at once:
the merchant, VAT to the tax authority's wallet, the platform fee and any
consignment suppliers. IVANA builds that transaction, screens the paying
wallet against a sanctions blocklist, and verifies the confirmed on-chain
balance change for every leg before it reports the payment as settled.
Neither IVANA nor this SDK ever holds funds or keys.

IVANA powers checkout on [WRHSE](https://www.wrhse.top). The engine itself
is a hosted service; this SDK is the open, Apache-2.0 client for it.

- Payments in USDC, USDT or HBX (SPL tokens on Solana). The network, mainnet
  or devnet, is whichever one the IVANA deployment runs on; nothing in the SDK
  is tied to either
- For USDC on Arc, use the Arc-only companion package
  [`@habix/ivana-evm-checkout`](https://github.com/SteveTambo/ivana-evm-checkout-sdk)
- Works with any wallet that supports `signTransaction` (Phantom, Solflare,
  Mobile Wallet Adapter)
- Zero runtime dependencies beyond `@solana/web3.js`
- ESM only, for Node 20.19 or newer and current browsers. `require()` of the
  package works on Node 20.19+ (which can load ES modules), but there is no
  CommonJS build.

#### How it works

```
merchant backend                  buyer's browser                     IVANA
----------------                  ---------------                     -----
createPaymentIntent ─────────────────────────────────────────────▶ price order,
(tenant API key)                                                      VAT + fee split
      │ intentId
      └──────────────────────▶ checkout.pay({ intentId, wallet })
                                  build ────────────────────────────▶ build tx, AML screen
                                  wallet signs + broadcasts ─────────▶ Solana
                                  verify ───────────────────────────▶ check every leg on chain
listSettlementEvents ◀─────────────────────────────────────────────── payment.completed
```

The tenant API key stays on your server. The browser only ever sees the
`intentId`, which can pay that one order and nothing else.

#### Install

```bash
npm install @habix/ivana-checkout @solana/web3.js
```

You need an IVANA tenant account and API key. Register at
[ivanabeta.habixgroup.top](https://ivanabeta.habixgroup.top) and configure
your merchant wallet there.

#### 1. Create a payment intent (server)

```js
import { createIvanaServer } from "@habix/ivana-checkout/server";

const ivana = createIvanaServer({ apiKey: process.env.IVANA_API_KEY });

const intent = await ivana.createPaymentIntent({
  customer: { name: "Ada", email: "ada@example.com" },
  // Prices from your own catalogue, never from the buyer's request.
  lineItems: [{ title: "Iced coffee", unitPriceUsdc: 3.5, quantity: 2 }],
  merchantReference: "order-1042",
  idempotencyKey: "order-1042", // retries return the same intent
});

// Send only intent.intentId (and intent.breakdown for display) to the browser.
```

`breakdown` contains the net amount, VAT, platform fee and total that the
buyer will pay. Consignment lines (`isConsignment: true, supplierWallet`)
pay the supplier their share in the same transaction.

#### 2. Pay (browser)

```js
import { Connection } from "@solana/web3.js";
import { createIvanaCheckout } from "@habix/ivana-checkout";

const checkout = createIvanaCheckout({
  connection: new Connection("https://your-rpc.example", "confirmed"),
});

const wallet = window.phantom.solana;
await wallet.connect();

const { signature } = await checkout.pay({
  intentId,
  wallet,
  paymentMethod: "USDC",
  onSignature: (sig) => localStorage.setItem(`ivana:${intentId}`, sig),
  onRejected: () => localStorage.removeItem(`ivana:${intentId}`),
});
```

`pay` builds the transaction, refreshes its blockhash from your RPC just
before approval, asks the wallet to sign, broadcasts, confirms, and verifies
with IVANA. Expired blockhashes are re-signed automatically; the payment legs
never change.

##### Never charge twice

Save the signature as soon as `onSignature` fires. It fires after the wallet
signs and **before** the transaction is broadcast, so even a connection that
drops mid-send leaves you holding the signature. If the node then refuses the
transaction, nothing was sent and `onRejected` fires: drop what you saved and
let the buyer try again.

If `pay` throws an error with `error.signature` set, the payment may have been
broadcast and may still settle. Show "don't pay again" and later call:

```js
await checkout.verifyPayment({
  intentId,
  signature,
  walletAddress,
  paymentMethod: "USDC",
});
```

When a send's outcome is unknown (the connection dropped), `error.lastValidBlockHeight`
is the chain height after which that transaction can never land. Until
`await connection.getBlockHeight()` passes it, keep telling the buyer not to
pay again; after it, and if `verifyPayment` still finds nothing, a new payment
is safe.

##### Drop-in pay button (React)

```jsx
import { Connection } from "@solana/web3.js";
import { IvanaPayButton } from "@habix/ivana-checkout/react";

const connection = new Connection("https://your-rpc.example", "confirmed");

<IvanaPayButton
  intentId={intentId}
  connection={connection}
  paymentMethod="USDC"
  onPaid={({ signature }) => showReceipt(signature)}
/>;
```

The button does everything above for you:

- **Wallet picker.** Phantom and Solflare when installed. On a phone's
  browser, where wallets aren't injected, it offers "Open in Phantom" or
  "Open in Solflare", which reopens your checkout page inside the wallet's
  own browser. Otherwise it links to the wallet's download page.
- **Never charges twice.** It saves the signature before broadcast, and on
  the next page load resolves that payment before offering "pay" again. A
  payment that may have been sent shows "Don't pay again" until IVANA or the
  chain gives a definite answer.
- **Unstyled.** Target the `ivana-pay`, `ivana-pay__button`,
  `ivana-pay__wallets`, `ivana-pay__link` and `ivana-pay__message` classes.

React 18 or newer is an optional peer dependency, needed only for
`@habix/ivana-checkout/react`. For your own UI, use the `useIvanaPayment`
hook. Without React, `createPayFlow` (from the main entry) is the same logic
as a small state machine with `choose`, `pay`, `recover` and `subscribe`, and
`listWallets()`, `createPendingPaymentStore()` and
`checkout.recoverPayment(saved)` are available on their own.

##### In person: Solana Pay QR

For a stall, a pop-up or an event door, show a QR code the buyer scans with
Phantom or any [Solana Pay](https://docs.solanapay.com) wallet:

```jsx
import { QRCodeSVG } from "qrcode.react"; // or any QR library
import { SolanaPayQR } from "@habix/ivana-checkout/react";

<SolanaPayQR
  intentId={intentId}
  connection={connection}
  paymentMethod="USDC"
  renderQr={(url) => <QRCodeSVG value={url} size={256} />}
  onPaid={({ signature }) => markPaid(signature)}
/>;
```

The QR is a Solana Pay _transaction request_ on IVANA. The wallet fetches the
same buyer-paid transaction as browser checkout (every leg, the AML screen,
the intent memo), shows the merchant's name, and the buyer signs and sends it
from their phone. The transaction carries a reference key derived from the
intent; the component watches for it and verifies the payment with IVANA a
few seconds after it confirms. If no screen is watching, IVANA settles the
payment on its own and your settlement consumer still receives it.

Without React:

```js
const url = checkout.solanaPayUrl(intentId, "USDC"); // put this in a QR code
const { signature } = await checkout.waitForSolanaPayment({
  intentId,
  paymentMethod: "USDC",
});
```

Each check while waiting is one Solana RPC request. The wait checks every 2 seconds for the first minute, every 5 seconds until 5 minutes, then every 10 seconds, about 140 requests if a QR is left open for the full 15 minutes. Pass `intervalMs` for a fixed interval, and `signal` to stop waiting when the QR is closed.

On a phone, the same `url` works as a link that opens the wallet. Each intent
can be paid once: if the buyer declines in the wallet, create a new intent
and show its QR.

##### Optional AML pre-check

```js
const { eligible } = await checkout.checkEligibility({
  intentId,
  walletAddress,
});
```

IVANA screens the wallet again when building and verifying, so this is only
for a friendlier message before the wallet prompt.

#### 3. Fulfil from settlement events (server)

Every paid intent produces a durable, ordered `payment.completed` event, even
when the buyer closes the tab mid-checkout. Fulfil orders from these events
and an order is never lost:

```js
import {
  createIvanaServer,
  createSettlementConsumer,
  PermanentEventError,
} from "@habix/ivana-checkout/server";

const ivana = createIvanaServer({ apiKey: process.env.IVANA_API_KEY });

const consumer = createSettlementConsumer({
  server: ivana,
  loadCursor: () => db.getSetting("ivana-cursor"),
  saveCursor: (cursor) => db.setSetting("ivana-cursor", cursor),
  // Must be idempotent: the same event can arrive again after a crash.
  async apply(event) {
    const order = await db.findOrderByReference(event.merchantReference);
    if (!order)
      throw new PermanentEventError(`No order for ${event.merchantReference}`);
    if (order.paidIntentId === event.intentId) return; // already fulfilled
    await db.markPaid(order.id, {
      intentId: event.intentId,
      signature: event.signature,
    });
  },
  onParked: (event, error) =>
    alertOps(`Payment ${event.intentId} needs attention: ${error.message}`),
});

const stop = consumer.start(); // every minute while payments arrive, every 15 minutes when quiet
```

The consumer applies each event, acknowledges it, then saves the cursor, so
a crash at any point replays the event rather than losing it. If `apply`
throws an ordinary error (your database is down), the round stops and the
event is retried with growing delays. If it throws `PermanentEventError`
three times in a row, the event is **parked**: the consumer moves on so later
payments keep settling, and leaves that event unacknowledged in IVANA for a
person to resolve. Run one round yourself with `await consumer.pollOnce()`,
for example from a cron job.

The building blocks are available directly: `listSettlementEvents({ after })`
and `acknowledgeSettlementEvent(id)`. `settlementHealth()` reports events or
intents that have been stuck for over ten minutes, including parked ones.

##### Confirm one payment

```js
const receipt = await ivana.getPaymentSettlement(intentId);
if (receipt.status === "completed") fulfil(receipt.merchantReference, receipt);
```

Use this when your backend records an order the buyer's browser reported.
The buyer's wallet and the transaction signature are only returned once the
payment has completed.

##### Check payment setup

```js
const { paymentSetup } = await ivana.getTenant({ includePaymentSetup: true });
if (!paymentSetup.ready) console.warn("Missing:", paymentSetup.missing);
```

#### Errors

Every failure is an `IvanaError` with `message`, optional HTTP `status`, and
a `code` where one applies:

| code                               | meaning                                                                                                                                                                                                              |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `USER_REJECTED`                    | The buyer cancelled the wallet prompt. Nothing was sent.                                                                                                                                                             |
| `SOLANA_TRANSACTION_FAILED`        | The transaction failed on chain. No payment was made.                                                                                                                                                                |
| `TRANSACTION_NOT_FOUND`            | Broadcast but not indexed yet. Verify again shortly.                                                                                                                                                                 |
| `VERIFY_FAILED`                    | Broadcast, but verification rejected it. `error.signature` is set.                                                                                                                                                   |
| `SEND_FAILED`                      | The wallet didn't sign, or the node refused the transaction. Nothing was sent.                                                                                                                                       |
| `BLOCKHASH_EXPIRED`                | The buyer took too long to approve, after automatic retries.                                                                                                                                                         |
| `RPC_UNAVAILABLE`                  | The Solana RPC could not be reached (public RPCs often 403 browsers; use your own). Nothing was sent. Before the payment is built, the same intent can be paid again.                                                |
| `WALLET_NOT_CONNECTED`             | No wallet, or one without `signTransaction`.                                                                                                                                                                         |
| `ATTEMPT_NOT_REGISTERED`           | IVANA couldn't record the signed attempt (or your `onSignature` threw), so nothing was broadcast. The buyer can try again. There is no `error.signature`.                                                            |
| `TIMEOUT` / `NETWORK_ERROR`        | IVANA could not be reached, or stopped answering. The timeout (`timeoutMs`, 20 s by default) covers the whole response, not just the headers. `TIMEOUT` is also thrown when `waitForSolanaPayment` runs out of time. |
| `ABORTED`                          | `waitForSolanaPayment` was stopped through its `signal`.                                                                                                                                                             |
| `INVALID_RESPONSE`                 | IVANA answered 2xx with something that isn't JSON (a proxy or gateway page), or a settlement event had no id or cursor.                                                                                              |
| `INVALID_INPUT` / `INVALID_CONFIG` | A missing or malformed argument, or a bad option such as `baseUrl`. These are programming errors, thrown before anything is sent.                                                                                    |

A wallet or node error that isn't about an expired blockhash (not enough SOL
for the fee, a program error) is reported as `SEND_FAILED` straight away
rather than retried; only a stale blockhash is retried with a fresh one.

If the `onPaid` hook of `createPayFlow` throws, the flow stays `"paid"`: the
buyer's payment was verified. The error is on `state.onPaidError`.

#### Fees

IVANA adds the platform fee configured for your tenant to the buyer's total
(1.6% on WRHSE), shown in `breakdown.transactionFee`. The buyer also pays the
Solana network fee from their wallet, so they need a little SOL.

#### License

Apache-2.0. The SDK is open source; the IVANA engine it calls is a hosted
service operated by Habix Group.

### IVANA EVM checkout SDK (@habix/ivana-evm-checkout)

_Source: `Projects/ivana-evm-checkout-sdk/README.md`_

### @habix/ivana-evm-checkout

Arc-only, non-custodial USDC checkout through IVANA's EVM payment engine. The
buyer approves and signs from their own wallet; IVANA does not custody buyer
keys or funds.

- Arc Testnet: `evm:5042002`
- Arc mainnet: `evm:5042`, only when enabled and ready for the tenant
- Arc checkout uses IVANA's payer-bound quote and requires one atomic EIP-5792
  batch containing the exact USDC approval and IVANA-signed router call.
- The SDK never falls back to separate approvals or transfers.
- Browser code never receives the IVANA tenant key. Status and settlement
  requests go through the merchant backend.
- No React bindings or runtime dependencies; use the browser entry from any
  frontend framework.

This 1.0.0 release is Arc-only. Base and Polygon checkout were available in
0.1.1; use that version if you still need those networks.

#### Install

```bash
npm install @habix/ivana-evm-checkout
```

The server export requires Node 20.19 or later. The browser entry works with a
modern browser and an EIP-1193 wallet that supports atomic EIP-5792 calls.

#### 1. Create the intent on your server

```js
import { createIvanaEvmServer } from "@habix/ivana-evm-checkout/server";

const ivana = createIvanaEvmServer({
  apiKey: process.env.IVANA_TENANT_API_KEY,
});
const { chains } = await ivana.listChains();
const arcTestnet = chains.find(
  (chain) => chain.chain === "evm:5042002" && chain.ready,
);
if (!arcTestnet) throw new Error("Arc Testnet is not ready for this tenant.");

const intent = await ivana.createPaymentIntent({
  paymentChain: arcTestnet.chain,
  walletAddress: buyerAddress,
  idempotencyKey: crypto.randomUUID(),
  merchantReference: `order:${orderId}`,
  customer: { name, email },
  lineItems: [{ title: "Tee", unitPriceUsdc: 12.5, quantity: 2 }],
});

// Return the intent and selected chain descriptor to the browser.
// The tenant key remains on this server.
```

Price orders from your own catalogue, never from browser-submitted prices.
Reuse an idempotency key if retrying a request whose response may have been
lost.

Expose status through your backend so the browser never calls IVANA with a
tenant key:

```js
app.get("/payments/:intentId/status", async (req, res) => {
  res.json(await ivana.getPaymentStatus(req.params.intentId));
});
```

For fulfilment after the buyer closes the page, consume and acknowledge
`ivana.listSettlementEvents()` on the backend.

##### Laravel/PHP backend

Laravel can create intents and retrieve status by calling IVANA's EVM REST
routes with Laravel's HTTP client. Keep the tenant key in server configuration,
authenticate requests with `x-tenant-api-key`, and proxy the intent/status to
the React or other browser frontend. The package's `/server` export is
Node-only; the browser SDK below is framework-agnostic.

#### 2. Pay from the browser

```js
import {
  connectWallet,
  discoverWallets,
  payIntent,
  supportsAtomicBatch,
} from "@habix/ivana-evm-checkout";

const { intent, chain } = checkoutPayload; // fetched from your backend
const [wallet] = await discoverWallets();
const account = await connectWallet(wallet.provider, chain);

if (!(await supportsAtomicBatch(wallet.provider, account, chain.chainId))) {
  throw new Error("Choose a wallet that supports atomic transactions on Arc.");
}

const result = await payIntent({
  provider: wallet.provider,
  intent,
  account,
  getStatus: (intentId) =>
    fetch(`/payments/${encodeURIComponent(intentId)}/status`).then((r) =>
      r.json(),
    ),
  onStage: (stage) => showProgress(stage),
});

if (result.status === "completed") showReceipt(result.signature);
```

The SDK validates the Arc chain, payer, native USDC token, expiry and
quote-bound router fields before it submits the wallet batch. It then sends
exactly two calls with `atomicRequired: true`: `approve(paymentContract,
amountUnits)` on USDC, followed by IVANA's `routerCallData`. Do not construct or
modify router calldata in the merchant frontend.

#### Never pay twice

`payIntent` records a wallet batch before requesting it and stores the batch
reference as soon as the wallet responds. If the wallet response is ambiguous,
the next attempt follows that batch or stops with `BATCH_PENDING`; it never
sends another one. If IVANA already sees a payout leg, the SDK waits for final
settlement instead of creating another batch.

An Arc wallet without atomic EIP-5792 support is rejected. Expired, held or
already completed payments are not submitted again. Keep the status callback
connected to your backend and do not treat a wallet response alone as
fulfilment confirmation.

#### Errors

Failures are `IvanaError` instances with a machine-readable `code`. A
`notSent: true` error means no wallet transaction was submitted.

| Code                                 | Meaning                                                                      |
| ------------------------------------ | ---------------------------------------------------------------------------- |
| `INSUFFICIENT_USDC` / `NO_GAS`       | The wallet cannot cover the payment on Arc (`notSent`)                       |
| `WRONG_NETWORK` / `WRONG_ACCOUNT`    | The wallet is on another network or account (`notSent`)                      |
| `INTENT_EXPIRED`                     | The quote expired; ask IVANA for a new one (`notSent`)                       |
| `PAYMENT_HELD`                       | Payment is held for a refund; never fulfil it                                |
| `ARC_ATOMIC_BATCH_REQUIRED`          | The wallet cannot guarantee the atomic approval/router operation (`notSent`) |
| `INVALID_ARC_INTENT`                 | The quote has invalid chain, token, router or calldata fields (`notSent`)    |
| `USER_REJECTED`                      | The buyer declined the wallet request (`notSent`)                            |
| `BATCH_PENDING` / `STILL_CONFIRMING` | Check payment status; do not pay again                                       |

#### Testnet

Arc Testnet uses IVANA's configured native USDC and Arc gas model. Use current
Arc Testnet wallet guidance and test funds only; never test with funds you
cannot afford to lose.

#### Licence

Apache-2.0. The IVANA engine itself is private; this SDK is its public Arc
checkout client.
