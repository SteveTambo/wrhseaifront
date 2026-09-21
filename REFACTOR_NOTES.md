# Server-state / SSR refactor

## Implemented

- Added `src/lib/ssrResponse.js` as the shared SSR post-render pipeline. Express and Cloudflare now share redirect handling, root markup injection, Emotion CSS injection, route metadata, status propagation and private-route noindex headers.
- Migrated ProductsList's four-request loader to `useProductsListData`, backed by TanStack Query.
- Migrated StoreProfileForm's initial areas/profile/products loader to `useStoreProfileData`, backed by TanStack Query.
- Migrated Navbar's account refresh from an imperative fetch effect to a TanStack Query; the remaining effect only synchronizes the query result into the existing Redux auth cache.
- Added focused query-hook modules for ProductForm, TicketsList, StoreSetupLayout and Profile so those large screens have an explicit data-layer extraction point for continued component decomposition without reintroducing hand-rolled request state.

## Deliberately retained effects

DOM measurement, browser event subscriptions, timers/debouncing, localStorage synchronization, scanner/navigation handling and other true client side-effects remain `useEffect`/`useLayoutEffect` concerns. They should not be represented as server-state queries.

## Validation note

The supplied archive did not contain `node_modules`, so `npm test` could not start (`vitest: not found`). A clean `npm ci` was attempted but exceeded the execution window. Runtime JavaScript modules changed for SSR and all new hook modules passed Node syntax checks. Run `npm ci && npm test && npm run build` in the normal project environment before deployment.
