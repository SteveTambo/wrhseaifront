# Frontend maintenance changes

The existing merchant API domain boundaries and Zod schemas provided a sound starting point. The main gaps were untyped mutation arguments, inconsistent environment access, browser-side third-party country lookup, and duplicated modal behavior. ProductForm and ProductsList warnings came from programmatic submissions, a raw DOM click, and resolving a deferred request outside React's test synchronization.

## API contracts

The store facade, client, catalog, orders, tickets, analytics and tenant modules now use TypeScript, alongside auth, account, tenant configuration and support. `src/api/requestTypes.ts` defines creation, restricted live-update, pagination, filter and purchase/donation inputs. Compile-only negative checks protect the important request restrictions. Existing session-expiry handling, cookie authentication and scan/idempotency behavior remain in place. Catalog and order/ticket responses use their existing parsers where normalized response types are exposed.

TypeScript checks all API `.ts` files; coverage includes TypeScript source. Most React views remain JSX, so typed API contracts do not yet provide full static checking of those callers.

## Environment and country

All frontend environment reads now pass through `src/config.js`. The browser requests `/api/country` on the configured public site. The Worker reads Cloudflare's trusted `request.cf.country`, returns no IP address, and sends `private, no-store`. An unknown country or unavailable endpoint retains the existing Kenya fallback without caching a failed lookup. Successful lookups still share an in-flight request and use the 24-hour browser cache. Native clients can call the public endpoint using CORS.

The Worker change must be deployed with the frontend to activate country detection. Local/self-hosted environments without Cloudflare metadata use the fallback.

## Dialogs and component boundaries

`SharedDialog` owns MUI focus trapping/restoration, Escape, backdrop and Android-back handling. Confirmations, reports, wallet selection, the ticket scanner, area-removal warnings, new-cart confirmation, installation instructions and account deletion use it. Busy dialogs consume Android back without closing. Existing MUI payment dialogs remain MUI dialogs. The assistant stays a nonmodal dock so shoppers can continue interacting with the page while chatting.

Extracted components include WalletDialog, ProfileSkeleton, DeleteAccountDialog, ProductFlags, ProductFormIcons, TicketRow, Reveal and WalletWalkthrough. Profile avatar helpers are separate as well. Parent components retain request and navigation ownership. Existing `useAsyncAction` and controlled form state were retained; introducing React Hook Form during these structural changes would add a second validation migration without a demonstrated need.

## Design checks

`src/styles/_tokens.scss` now includes spacing, typography, radius, shadow and z-index scales. `_breakpoints.scss` provides named `up` and `down` mixins; unknown names fail Sass compilation. The confirmation dialog uses shared tokens and a breakpoint mixin.

Run `npm run lint:styles` to reject new hard-coded SCSS colors. Tokens are exempt. The baseline records existing color declarations by source content and occurrence count, allowing legacy styles without allowing extra copies. Add new colors to the token file; baseline regeneration is an explicit maintenance operation requiring diff review. CI and the deployment script run this check.

## Verification

Run `npm run lint`, `npm run typecheck`, `npm run lint:styles`, `npm run test:coverage`, `npm run build:client`, `npm run build:server`, `npm run check:bundle`, and `npm run audit:ci` for the relevant checks. The dependency audit retains the repository's existing advisory exceptions; this work does not upgrade the Solana or Vite/Vitest dependency families.
