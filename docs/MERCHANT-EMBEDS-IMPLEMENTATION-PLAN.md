# Merchant storefront and product embeds: implementation plan

## Goal

Let a merchant display their WRHSE storefront or an individual product on a
website they control, using a copyable, responsive iframe snippet. Keep WRHSE's
normal storefront pages non-frameable and allow embeds only from verified
merchant website origins.

The first implementation is in place across this repository and the adjacent
`wrhseapi` repository. The additive API migration has not been applied and
neither repository has been deployed for this feature.

## Current implementation status

- Public storefront and product embeds only; private listings and share-token
  embeds are excluded.
- API origin registration, DNS TXT verification, and public eligibility policy
  are implemented in `wrhseapi`. Its migration must be applied before rollout.
- Dedicated Worker-rendered pages, verified-origin response headers, merchant
  controls, iframe snippets, and a development-only mock preview are
  implemented here.
- Focused API and frontend tests, frontend typecheck, translation validation,
  security-header checks, production build, Worker compilation, and mock
  preview pass. Live-origin browser verification remains before deployment.

## Codebase findings

- The storefront is a React/Vite app with a shared client and SSR route table.
  Public store pages are `/store/:tenantSlug` and
  `/store/private/:shareToken`; product pages are `/product/:id` with the
  existing `store` query parameter for private-store access.
- The normal application shell in `src/routesConfig.tsx` includes the navbar,
  footer, assistant, map and other global UI. Store and product pages compose
  their own data and presentation in `src/pages/Store/` and
  `src/pages/Product/`.
- `scripts/prerender.mjs` generates static pages for public stores and
  products. Cloudflare serves those files without entering `worker/index.js`.
  Unknown paths are rendered by the Worker using `src/serverRoutesConfig.tsx`
  and `src/lib/ssrResponse.js`.
- The Worker and Express SSR server apply the shared policy in
  `src/lib/securityHeaders.js`; `public/_headers` supplies the matching policy
  for static pages. Both currently set `X-Frame-Options: DENY` and
  `frame-ancestors 'none'`. `scripts/check-security-headers.mjs` checks that
  the default policies stay synchronized.
- Store profile URLs and QR codes are already composed by
  `src/pages/StoreSetup/`; the API contract and client wrapper are in
  `src/api/storeProfileApi.ts`. Marketplace reads and their response schemas
  are in `src/api/marketplaceApi.ts`.
- `docs/ARCHITECTURE.md` and `docs/CODE-SPEC.md` describe the route/render
  pipeline and merchant/store boundaries. `docs/WORK-SEPARATION.md` requires
  additive API changes to land before client UI that depends on them.

## Proposed product contract

1. Merchants register one or more exact HTTPS origins for their store in the
   merchant workspace. A domain must be verified before it can frame content.
   The initial design should cap the number of origins per store and reject
   wildcard origins, credentials, paths, query strings, fragments, non-HTTPS
   origins and non-default ports.
2. Provide separate copyable snippets for a store and a product. A generated
   snippet uses a dedicated WRHSE embed URL, an accessible iframe title,
   responsive width, a sensible minimum height and lazy loading.
3. Public embeds are available only for approved, currently public stores and
   eligible public products. An embed must not bypass marketplace visibility,
   availability, country or listing rules.
4. Private stores/products retain their existing share-token access model.
   A private embed, if enabled, uses that existing secret link and is
   `noindex` and `private, no-store`; it does not create a public lookup path.
   Warn merchants that anyone receiving a private embed snippet can use its
   share token.
5. Initial embeds provide storefront browsing and product detail presentation.
   A purchase action navigates the top-level browser to the normal WRHSE store
   or product page for checkout. Do not depend on third-party iframe storage,
   cookies, wallet popups or payment-provider behavior for the first release.
   Revisit an in-frame cart/checkout only after a separate browser and wallet
   compatibility review.
6. Embeds are web-only. They do not change the Android app or the behavior of
   existing `/store/*` and `/product/*` links.

## Security and delivery design

### Domain ownership and API contract

- In `wrhseapi`, add an additive, store-scoped embed-origin record and
  authenticated owner operations to create a challenge, verify an origin and
  remove it. Bind each origin to the authenticated store owner on the server;
  never accept a tenant identifier as proof of ownership.
- Verify control with a short-lived, random DNS TXT challenge under the
  submitted hostname. Require an exact normalized HTTPS origin and compare
  hostnames exactly. Do not fetch merchant-provided URLs from the API or
  Worker; this avoids turning verification into an SSRF-capable URL fetch.
- Add a read endpoint for the server-rendered embed route to resolve the
  current allowed origins and listing eligibility. Return only the minimum
  policy data needed for the response header. The API must check store status,
  product membership, private share-token validity and current visibility;
  it must not expose owner/session details.
- Document the new API contract/OpenAPI surface and keep existing marketplace
  response shapes backward compatible. Apply the API migration and deploy the
  API before the storefront depends on the new endpoints.

### Dedicated embed rendering

- Add dedicated routes, for example `/embed/store/:tenantSlug` and
  `/embed/product/:id`, plus private equivalents only if the existing
  share-token flow can be preserved without exposing private data. Do not add
  an `embed=1` switch to normal URLs: static prerendered pages must remain
  protected by the global deny-framing headers.
- Render these paths through the Worker, not as prerendered HTML. Use an
  embed-specific shell with no marketplace navbar, footer, assistant, map or
  merchant-only controls. Reuse existing public store/product data and
  presentation components where practical instead of duplicating catalog
  rules.
- Resolve the allowed origins server-side for each embed request and apply
  them as exact origins in the response's CSP `frame-ancestors`. Do not infer
  permission from `Referer`, `Origin`, query parameters or a caller-provided
  list. If the policy cannot be resolved, fail closed with no allowed
  ancestors.
- Keep `X-Frame-Options: DENY` and `frame-ancestors 'none'` on all normal
  pages. Remove/override `X-Frame-Options` only for an authorized embed
  response, since it cannot express an origin allowlist. Keep `frame-src`
  unchanged; it controls frames WRHSE loads, not who may embed WRHSE.
- Make the route-specific header behavior explicit in the shared header/SSR
  pipeline for both Cloudflare Worker and Express. Keep `public/_headers`
  strict for static pages, and extend `npm run check:security-headers` and
  response tests to guard the default plus embed-specific behavior.
- Do not publicly cache responses with private share tokens. Start with
  conservative caching for public embeds too; only add edge caching after
  policy changes and origin revocation can reliably invalidate cached headers.

### Merchant controls and snippets

- Add an **Embeds** section to the store profile/workspace, separate from the
  existing profile-save form. It lists verified and pending origins, supports
  add/verify/remove, clearly shows verification instructions and reports
  failures instead of treating them as success.
- Show the store snippet there and provide a per-product **Embed** action in
  the product workspace. Do not show usable public snippets for stores or
  products that are not eligible. Explain when the available snippet is a
  private share link.
- Use the existing localization, toast/error and merchant-panel patterns.
  Clipboard failures must have visible feedback. Keep domain-management state
  and API calls in focused modules/hooks rather than expanding the profile
  component's save flow.

## Implementation sequence

### Phase 0 — Confirm the contract (defined; live routing check pending)

1. Confirm with Commerce/API owners the store eligibility rules, whether
   private embeds are in the first release, an origin-count limit and the DNS
   challenge format/expiry.
2. Verify in Cloudflare that the chosen `/embed/*` paths are not shadowed by
   static assets or a redirect and will reach the Worker. Keep routes absent
   from the sitemap and prerender output.
3. Agree that the first release is catalog/product display with checkout
   handed to the top-level WRHSE page.

### Phase 1 — API origin management and policy (implemented; migration pending)

1. Add the additive database model/migration, owner-authenticated management
   routes and DNS TXT verification in `wrhseapi`.
2. Add a read-only server-use policy endpoint that reports verified origins
   and eligibility without leaking sensitive store data.
3. Add API tests for tenant isolation, challenge expiry/replay, normalization,
   unsupported origins, revocation, private-token behavior and publication
   state changes. Update OpenAPI and generated client contracts as required.
4. Deploy the API first; keep embed UI hidden until this contract is live.

### Phase 2 — Isolated embed routes and response policy (implemented)

1. Add embed routes to the shared client/server route configuration and an
   embed-only shell. Keep normal route behavior unchanged.
2. Reuse the existing store/product fetch and catalog rules; implement the
   top-level checkout handoff and private-link handling if included.
3. Add server-side policy resolution and exact-origin CSP construction. Make
   Worker and Express responses fail closed when policy lookup fails, and
   ensure secret routes remain noindex/no-store.
4. Extend header synchronization checks and tests for static pages, ordinary
   SSR routes, authorized embed origins, unverified origins, empty origins,
   API failure and private embeds.

### Phase 3 — Merchant management and embed code (implemented)

1. Add the Embeds section and focused API client/hooks for managing origins.
2. Add copyable store and product snippets, eligibility states, accessible
   instructions and visible error/success feedback.
3. Add English translations and complete all supported locale dictionaries;
   run `npm run check:i18n`.
4. Test keyboard operation, narrow viewports, clipped/long domains, clipboard
   denial and stale listing eligibility.

### Phase 4 — End-to-end verification and rollout (pending)

1. Add browser coverage that hosts the iframe on a controlled test origin and
   checks allowed vs. denied origins using actual response headers.
2. Verify store browsing, product details, country filtering, unavailable
   products, top-level checkout handoff, responsive sizing and private-token
   cache/noindex behavior as applicable.
3. Confirm normal pages still return `X-Frame-Options: DENY` and
   `frame-ancestors 'none'`; verify no ordinary route or static prerender can
   be framed.
4. Run focused API and storefront tests, then the storefront lint, typecheck,
   i18n, security-header and production build/deploy gates.
5. Pilot with one merchant-owned verified origin. Confirm that removing or
   un-verifying it prevents new embed responses from authorizing that origin.
   Monitor Worker/API errors and roll back by disabling embed policy/snippet
   availability, without weakening the global headers.

## Acceptance criteria

- A merchant can verify and revoke an exact HTTPS origin, then copy valid
  store and product iframe snippets from the workspace.
- Verified origins can frame only the eligible corresponding embed content;
  arbitrary, unverified and revoked origins cannot.
- Normal public pages, private pages and prerendered pages retain their
  existing frame protections and visibility rules.
- Private links, when supported, remain secret, unindexed and uncached, and
  do not become enumerable through a policy endpoint.
- An embed can browse its store/product on desktop and mobile and move the
  buyer to WRHSE's top-level checkout without relying on third-party storage
  or iframe wallet behavior.
- API outages, malformed origins, stale eligibility and denied browser storage
  produce a safe failure with visible merchant/buyer feedback; none silently
  broadens the frame policy.

## Out of scope for the first release

- Arbitrary merchant HTML/JavaScript widgets or script tags.
- Embedding WRHSE account, merchant, payment, ticket-collection or admin pages.
- Cross-origin `postMessage` APIs, dynamic iframe auto-height, analytics pixels
  or custom widget styling beyond documented sizing.
- Inline wallet/payment flows in third-party frames.
- Wildcard domains, arbitrary `frame-ancestors`, or relaxing the global
  site-wide frame policy.
