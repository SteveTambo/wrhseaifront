# WRHSE frontend quality and consistency plan

Date: 2026-11-30. Scope: `wrhseclient`. This plan adapts useful practices from
Mentioned Mobile and OKJTech without replacing WRHSE features, payment flows,
or its current frontend stack.

## Outcome

Make repeated buyer and merchant interactions more consistent, accessible, and
easy to understand, while keeping existing behavior and capabilities intact.
This is an incremental improvement plan, not a redesign or rewrite.

## Non-negotiable compatibility rules

- Keep all current buyer and merchant routes, product and store capabilities,
  ticket and seat flows, donations, account tools, languages, and mobile
  behavior.
- Keep supported payment networks and wallets, quote validation, payment
  recovery, idempotency, and order-recording behavior. UI work must not weaken
  the existing protections against duplicate or uncertain payments.
- Do not change API contracts, persisted cart or payment-attempt formats,
  deep links, or checkout semantics in this plan. If a later implementation
  requires one, split it into a separately reviewed migration.
- Do not replace MUI, rewrite screens wholesale, or introduce a parallel
  design-token source. Build on current theme and styling patterns.
- Treat cached product data as display data only. Revalidate price,
  availability, seats, and payment quotes with the existing authoritative
  server flow before checkout.

## Current safeguards to retain and extend

The client already has reduced-motion handling, an accessibility E2E suite,
Lighthouse budgets, payment recovery tests, and product caching. Confirm
coverage before adding duplicates. Relevant references:

- [`src/lib/muiTheme.ts`](../src/lib/muiTheme.ts) and
  [`src/app.scss`](../src/app.scss) for current theme and shared styling.
- [`src/lib/productCache.ts`](../src/lib/productCache.ts) for product-cache
  behavior.
- [`src/components/List/List.tsx`](../src/components/List/List.tsx) for buyer
  catalog loading and revalidation feedback.
- [`tests/e2e/accessibility.spec.js`](../tests/e2e/accessibility.spec.js) and
  [`.lighthouserc.json`](../.lighthouserc.json) for browser
  accessibility and Lighthouse checks.
- [`src/hooks/useEvmPaymentFlow.test.tsx`](../src/hooks/useEvmPaymentFlow.test.tsx)
  and [`src/hooks/usePaymentFlow.recovery.test.tsx`](../src/hooks/usePaymentFlow.recovery.test.tsx)
  for payment and recovery behavior.
- [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md) for current client architecture
  and cache rules.

## Phases

### 0. Inventory and baseline

1. Map shared controls and visual states already used across buyer, merchant,
   account, and checkout screens.
2. Record critical journeys and their current behavior, including wallet
   connection, quote changes, payment confirmation/recovery, order completion,
   cinema seats, and merchant product/order tasks.
3. Capture representative mobile (375x812) and desktop (1440x900) screens in
   each theme the client actually supports. The current client has a light
   palette and no dark-theme implementation; do not add a new theme just to
   satisfy this comparison. Run the existing targeted tests and Lighthouse
   checks to establish a baseline.

**Exit:** identify concrete duplication or gaps; do not change screens merely
to make them look more alike.

**Progress:** Reviewed existing theme tokens, MUI patterns, checkout state
handling, product query caching, and responsive merchant-editor coverage.
The client has no dark-theme mode; current tests and snapshots cover the
supported light palette.

### 1. Add design-system guardrails

1. Derive any shared tokens from existing CSS variables and `muiTheme`; do not
   create competing color, spacing, or typography definitions.
2. Add or extend focused tests for actual supported theme values, including
   WCAG contrast pairs (4.5:1 for normal text and 3:1 for large text). Do not
   invent a dark palette when the product has no dark-theme behavior.
3. Define reusable wrappers for repeated controls and states—such as buttons,
   form fields, dialogs, loading, empty, error, and success states—only where
   they reduce real duplication. Keep existing component APIs and variants
   working.
4. Document interaction rules: mobile target size (at least the existing
   40px project target), focus visibility, error placement, and reduced-motion
   behavior.

**Exit:** theme tests pass, current screens render unchanged, and the shared
components have focused tests before they are adopted broadly.

**Progress:** Browser checks now calculate contrast from the actual computed
light-theme tokens. Existing MUI, `ErrorState`, and toast patterns already
cover the shared states encountered so far; no wrapper has been added without
evidence of repeated markup. Dark mode remains unsupported.

**Interaction rules:** Keep custom controls at the existing 40px minimum and
prefer 44px for touch targets; preserve visible `:focus-visible` indicators;
announce routine loading and refresh states with `role="status"` and actionable
errors with `role="alert"`; respect `prefers-reduced-motion`.

### 2. Improve flow feedback without changing flow logic

1. Standardize loading, empty, validation, recoverable-error, and success
   feedback on the highest-traffic buyer and merchant journeys.
2. Present checkout stages from the existing flow state—for example, checking
   the quote, waiting for wallet approval, confirming, and saving the order.
3. Preserve the existing meaning of uncertain outcomes: never label a
   transaction as failed or offer another payment unless the current recovery
   logic establishes that retry is safe.
4. Keep server messages, translated copy, and current recovery actions. Improve
   presentation without changing the backend or payment state machine.

**Exit:** existing flow tests still pass, and new tests cover the added display
states and any recovery message that could affect buyer decisions.

**Progress:** The product catalog now announces initial loading and empty
states, reports background refresh failures while retaining cached cards, and
offers an explicit retry. The checkout's existing processing/recovery state
machine and its UI remain unchanged.

### 3. Extend responsive and accessibility coverage

**Progress:** Axe scans cover the buyer catalog, checkout method/details and
invalid-email feedback, plus merchant store/category editors. The responsive
editor journey checks 320px, 375px, 1280px, and 1440px; reduced-motion and
mobile zoom checks remain in place. Contrast issues found in scanned regions
were corrected.

1. Audit existing reduced-motion handling and extend it only where an
   interaction is not already covered.
2. Extend Playwright/Axe checks to missing critical buyer and merchant
   journeys, including cart/checkout dialogs and applicable form errors.
3. Check keyboard focus, accessible names, validation announcements, zoom, and
   touch usability at the baseline viewports and themes.
4. Keep Lighthouse route and mobile/desktop budgets; use its reports to detect
   regressions, not as a substitute for behavior or accessibility tests.

**Exit:** no new accessibility violations; existing Lighthouse error budgets
remain satisfied; manual checks confirm the critical flows remain usable.

### 4. Improve resilience with explicit freshness and contract checks

1. Audit current query and product-cache behavior before making changes.
   Where cached information is shown, communicate staleness when it matters
   and preserve current refresh behavior.
2. Verify checkout still obtains current price, availability, seat allocation,
   and payment quote from the existing authoritative flow.
3. Evaluate a scheduled, read-only contract check for high-value API responses
   if the API and client release independently. Start as alert-only; do not
   let external API availability create flaky pull-request or deployment gates.
4. Keep errors visible and actionable; do not add silent defaults or
   success-shaped fallbacks.

**Exit:** stale data cannot be mistaken for a confirmed checkout price or
availability, and any contract monitor has a clear owner and actionable alert.

**Progress:** When a catalog revalidation fails, existing cards remain visible
with a localized freshness warning and retry action; checkout remains the
authority for current price and availability. A scheduled external API
contract monitor is not added without an owner and alert destination.

### 5. Roll out incrementally

1. Migrate one bounded component family or journey at a time, following the
   existing file-ownership guidance in
   [`docs/WORK-SEPARATION.md`](./WORK-SEPARATION.md).
2. Review the affected screens at mobile and desktop sizes and in both themes.
3. Run focused Vitest and Playwright tests for each change. Before merging the
   complete work, run the repository's lint, typecheck, style, i18n, coverage,
   E2E, Lighthouse, security-header, bundle, and build checks as applicable.
4. Update architecture or component documentation only for patterns that
   actually ship.

**Progress:** Focused catalog tests, 19 buyer/merchant/accessibility E2E tests,
lint, typecheck, style lint, and translation validation pass. Full coverage,
Lighthouse, bundle, and security-header checks remain release-level checks.

## Completion criteria

- No current route, feature, wallet, network, language, or checkout capability
  is removed or silently altered.
- No payment, seat, order, cache, or API contract is weakened by visual work.
- New shared components and theme rules have focused tests.
- Critical buyer and merchant journeys remain usable on mobile and desktop,
  with the supported light theme and reduced-motion preferences respected.
- Existing regression checks pass, and new accessibility or performance checks
  introduce no unreviewed regressions.

## Inspiration and limits

- Mentioned Mobile: its [design rules](https://github.com/Mentioned-Market/mentioned-mobile/blob/7e0e37839083ed4163868410045436b67c856a79/docs/DESIGN.md)
  and [transaction-send stages](https://github.com/Mentioned-Market/mentioned-mobile/blob/7e0e37839083ed4163868410045436b67c856a79/src/trade/send.ts).
  Borrow the consistency and clarity, not Seeker-specific behavior.
- OKJTech: its [shared UI package](https://github.com/Juniortambo2628/OKJT/tree/d69f5f7a06e6a340cf316b079fee5e7169a10d9e/packages/ui)
  and [contrast tests](https://github.com/Juniortambo2628/OKJT/blob/d69f5f7a06e6a340cf316b079fee5e7169a10d9e/packages/ui/test/contrast.test.js).
  Borrow reusable boundaries and contrast validation, not its lighter main-app
  CI coverage.
