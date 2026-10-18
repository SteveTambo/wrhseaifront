# Strict TypeScript test migration tickets

Complete. No production or test file has a `@ts-nocheck` entry, and `typecheck-baseline.json` is empty. Each ticket below converted a test to `.ts` or `.tsx`, typed its mocks and fixtures without line-level suppression, and passed its focused test plus `npm run typecheck`. New files must not add `@ts-nocheck`: `npm run check:type-suppressions` fails on any entry outside the empty baseline.

Remaining tickets: **0**.

## `src`

- [x] `src/createPaymentIntent.test.ts` — payment-intent request, malformed response, and forward-compatibility cases are checked.
- [x] `src/routesConfig.hydration.test.tsx` — SSR context and hydration root are typed.
- [x] `src/walletProviders.test.js` — injected-wallet globals, device overrides and open-in-wallet URLs are typed.

## `src/api`

- [x] `src/api/accountApi.test.ts` — team pagination, OTP, and reward-claim cases are checked.
- [x] `src/api/authApi.test.ts` — typed request table covers signup, login, confirmation, and password recovery.
- [x] `src/api/httpClient.test.ts` — shared-client aliases, session expiry, and GET-only retry behavior are checked.
- [x] `src/api/smallApis.test.ts` — contact, reporting, merchant messaging, and analytics requests are checked.
- [x] `src/api/storeOrderTicketApi.test.ts` — order, ticket, scan-ID, and tenant-key API flows are checked.
- [x] `src/api/supportApi.test.ts` — chat token, availability, polling, send, and end requests are checked.

## `src/components`

- [x] `src/components/SafetyNets.test.tsx` — error boundary, protected route, toast and focus-trap fixtures are typed.

## `src/components/Card`

- [x] `src/components/Card/Card.test.tsx` — card image, badge, and priority fixtures are typed.
- [x] `src/components/Card/CardPlaceholder.test.tsx` — themed placeholder fixtures are typed.

## `src/components/Cart`

- [x] `src/components/Cart/Cart.consent.test.tsx` — cart consent gate fixtures and the delivery-step helper are typed.
- [x] `src/components/Cart/CartSuccessStep.test.tsx` — completed-order fixtures follow the checkout order contract.

## `src/components/CatalogFilters`

- [x] `src/components/CatalogFilters/CatalogFilters.test.tsx` — filter overrides follow the component's checked props.

## `src/components/CategoryCarousel`

- [x] `src/components/CategoryCarousel/CategoryCarousel.test.tsx` — ribbon placeholders and generated-artwork image lookups are checked.

## `src/components/Contact`

- [x] `src/components/Contact/Contact.test.tsx` — newsletter form fixtures and field access are checked.

## `src/components/Donate`

- [x] `src/components/Donate/Donate.test.tsx` — the donation flow, its payment hook arguments and the thank-you step are typed.

## `src/components/FeaturedProducts`

- [x] `src/components/FeaturedProducts/FeaturedProducts.test.tsx` — query-option spies and observer stubs are typed.

## `src/components/List`

- [x] `src/components/List/List.test.tsx` — price-cap, busy-state and refetch cases are typed.

## `src/components/Navbar`

- [x] `src/components/Navbar/Navbar.hydration.test.tsx` — store state, area menus, and menu lookups are typed.

## `src/components/NewsletterDialog`

- [x] `src/components/NewsletterDialog/NewsletterDialog.test.tsx` — timer, form, and navigation test helpers are typed.

## `src/components/ProductReviews`

- [x] `src/components/ProductReviews/ProductReviews.test.tsx` — review API mocks and DOM fixtures are typed.

## `src/components/ReportModal`

- [x] `src/components/ReportModal/ReportModal.test.tsx` — typed props and form controls cover submit, cap and close.

## `src/components/SearchPanel`

- [x] `src/components/SearchPanel/SearchPanel.test.tsx` — debounced search, abort and area-link cases are typed.

## `src/components/SharedDialog`

- [x] `src/components/SharedDialog/SharedDialog.test.tsx` — focus, Escape, busy, and paper-prop cases are checked.

## `src/components/Slider`

- [x] `src/components/Slider/Slider.test.tsx` — the carousel slots, advertisements and remembered answers are typed with checked element lookups.

## `src/components/StoreMap`

- [x] `src/components/StoreMap/StoreMap.test.tsx` — store-map API mocks, country names and the user-event helper are typed.

## `src/components/TicketScanner`

- [x] `src/components/TicketScanner/TicketScanner.test.tsx` — camera, BarcodeDetector and jsQR mocks are typed without suppression.

## `src/hooks`

- [x] `src/hooks/useAppManifest.test.tsx` — store manifest changes, route updates, and cleanup are checked.
- [x] `src/hooks/useAsyncAction.test.ts` — async action state and deferred resolvers are typed.
- [x] `src/hooks/useHydratedAuth.test.tsx` — hydration markup and persisted-auth bootstrap listeners are typed.
- [x] `src/hooks/usePaymentFlow.test.tsx` — payment flow fixtures use the checkout input types and checked completed-order reads.
- [x] `src/hooks/usePendingPaymentRecovery.test.tsx` — recovery options and deferred-result mocks follow the hook's options.
- [x] `src/hooks/useWalletConnection.test.tsx` — wallet balance refresh, account-change and cart hand-off paths are typed.

## `src/hooks/payment`

- [x] `src/hooks/payment/useDonationPayment.test.tsx` — donation payloads and the Connection mock are typed from the hook contract.

## `src/lib`

- [x] `src/lib/adImage.test.ts` — strict typing; crop and upload tests pass.
- [x] `src/lib/httpRetry.test.tsx` — retry, wake-state, and abort behavior use Axios and hook contracts.
- [x] `src/lib/installApp.test.ts` — browser/platform and install prompt fixtures are typed.
- [x] `src/lib/orderPdf.test.ts` — the jsPDF fake and receipt and ticket fixtures are typed.
- [x] `src/lib/orderTotals.test.ts` — cart and order totals use checked product/order fixtures.
- [x] `src/lib/recoverPendingPayment.test.js` — pending-payment fixtures and Solana RPC doubles follow the recovery contracts.
- [x] `src/lib/rewardsAta.test.ts` — token-program selection, ATA construction, wallet signing, and confirmation use typed mocks.
- [x] `src/lib/routeMeta.test.ts` — SEO and metadata route assertions are checked.
- [x] `src/lib/savePdf.test.ts` — browser/native PDF-sharing flows use typed PDF and share fixtures.
- [x] `src/lib/sessionExpiry.test.ts` — Axios session-expiry fixtures are checked.
- [x] `src/lib/signSendConfirm.test.ts` — payment signing, rejection and retry paths use a typed connection fake.

## `src/pages/AccountPayments`

- [x] `src/pages/AccountPayments/AccountPayments.test.tsx` — tenant-key save mock follows the API signature.

## `src/pages/Area`

- [x] `src/pages/Area/Area.test.tsx` — the area page's category, store and product queries and graffiti placeholders are typed.

## `src/pages/Home`

- [x] `src/pages/Home/Home.test.tsx` — featured-section mock props are typed.

## `src/pages/Login`

- [x] `src/pages/Login/Login.test.tsx` — router entries and OTP flow are typed.

## `src/pages/Product`

- [x] `src/pages/Product/Product.test.tsx` — product page API mocks, cart dispatch and store fixtures are typed.

## `src/pages/Profile`

- [x] `src/pages/Profile/Profile.emailChange.test.tsx` — deferred account loading is typed.
- [x] `src/pages/Profile/WalletPanel.test.tsx` — reward-claim, ATA-creation and balance-refresh mocks are typed.

## `src/pages/Profile/Advertising`

- [x] `src/pages/Profile/Advertising/AdvertisingTab.test.tsx` — photo cropper callbacks, recovered payment state and photo helpers are typed.

## `src/pages/ResetPassword`

- [x] `src/pages/ResetPassword/ResetPassword.test.tsx` — token, mismatch and success-redirect cases are typed.

## `src/pages/Signup`

- [x] `src/pages/Signup/Signup.test.tsx` — availability, duplicate-email and confirmation-error flows use checked form lookups.

## `src/pages/Store`

- [x] `src/pages/Store/Store.test.tsx` — store page mocks type their forwarded arguments and component props.

## `src/pages/StoreSetup`

- [x] `src/pages/StoreSetup/Analytics.layout.test.tsx` — layout assertions use checked element lookups and typed source-rule helpers.
- [x] `src/pages/StoreSetup/CategoriesManager.areas.test.tsx` — area grouping, filing and move assertions use checked element lookups.
- [x] `src/pages/StoreSetup/OrdersList.test.tsx` — order list mocks, pager and row lookups are typed with checked elements.
- [x] `src/pages/StoreSetup/ProductForm.areas.test.tsx` — area toggle helpers and the lazily imported form are typed.
- [x] `src/pages/StoreSetup/ProductForm.eventStage.test.tsx` — event-stage submit guards, stage payloads and loading-state checks are typed.
- [x] `src/pages/StoreSetup/ProductsList.sharedBadgeOverflow.test.tsx` — the shared-product title and badge layout checks are typed.
- [x] `src/pages/StoreSetup/ProductsList.test.tsx` — product list API mocks forward typed arguments and the query cache read is typed.
- [x] `src/pages/StoreSetup/StoreProfileForm.areas.test.tsx` — area selection, copy-link and render helpers are typed.
- [x] `src/pages/StoreSetup/StoreReviewStatus.test.tsx` — review-state props and tracker cases use the component's store type.
- [x] `src/pages/StoreSetup/StoreSetupLayout.test.tsx` — account scope and the mocked store form, categories and review props are typed.
- [x] `src/pages/StoreSetup/TicketsList.test.tsx` — ticket API mocks forward their typed arguments and the ticket fixture is typed.

## `src/redux`

- [x] `src/redux/cartReducer.test.ts` — cart state transitions are checked against CartItem and AddToCartPayload contracts.
