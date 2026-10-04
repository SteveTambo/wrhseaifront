# Category and product journey review

Reviewed: 2026-10-04. Status: fixes applied in the working trees; verification not run.

Scope: merchant client `C:/merchantwrhse/wrhseclient`, catalog API `C:/merchantwrhse/wrhseapi`, and relevant checkout wallet validation in `C:/Projects/ivanaservertenant`.

This began as a source-code assessment. The findings below are retained with the fixes applied. Production occurrence has not been measured.

## Category journey findings

### C1 — Category deletion can broaden marketplace visibility (P1)

Deleting a category removes its product associations. If it was a product's only category, the product becomes uncategorized. The area filter includes uncategorized products in every area that their store serves. For example, removing a Fashion category from a store serving Fashion and Events can make its former products appear in Events too. The confirmation only says that products remain in the store and lose the category.

Sources: `wrhseapi/controllers/category.controller.ts` (`remove`); `wrhseapi/lib/categoryArea.ts` (`inAreaViaCategories`); `wrhseclient/src/pages/StoreSetup/CategoriesManager.jsx` (delete confirmation).

Fix direction: explicitly resolve product classification before deleting an occupied category, such as reassignment or blocking deletion until products are reassigned. Preserve product visibility intent. Apply the same explicit visibility policy to categoryless products created after choosing “Skip for now.”

### C2 — Removing the last category leaves onboarding completion stale (P2)

`StoreSetupLayout` derives completion from categories when the session loads. Its onboarding callback only updates `hasCategories`, and the normal routed `CategoriesManager` receives no callback. Deleting the last category while the layout remains mounted therefore leaves `categoriesDone` true. Reloading or remounting can bring the category step back, creating inconsistent navigation. The layout comment promises that removing the last category brings the step back.

Sources: `wrhseclient/src/pages/StoreSetup/StoreSetupLayout.jsx` (`loadOnboardingState`, `categoriesDone`, `onCategoriesChange`); `wrhseclient/src/routesConfig.jsx` (categories child route); `wrhseclient/src/pages/StoreSetup/CategoriesManager.jsx` (`handleDeleteCategory`).

Fix direction: synchronize category changes with the parent setup state across both routed and wizard views, while preserving the explicit skip choice and requiring Continue after adding a category in the wizard.

### C3 — Store-area lookup failure hides a required choice (P2)

The manager swallows a store profile lookup failure and sets areas to an empty list. The UI hides its area picker and creation omits `areaId`. The API correctly rejects that request for a multi-area store, but the merchant cannot select the requested area until the profile lookup succeeds; the manager exposes no dedicated retry for that failed lookup.

Sources: `wrhseclient/src/pages/StoreSetup/CategoriesManager.jsx` (`loadAreas`, `EntitySection.handleAdd`); `wrhseapi/lib/categoryArea.ts` (`resolveCategoryAreaId`).

Fix direction: represent loading, failure, and a genuinely empty area list separately; expose retry and block category creation until area requirements are known.

Category safeguards observed: whitespace validation, tenant ownership checks, area membership validation, transactional audit events, creation idempotency, and retained drafts after failed creation.

## Product journey findings

### P1 — Ordinary edits can restore stock already sold (P1)

Every edit submits the quantity loaded when the form opened. The API writes that absolute value without a version check. A merchant can open a product with 10 units, a buyer purchases one and stock becomes 9, then the merchant changes only its price or photo and saves: the submitted quantity of 10 restores the sold unit. Two merchants editing quantity can also overwrite one another.

Sources: `wrhseclient/src/pages/StoreSetup/ProductForm.jsx:285` (edit payload); `wrhseapi/controllers/product.controller.ts:597` (update); `wrhseapi/lib/stock.ts` (`decrementStockForOrder`).

Fix direction: omit untouched quantity from edits, permit partial updates, and protect deliberate stock edits with a concurrency check or an explicit stock adjustment operation. A read immediately before saving alone does not remove the race.

### P2 — Hard deletion can prevent recording an already-paid checkout (P1)

Products are hard-deleted without checking outstanding checkout activity. Order creation calls `resolveOrderTenantSlug(productIds)` before recording a new order, and that resolver rejects missing products. If payment completes and the merchant deletes a product before order recording completes, the buyer's paid checkout cannot create its order through this path. Checkout already holds its tenant and item snapshots, but this resolver still requires live products. Existing recorded orders remain protected by the idempotent early return; the vulnerable interval is before an order exists.

Sources: `wrhseapi/controllers/product.controller.ts:679` (hard delete); `wrhseapi/controllers/order.controller.ts:138` (live-product resolution); `wrhseapi/lib/resolveOrderTenant.ts` (missing-product rejection); `wrhseapi/prisma/schema.prisma` (`CheckoutSnapshot`).

Fix direction: preserve validated snapshot-based order recording after catalog removal, and/or archive products instead of removing records needed by in-flight checkout. Keep snapshot tenant and payment verification authoritative.

### P3 — Failed edit loads can leave another product's data saveable (P1)

Changing the edit route ID does not reset the previous form or images. It sets loading true, but a failed fetch then sets an error and clears loading. The save button checks submission/event/profile/upload state, not whether the current ID was successfully loaded. After loading product A, navigating to B, and failing to load B, A's title, price, quantity, images, and currencies remain in the form. Saving sends the mutable fields to B's ID. A first-load failure normally has an empty title and is blocked by title validation, but that does not protect the retained-state case.

Sources: `wrhseclient/src/pages/StoreSetup/ProductForm.jsx:184` (edit load), `:226` (loading cleared on failure), `:285` (payload), `:435` (button guard).

Fix direction: track the successfully loaded product ID and block edits until it matches the route; reset stale state and show a retryable load error. Apply equivalent guards when moving between create and edit routes if the component is reused.

### P4 — Invalid consignment wallet can be published but cannot be corrected in place (P2)

The form and create schema only require a nonempty supplier wallet. They accept invalid Solana addresses. IVANA constructs a `PublicKey` when creating a payment intent and rejects an invalid address, so the listing can be published and shown to buyers but checkout fails. Supplier wallet and consignment settings are locked by the product update schema, forcing deletion and recreation to correct the address.

Sources: `wrhseclient/src/pages/StoreSetup/ProductForm.jsx` (supplier nonempty check); `wrhseapi/lib/schemas.ts:325` (wallet field and consignment refinement), `:352` (restricted updates); `ivanaservertenant/lib/webthree/paymentIntent.js:142` (PublicKey validation).

Fix direction: validate the supplier address when creating a consignment listing, before publishing it. Keep checkout validation as a second boundary.

## Additional policy gap to address with category fixes

Product creation does not enforce event classification on the server against the selected categories/store areas; it accepts a null event stage even for a product classified under Events. Category moves can likewise place an existing ordinary product under Events without changing its immutable event fields. The client derives event classification only while creating a product. A buyer can therefore encounter a listing in Events that does not mint tickets. Confirm the intended distinction between event merchandise and admission tickets, then enforce or explain it consistently across creation and category reassignment.

Sources: `wrhseclient/src/pages/StoreSetup/ProductForm.jsx` (`isEventListing`); `wrhseapi/controllers/product.controller.ts` (`create`); `wrhseapi/lib/schemas.ts` (`productDataSchema`); `wrhseapi/controllers/category.controller.ts` (`update`); `wrhseapi/lib/categoryArea.ts`.

Product safeguards observed: tenant ownership, server validation of price/quantity/payment currencies, creation idempotency, immutable published listing metadata, transactional audit records, confirmation before deletion, server-priced checkout, stock checks before payment, and atomic stock decrement after payment. The restrictions on title, description, categories, event fields, and supplier details are intentional current policy, not reported here as implementation bugs.

## Applied fixes

- Product stock edits now omit unchanged quantities and use an API compare-and-set against the quantity originally loaded. A sale made while an edit form is open causes a clear conflict rather than restoring stale stock.
- Order recording now uses the authenticated, persisted checkout snapshot for its tenant. It can complete after a merchant removes a listing after payment; order and ticket details remain anchored to the already verified checkout.
- Product editing clears old state when the route ID changes, blocks saves until that ID loads successfully, and offers a retry after a load failure.
- Consignment supplier addresses are validated as 32-byte Solana public keys in both the merchant form and API. Merchants can correct a consignment wallet in the edit form.
- A new nullable `Product.areaId` keeps an uncategorised product in its intended marketplace area. Category deletion carries its area to products that lose their last category; multi-area uncategorised product creation and area changes now ask the merchant to choose an area. Existing products with no saved area retain the legacy all-area fallback until a merchant files them.
- The product-area column, foreign key, and index are in `wrhseapi/prisma/migrations/20261004100000_product_fallback_area/migration.sql`.
- Category changes now reach the parent onboarding layout. Removing the last category returns the merchant to category setup unless they had explicitly skipped it; adding a category clears a stale skip flag.
- Category creation pauses when store-area lookup fails and provides a retry.
- The API requires date and ticket stage for products filed under Events, validates event classification when creating products, and prevents category moves across the Events boundary when attached products do not match the destination.

No tests or build/type checks were run in this pass.
