# wrhseclient code specification

Every repository's local path (WRHSE in `C:\merchantwrhse`, the IVANA server
and SDKs in `C:\Projects`, the IVANA dashboard in `C:\DASHBOARDIVANA`) is in
[LOCAL-REPOSITORIES.md](LOCAL-REPOSITORIES.md).

How the storefront, merchant console and Android app are built, and the rules
their code follows. The stack-wide documents live in the API repository
(`SteveTambo/wrhseaiback`):

- [Architecture](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/ARCHITECTURE.md): components, data ownership, payment flows
- [Operations](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/OPERATIONS.md): deploy, rollback, recovery, secrets

Scripts and local setup are in the [README](../README.md).

## Stack

Cinema screening, reservation, admission, cancellation and separate concession flows are documented in [CINEMA.md](CINEMA.md). Cinema extends the existing storefront and ticket paths; Food retains its separate checkout.

React 18 with Vite, server-side rendering, Redux (cart, auth, wallet) and
TanStack Query (server data). Deployed as the Cloudflare Worker
`wrhseaifront`; packaged for Android with Capacitor 8.

## How a page is served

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

## Layout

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

## Client architecture and refactor boundaries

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

## Payments in the client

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

### EVM checkout rules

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

## Fee and donation totals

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

## Checkout success, receipts and tickets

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

## Map, search and assistant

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

## Wishlist and product discounts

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

## Mailing list and legal pages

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

## Sizing and type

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

## Image uploads

`src/components/UploadWidget/UploadWidget.tsx` wraps Cloudinary's unsigned
upload widget (no credential reaches the browser; images are stored as
URLs). Its `onUploadStateChange` turns on at `upload-added` and off at
`success`, `close`, **or unmount mid-upload**. A form that disables its submit
button while an upload runs relies on that: the product form hides the
uploader once it has two photos, which unmounts it during the second photo's
own success, before any `close` arrives.

## Homepage advertising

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

## Store profile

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

## Conventions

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

## Local buyer MCPs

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

## Configuration

Build-time only. `.env.production` holds every production value (all public:
API and IVANA URLs, Solana cluster, mints and RPC (devnet today), Cloudinary preset, Sentry
DSN) and is committed. A change needs a rebuild and redeploy. The Worker has
no runtime secrets.

## Quality gates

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
