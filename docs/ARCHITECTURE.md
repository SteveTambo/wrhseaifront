# Client architecture notes

## Localization and performance checks

`src/i18n/index.ts` initializes the bundled translation resources synchronously
and exports the shared React translation hook. Keep initialization synchronous
and use the same default language during SSR and the first browser render so
localized pages hydrate without text mismatches. Add UI copy to
`src/i18n/messages/<locale>.json`; merchant-entered product and store content
remains data rather than interface copy. `npm run check:i18n` validates the
required messages and rejects empty or malformed dictionary entries. The
current migration covers navigation and the login/signup journey; expand it
screen by screen before offering a locale selector.

`npm run lighthouse:ci` builds and serves the production client locally, then
audits home, cinema, login, signup, and a fixture-backed public product route
in desktop and mobile profiles, once per route/profile. A Playwright preflight
checks each route's visible content marker before Lighthouse runs and reports
the route/profile if the page is blank, redirected, or shows unexpected
content. The local API stub serves only the cinema area, sample product, its
public store, and empty reviews; it uses no account or live catalog data and
does not mutate production data. Reports are written to the ignored
`.lighthouseci/` directory with route and profile in each filename and are
uploaded by CI. Accessibility has an initial 0.9 blocking threshold.
Performance, SEO, best practices, LCP (4 seconds), and CLS (0.25) are warnings
until repeatable CI runs establish stable budgets. Do not use Lighthouse scores
as a replacement for the existing behavior and accessibility tests.

Browser routes load page modules on demand; the eager SSR route table lives in
`src/serverRoutesConfig.jsx` and must stay out of the client route graph. The
explainers also stay route-split: do not add a shared manual chunk that
preloads their code or styles on unrelated pages. The first area category
artwork and store logo are eager, while later carousel and shelf images remain
lazy; the product hero is eager, high-priority, and responsive. The latest
matched local run reduced page-load script transfer by about 23–27 KiB per
route. Performance and LCP remain warnings, with LCP around 4.0–5.9 seconds,
so keep the thresholds unchanged until repeat runs establish stable results.
The Cinema fixture currently returns no stores or categories, making its LCP
the empty-state hero text rather than an image; the existing shelf test still
verifies that the first available store logo is eager and high-priority. Do
not infer an area-image regression from that empty-state audit.

## Checkout and payment flows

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
saved-key and onboarding queries, while `useSwitchStorePrivacy.ts` owns the
private-store transition. Catalog fields, store-profile date and legacy-location
helpers stay in their own modules. Profile keeps account and
team request state in the route component, with account/team panels, profile
dialogs, member rows and form/removal handlers in focused modules. Donation
checkout composes amount, location/details and success steps; keep consent and
payment-state decisions in `Donate.jsx` when changing the flow.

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

The EVM payment flow still owns wallet sequencing and attempt locking.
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
required-field checks. Product list pagination and query reconciliation live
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
`src/lib/storeManifest.js` validates store install-link parameters and builds
the per-store manifest and Cloudinary icons.
Playwright serves the built client to Chromium rather than transforming lazy
routes on demand; this avoids cold Vite startup races in browser checks.
