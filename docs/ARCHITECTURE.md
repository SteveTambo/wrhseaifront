# Client architecture notes

Every repository's local path (WRHSE in `C:\merchantwrhse`, the IVANA server
and SDKs in `C:\Projects`, the IVANA dashboard in `C:\DASHBOARDIVANA`) is in
[LOCAL-REPOSITORIES.md](LOCAL-REPOSITORIES.md).

## Localization and performance checks

`src/i18n/index.ts` initializes the bundled translation resources synchronously
and exports the shared React translation hook. Keep initialization synchronous
and use the same default language during SSR and the first browser render so
localized pages hydrate without text mismatches. Add UI copy to
`src/i18n/messages/<locale>.json`; merchant-entered product and store content
remains data rather than interface copy. `npm run check:i18n` validates the
required messages and rejects empty or malformed dictionary entries. The
current migration covers the storefront and merchant console; supported
languages are English (bundled), Brazilian Portuguese, Swahili, French and
German. A translated
language is a pair of files, `<locale>.json` (eager) and `<locale>.lazy.json`
(route-only), downloaded on demand by `setAppLanguage` so English pages carry
nothing extra; adding one means a loader in `src/i18n/index.ts`, an option in
`LanguageSelector` and a comparison in `scripts/check-translations.mjs`, which
requires every English key and its placeholders and tags in each locale.

`npm run lighthouse:ci` builds and serves the production client locally, then
audits home, cinema, login, signup, product, public store, password recovery,
contact, legal pages, and the WRHSE, IVANA and agentic-AI explainers in desktop
and mobile profiles, once per route/profile (14 routes and 28 audits). A
Playwright preflight checks each route's visible content marker before
Lighthouse runs and reports the route/profile if the page is blank, redirected,
or shows unexpected content. The local API stub serves the cinema area, a
sample product and its reviews, and a populated six-item public store fixture
with three categories. It uses no account or live catalog data and does not
mutate production data. Reports are written to the ignored `.lighthouseci/`
directory with route, profile and run in each filename and are uploaded by CI.
Each route/profile is audited three times, with the per-run results and median
printed. Accessibility (0.9) and CLS (0.25) are blocking thresholds.
Performance, SEO, best practices and LCP (4 seconds) remain warnings until
repeatable, production-like runs establish stable budgets. Do not use Lighthouse
scores as a replacement for the existing behavior and accessibility tests.

Runtime response schemas use `zod/mini` so validation stays in the entry bundle
without the full fluent API. Use `z.optional`, `z.nullable`, and
`z.looseObject` for wrappers and object modes, and attach refinements with
`.check(z.<check>)`. Zod 4 numbers are finite by default, so do not add a
separate finite check. Keep schema contract tests for coercion, nullable fields,
extension fields, and payment payloads when changing a schema.

Browser routes load page modules on demand; the eager SSR route table lives in
`src/serverRoutesConfig.tsx` and must stay out of the client route graph. The
explainers also stay route-split: do not add a shared manual chunk that
preloads their code or styles on unrelated pages. The same applies to
`@mui/material`: it has no manual chunk, because one made every route download
every MUI component any route uses (351 KB). Keep `vite.config.js`
`manualChunks` to React, Solana, Sentry and the polyfills. The first area category
artwork and store logo are eager, while later carousel and shelf images remain
lazy; the product hero is eager, high-priority, and responsive. The latest
matched local run reduced page-load script transfer by about 23–27 KiB per
route. The footer now shares the route's Suspense boundary, so it does not jump
from beside the route fallback to below a fully rendered catalog. Store CLS
fell from 0.237 mobile / 0.131 desktop to 0.025 / 0.000; the Cinema route is
0.000 mobile / 0.036 desktop. The service worker waits ten seconds after page
load before precaching, so its roughly 2 MiB background download does not
compete with first-view images.

Shopper route chunks are prefetched on hover, keyboard focus or touch for the
product, area and store links; keep this intent-based so the initial bundle
stays small. Route changes use one short opacity transition on the main
content. Do not stack it with full-page View Transition snapshots or separate
page entrance animations. Keep first-view product images and store logos eager,
with a neutral image well behind product cards while images decode.

The Lighthouse runner prints both simulated and observed LCP. In the latest
complete single-run local audit (2026-10-28), simulated LCP ranged from 3.9 to
4.8 seconds and observed LCP from 0.3 to 0.7 seconds. A prior full run had
simulated LCP as high as 10.2 seconds and observed LCP as high as 4.8 seconds.
The first all-route three-run pass (2026-10-29) had median simulated LCP from
3.9 to 5.1 seconds and median observed LCP from 0.2 to 0.8 seconds.
The largest modeled delays remain on the area, product, and store routes; the
Cinema fixture is empty and uses the area hero as its LCP element, while the
store fixture's LCP is a category image on mobile and a product-card image on
desktop. Keep the 4-second LCP warning threshold until production-like network
runs are repeatable; local observed timings do not represent a user's network,
and the simulated value should not be read as a measured production delay.

## Checkout and payment flows

Rules from the October 22 audit: a payment step that may already have
reached the chain must not be requeued as if nothing was sent (it stays
`processing` and the retry checks the first signature); repeating a call that
already succeeded returns the original result; any wait on a wallet or chain
needs a deadline that hands over to background recovery; user-facing payment
and session messages go through `i18n.t`.

Agent-funded checkout runs in a customer-operated local MCP, separate from
this client. The Solana package (`wrhse-buyer-mcp`) uses Solana Devnet; the Arc
package (`wrhse-arc-buyer-mcp`) uses Arc Testnet and USDC. Both require an
explicit MCP approval before local signing, and their private keys stay in the
local process. Arc checkout sets an exact USDC allowance, then submits a
separate quote-bound router payment. Its quote and approval form show the
charged total including VAT and fees; the WRHSE order subtotal excludes those
charges. A completed payment also saves a local PDF receipt with any
collection or admission QR credentials. Current package and approval rules are
in [CODE-SPEC.md](CODE-SPEC.md).

No payment form requires buyer or donor details: name, email, phone and
address are all optional, only an email that was typed is checked, and consent
is the only thing that must be ticked (`useDeliveryForm.ts`,
`useDonationDetails.ts`). The API sends IVANA placeholders for a blank name
and email, since IVANA requires both, and the saved order keeps the blanks.
Event end dates are calendar days stored as midnight UTC and are always shown
through `lib/formatEventDate.ts`, never a bare `toLocaleDateString()`.

The cart composes presentation, checkout state, delivery details, document
generation, and chain actions from `src/components/Cart/`. Cart-facing payment
hooks keep their shared return contract in `src/hooks/payment/types.ts` so the
Solana and EVM implementations can be selected without changing cart callers.
Pure checkout fingerprint and payment-attempt helpers live in
`src/lib/checkout/`; payment-intent, scan, and order-recording concerns live in
`src/hooks/payment/`. Keep wallet confirmation and order-recording retries
covered by the focused payment tests when moving code between these modules.
`src/lib/cartHandoff.js` validates cart deeplinks and restores the cart only
after persisted Redux state has bootstrapped; the API remains authoritative for
all payment prices and product details.

The PDF receipt (`src/lib/orderPdf.ts` for the data, `src/lib/orderReceiptLayout.ts`
for the drawing) is a black header band with the wrhse icon, status pill, grey
plates, a striped items table, a black total bar, the payment proof and the
collection QR in a frame, and a footer band on every page. It is typed from the
same order snapshot as before; the icon loads from `/icons/icon-192.png` and the
wordmark is typed in its place if that fails, so a missing image never blocks a
receipt.

The product card's Add to cart button (`src/components/Card/useCardAddToCart.ts`,
storefront and area grids only) uses the product page's cart rules
(`buildCartProduct`, `classifyCartAdd`). The rule: a tap adds to the cart or
explains why it did not. Fashion-area cards and product pages let the buyer
choose an apparel size; other products that need a choice first (such as seats)
open their page from a card. A cart from another store or area asks "Start a new cart?" through
`NewCartDialog`, shared with the product page; a screening in the cart shows the
one-screening toast. Tickets and sold-out products show no button. Adds are
idempotent against stock: `remainingStock` (stock less what the cart already
holds for that product, across sizes) caps every add on the card and the product
page, and the card reads the cart when the add resolves, so repeated taps stop
at stock and say so instead of failing at payment.

## Merchant pages

Merchant pages should keep route-level composition small and move domain state
into focused hooks. Draft forms use reducers so updates and resets stay
centralized. Presentation sections receive their current values and callbacks;
the page owns save and publish sequencing, while persistence helpers receive
their dependencies from the page.

The public store route keeps filtering, area selection and access decisions in
`Store.jsx`; `StoreBanner.jsx` owns the banner, contact, donation and report
presentation. Pass actions and report eligibility into the banner from the
route so ownership and navigation rules remain testable at the page boundary.

Store setup keeps its route gates in `StoreSetupGates.jsx`; the layout owns the
saved-key and store-profile checks, while `useSwitchStorePrivacy.ts` owns the
private-store transition. First-time setup asks only for the store name,
marketplace areas and delivery reach; branding, location, categories and other
profile settings are optional follow-up tasks in the workspace. Keep image
uploads out of the first-save path. Catalog fields, store-profile date and
legacy-location helpers stay in their own modules. Profile keeps account and
team request state in the route component, with account/team panels, profile
dialogs, member rows and form/removal handlers in focused modules. Donation
checkout composes amount, location/details and success steps; keep consent and
payment-state decisions in `Donate.jsx` when changing the flow.

Supported country codes are owned by `wrhseapi/lib/servedCountries.json`.
Storefront delivery and city-map datasets are generated from that list, not
maintained as separate country lists. When changing market coverage, update
the API list first, regenerate both client datasets, then run
`npm run check:country-parity` from wrhseapi. Its CI check allows an API-first
rollout but prevents the storefront from advertising a country the API will
reject.

Advertising image rules live in `src/lib/adImage.ts`: it validates source
files, calculates crop geometry, renders the final-size JPEG, and uploads it to
Cloudinary. `src/lib/adMonths.ts` owns the Nairobi schedule labels and display
date boundaries used by the merchant advertising views.

Cloudinary resize URLs and responsive image srcsets live in
`src/lib/cloudinaryImage.ts`; callers should keep original non-Cloudinary URLs
as browser fallbacks. `src/lib/orderNotifications.ts` owns the account-scoped
last-seen order marker, and `src/lib/toastStore.ts` owns the module-level toast
queue consumed by the accessible toast view and host. `src/hooks/useFocusTrap.ts`
keeps modal keyboard focus inside its active container. `src/lib/lazyRoute.ts`
handles stale route chunks by allowing one session-scoped page reload after a
failed import; preserve its storage-write guard to prevent reload loops.

The EVM payment flow still owns wallet sequencing and attempt locking. WRHSE's current EVM checkout design uses Arc and USDC; Base and Polygon code remains for compatibility but is not part of the current buyer-facing design. Arc Testnet checkout connects MetaMask when that network is selected, keeps a dismissed account, and reuses the connection at pay time when the account is already on Arc. A wallet that cannot approve and pay in one confirmation is cleared before any payment is requested. Arc checkout does not offer scan to pay. Scan to pay remains the Solana desktop Solana Pay QR.
`evmPaymentRecovery.ts` owns durable-intent recovery and order recording, while
`evmPaymentModel.ts` owns the public receipt and progress-stage types. Preserve
the re-exports from `useEvmPaymentFlow.ts` because checkout views consume them.

The merchant workspace Documents page is static and lives at
`/account/store/docs` as a separate protected route outside
`StoreSetupLayout`. Its area and topic selection is encoded in query
parameters so guides can be linked and browser history restores the selected
guide. It uses the workspace shell and sidebar without the tenant-key and
catalog-onboarding checks: merchants can read setup guidance before they
finish setup. Operational store routes keep their existing gates.
Guide content is maintained in `MerchantDocsContent.ts`; keep it aligned with
the screens and API behavior it describes. The illustrated workflow steps
reuse the What is WRHSE reveal hook and provide complete text descriptions
alongside the motion.

The public What is WRHSE page composes intro, assistant, merchant and
fulfilment sections from `WhatIsWrhseIntro.jsx`,
`WhatIsWrhseAssistantSection.jsx`, `WhatIsWrhseMerchantSections.jsx` and
`WhatIsWrhseFulfillmentSections.jsx`. Its SVG illustrations and copy are split
by discovery, ticketing, order handoff and home-screen topics. What is IVANA
keeps settlement, key setup and scan illustrations in separate modules;
`IvanaGraphics.jsx` remains the stable barrel imported by the page.

Ticket filtering and ticket actions are separate hooks, composed for the page
by `useTicketsListPage.ts`; ticket controls, results, and confirmation dialogs
remain presentation modules. Product editing keeps draft state and creation
idempotency isolated; `useProductFormStoreData.ts` loads the merchant's store
context, while `productFormViewModel.ts` owns listing classification and
required-field checks. Fashion sizes are optional; `ProductSizesField.tsx`
collects selected apparel sizes and their stock, while the form submit helpers
derive total quantity from that per-size inventory. Newly selected Fashion
sizes default to 100 units, but a listing saved before per-size stock existed
has its real total split across its sizes (`legacySizeInventory` in
`productFormData.ts`) so that opening and saving it never changes how much is
in stock; a Fashion product without sizes and without per-size inventory keeps
ordinary total stock. Product list pagination and query reconciliation live
in focused hooks, and `useProductListPresentation.tsx` owns filter/table
composition. Category and sub-category mutations are separated into typed
action hooks. Store-profile persistence, area validation, and
publication callbacks are isolated in `storeProfileActions.js`, with their
dependencies passed from the page. Messaging separates its conversation actions,
thread, list, composer, and shared primitives so message polling and send
recovery remain visible and testable. Message and ticket unread marks are
account-scoped in `src/lib/merchantNotifications.ts`; unreadable stored JSON is
treated as an empty mark set.
`src/lib/productCache.js` updates cached product figures after a confirmed
merchant price/quantity save and cancels stale reads before applying the update.

The product route composes `ProductPageView` with gallery, details, purchase
controls and overlay presentation from `ProductPageSections.tsx`; route query,
cart and display state remain in the route and its focused hooks.

Store categories keep area grouping and the add/image-edit drafts in
`useCategoryEntityDraft.ts`; `CategoryEntitySection.jsx` composes the header,
area-aware collection, item rows, and creation form. Orders keep query and
collection behavior in `useOrdersPageData` and `OrdersList.jsx`, while
`OrdersListControls`, `OrdersTable`, and `OrdersCollectionPanel` own their
respective presentation. Preserve the collection response handling and refresh
behavior when changing those boundaries.

## Wishlist and discounts

The buyer wishlist at `/account/wishlist` is account-protected and presents
saved public products and stores in separate tabs. Product cards and store
pages use the shared `WishlistFavoriteButton`; the mobile navigation keeps
wishlist access compact. Saving and removal show progress and toast feedback,
and each saved card links to its product or store page. The button keeps a
40px hit area while the product-card heart glyph is 18px.

Merchants set a whole-number discount percentage (0–99) in the shared product
create/edit field. `discountedProductPrice` keeps card and product-page sale
display consistent, while the API calculates the authoritative checkout unit
price and stores it in the order snapshot. The development-only
`/discount-preview` and `/storefront-preview` routes use mock catalog data;
they are not production routes.

## Navbar and server rendering

Navbar state and effects stay in the route-level component where ordering
matters. Scroll measurement is isolated in `useNavbarScroll`; mobile navigation,
desktop links, account actions, wallet button, and action controls are
presentation components. Preserve the persisted-state hydration gate: server
render and the first browser render must show the same cart count, account
state, and wallet label. Verify changes with the navbar and route hydration
tests. The navbar does not apply a backdrop blur; its scrolled surface is
opaque. The shared SSR document pipeline is `src/lib/ssrResponse.js`; keep its
route metadata injection and private/no-store headers for secret URLs aligned
across the Express and Fetch API adapters.
`src/lib/securityHeaders.js` owns the shared Express and Worker response
headers; keep its CSP and transport policy aligned with `public/_headers`.
Ordinary pages and prerendered content remain frame-denied. Only dedicated
Worker-rendered embed pages can use verified exact HTTPS origins returned by
the API; policy failures retain the default denial. The `API_BASE_URL` Worker
variable is public configuration, not a secret. The embed demo route exists
only in Vite development.
`src/lib/storeManifest.js` validates store install-link parameters and builds
the per-store manifest and Cloudinary icons.
Playwright serves the built client to Chromium rather than transforming lazy
routes on demand; this avoids cold Vite startup races in browser checks.

Cart quantities are capped in `redux/cartStock.ts`, called from `cartReducer`,
the persisted-state transform and the wallet cart handoff, so no add path can
exceed a line's recorded size stock or a product's total stock. The API still
enforces stock at checkout (`CHECKOUT_INSUFFICIENT_STOCK`); the cap is a guard,
not the authority. Any new add-to-cart path must pass `sizeStock` and
`productStock`.

Money that cannot be applied must not be taken: a fee intent is refused up
front when settlement would park it (blocked store, a private store whose paid
year is running, an ad draft whose month has closed). A rejection spends the
store's paid year (`publicationFeePaidUntil` is cleared in the review
transaction), so a rejected store always pays again. Client errors log at warn,
only 5xx at error, because console errors become Sentry events. Order creation
sets its own transaction timeout; Prisma's 5s default would strand a paid
order. The IVANA dashboard token is the browser session: it is replaced on
logout, password change and password reset, and an account recovery or password
change also revokes agent keys.

Settlement handling stays quiet about what is not WRHSE's: an unhandled event
type is passed over unacknowledged, and a tenant key IVANA rejects (401/403) is
skipped, not counted as a failure that holds the backstop at its fast cadence.
Responses to a door scan never carry another scanner's replay token
(`withoutScanId`). Per-IP limits on public forms assume carrier NAT: give a form
its own bucket and room for several people per address. Upstream statuses are
not passed through to the browser (a 401 from IVANA would read as an ended
session). EVM chain ids are limited to test networks until
`WRHSE_ALLOW_EVM_MAINNET=true`.

## December 2026 checkout and security state

Arc is the current WRHSE EVM checkout path. It is testnet-only and uses
USDC, MetaMask, and one EIP-5792 atomic batch containing the exact approval
and quote-bound router call. Checkout does not offer Arc scan to pay; an
already-issued Arc scan session can still be resumed. Solana scan-to-pay
remains the native QR path on the configured Solana cluster. The README records
a settled Solana mainnet order; that transaction is evidence of a mainnet
checkout, not a statement about legal readiness or every deployment's config.

The API and IVANA now have explicit recovery behavior for reloads, cancelled
scans, provider cold starts, late settlements and duplicate settlement events.
The payment snapshot is authoritative for the order's tenant, amount,
reference and items. Settlement webhooks and the fallback feed both converge
through the same idempotent order path.

Solana scan preparation errors retain the API's error message when one is
returned, rather than always replacing it with a generic QR error.

The wishlist supports user-created product groups. Buyer-agent integrations
with the `wishlist:track` scope can enable daily price snapshots per product or
group and read up to 365 days of price and availability history. The storefront
shows live inventory quantity (including remaining cinema capacity) or an
out-of-stock state. Tracking controls and history charts remain buyer-agent
features; snapshots captured before availability tracking was added have no
historical stock data.

Recent dependency and hardening work upgraded Zod to 4.6.7 and pinned patched
Hono/MCP transitive versions. Tenant verification caches expire entries after
30 seconds and are bounded to 1,000 entries. OpenAPI remains generated from
the Zod schemas and is checked in CI.
