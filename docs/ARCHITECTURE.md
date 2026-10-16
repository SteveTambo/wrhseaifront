# Client architecture notes

## Checkout and payment flows

The cart composes presentation, checkout state, delivery details, document
generation, and chain actions from `src/components/Cart/`. Cart-facing payment
hooks keep their shared return contract in `src/hooks/payment/types.ts` so the
Solana and EVM implementations can be selected without changing cart callers.
Pure checkout fingerprint and payment-attempt helpers live in
`src/lib/checkout/`; payment-intent, scan, and order-recording concerns live in
`src/hooks/payment/`. Keep wallet confirmation and order-recording retries
covered by the focused payment tests when moving code between these modules.

## Merchant pages

Merchant pages should keep route-level composition small and move domain state
into focused hooks. Draft forms use reducers so updates and resets stay
centralized. Presentation sections receive their current values and callbacks;
the page owns save and publish sequencing, while persistence helpers receive
their dependencies from the page.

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

Ticket filtering and ticket actions are separate hooks. Product editing keeps
draft state and creation idempotency isolated; submission validation and
payload construction are pure helpers. Product list actions stay separate from
the tab and list presentation. Store-profile persistence, area validation, and
publication callbacks are isolated in `storeProfileActions.js`, with their
dependencies passed from the page. Messaging separates its conversation actions,
thread, list, composer, and shared primitives so message polling and send
recovery remain visible and testable.

## Navbar and server rendering

Navbar state and effects stay in the route-level component where ordering
matters. Scroll measurement is isolated in `useNavbarScroll`; mobile navigation,
desktop links, account actions, wallet button, and action controls are
presentation components. Preserve the persisted-state hydration gate: server
render and the first browser render must show the same cart count, account
state, and wallet label. Verify changes with the navbar and route hydration
tests.
