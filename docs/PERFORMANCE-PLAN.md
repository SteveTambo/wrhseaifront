# Lighthouse performance plan

Written 2026-10-18 from the 28-audit local run (`npm run lighthouse:ci`, simulated
throttling). Live dashboard: https://claude.ai/artifact/4VxhBfhR4zAVgGkSiCzCTS

## Findings that drive the plan

| Finding                                         | Evidence                                                                                                                                                               |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First Contentful Paint is slow on every route   | 3.0–3.9 s on all 28 audits, median 3.2 s, even on `/terms` and `/eula`                                                                                                 |
| Shared JavaScript is oversized                  | Lighthouse flags 164–177 KiB unused on every route: `vendor-mui` 108 KiB (79 unused), `index` 131 KiB (60 unused), `vendor-react` 76 KiB (34 unused) on the store page |
| LCP over 4 s on 18 of 28 audits                 | Worst: store 6.0 s, home 5.9 s mobile, cinema 5.5 s, product 4.8 s                                                                                                     |
| Home is the weakest content page                | Desktop 36, mobile 63, 540 ms blocking time                                                                                                                            |
| Product and What-is-IVANA block the main thread | 333–414 ms total blocking time                                                                                                                                         |
| Privacy and store desktop blocking spikes       | 2.8 s and 1.6 s versus 0.1–0.8 s in earlier runs; probably noise                                                                                                       |

Accessibility (0.96–1.00), best practices (0.96–1.00), SEO (1.00) and CLS (at
most 0.055) are already fine. Observed LCP in the same run was 0.3–1.9 s, so
these are modeled numbers: rank work by them, do not read them as user timings.

## Constraints

- The hackathon freeze applies: only changes that improve and cannot break the
  current payment, hydration or merchant flows. Every step below is
  independently revertible and ships alone.
- Keep the SSR route table out of the client graph and keep the explainers
  route-split (ARCHITECTURE.md). No shared manual chunk that preloads their
  code or styles on unrelated pages.
- Performance and LCP stay warnings until production-like network runs establish
  stable, user-relevant targets.
- Neon budget: nothing here adds polling or API calls.

## Method for every step

1. Build, then record chunk sizes (`npm run build:client`, `npm run check:bundle`).
2. Run `npm run lighthouse:ci` and compare FCP, LCP, TBT and unused JS against
   the table above. Run twice; discard a step's gain if it is inside the
   run-to-run spread (about ±5 points).
3. `npm run lint`, `typecheck`, `npm test`, `check:bundle`.
4. Commit and push to `main` one step at a time; confirm on the live site.

## Phase 0: Measure what is in the shared chunks (no behavior change)

Goal: replace the guesses with a list.

- Add a one-off bundle report (for example `rollup-plugin-visualizer`, run only
  with an env flag, not in CI or the deploy build) and list the modules in
  `index`, `vendor-mui` and `vendor-react` that every route loads.
- Record what the first paint actually waits on for `/login` (the lightest
  page): render-blocking requests, chunk waterfall and the stylesheet chain
  from the Lighthouse report.
- Output: a table of module, size and the route that really needs it. Do not
  start Phase 1 without it.

## Phase 1: Shrink the shared JavaScript (highest value, all 14 routes)

1. **MUI imports.** 67 files import from the `@mui/material` barrel and 114
   files touch MUI. Switch to path imports (`@mui/material/Button`, as three
   files already do) in the shell and the routes every visitor loads first:
   `main.tsx` (theme provider), navbar, footer, cart drawer, toast. Re-measure
   `vendor-mui` after each batch. The 79 KiB unused in that chunk is the target.
2. **Stop shipping MUI on pages that barely use it.** For routes where MUI is
   one or two components (auth, legal, contact), replace those components with
   the project's own markup only if the visual output is identical; otherwise
   leave them.
3. **Entry chunk.** Move anything in `main.tsx` that is not needed for first
   render behind a dynamic import or `requestIdleCallback`: error tracking
   already is; check `restoreHandedOffCart`, native setup and the session-expiry
   wiring for work that can wait until after paint.
4. **React vendor chunk.** 34 KiB unused is mostly react-router features. Confirm
   nothing in `routesConfig.tsx` pulls the data-router extras it does not use
   before changing anything.

Expected effect: lower FCP on every route and a smaller TBT. Success is median
FCP under 2.6 s and unused JavaScript under 120 KiB per route.

## Phase 2: Home page

- Desktop score 36, mobile 63, LCP 5.5–5.9 s, 540 ms blocking.
- `main.tsx` already prefetches the advertising carousel on `/`. Check that the
  slider's first image is the LCP element, is eager and high priority, and has a
  responsive `srcset` (the same treatment the product hero got).
- Defer below-the-fold sections (featured product shelves, area tiles, contact)
  until they are near the viewport, and make sure the placeholder reserves their
  height so CLS stays at 0.
- Success: desktop at least 55, mobile at least 75, LCP under 4 s.

## Phase 3: Store and product LCP

- Store LCP is a category image on mobile and a product-card image on desktop;
  product is its hero. Verify the first category artwork, store logo and product
  hero are eager, `fetchpriority="high"` and sized from `cloudinarySrcSet`.
- Cut work done before the first catalog paint: avoid mounting filter,
  sub-category and footer code until after the first products render.
- Success: store LCP under 4.5 s, product under 4 s.

## Phase 4: Long tasks on explainers and product

- `/what-is-ivana`, `/product/9001` and the home page have 330–540 ms of
  blocking. Use the Lighthouse bootup-time and main-thread breakdown from
  Phase 0 to name the scripts, then lazy-load the illustration modules or
  heavy hooks they own.
- Success: total blocking time under 200 ms on those routes.

## Phase 5: Verify and lock in

- Rerun `/privacy` and the store on desktop three times. If the 1.6–2.8 s
  blocking time reproduces, treat it as a real regression and bisect against the
  last green run; if it does not, record it as noise.
- Re-run the Lighthouse dashboard export and update this file with the new
  figures. Keep performance and LCP as warnings; consider a budget on unused
  JavaScript only after several stable runs.
- Record the rule behind each change in ARCHITECTURE.md (for example "import MUI
  by path in the shell") and regenerate CODEDOCS.

## Order and sizing

| Phase                   | Effort       | Risk                           | Affects                   |
| ----------------------- | ------------ | ------------------------------ | ------------------------- |
| 0 Measure               | small        | none                           | planning only             |
| 1 Shared JavaScript     | medium       | low–medium, many files touched | all routes                |
| 2 Home                  | medium       | low                            | home                      |
| 3 Store and product LCP | small–medium | low                            | store, product            |
| 4 Long tasks            | medium       | low                            | explainers, product, home |
| 5 Verify                | small        | none                           | all                       |

Do Phase 0 then Phase 1 first; the later phases are re-ranked from the Phase 1
results.

## Not in scope

Visual regression, Storybook, parallel CI and the iPhone Safari checks stay with
their current owners. Real-network Lighthouse runs against production need a
separate setup and are not planned here.

## Progress

### Phase 0 findings (2026-10-18)

- Eager JavaScript (what every page loads before it can render) was 1006 KiB
  raw, 324 KiB gzipped: `vendor-mui` 351, `index` 394, `vendor-react` 233,
  `vendor-polyfills` 29.
- Cause: the `vendor-mui` manual chunk forced every MUI component any route
  uses (Autocomplete, Slider, Tabs, Tooltip, Select, Chip, Pagination, Popover)
  into one chunk that the entry imports statically. A visitor to `/terms` paid
  for the merchant dashboard's Autocomplete.
- Also in the entry: `i18next`, `zod` (v4 classic with JSON-schema support,
  used by ten API modules), `axios`, `immer`, `@tanstack/query-core`,
  `@capacitor/core`. These are shared by design; `zod` is the one large
  candidate (`zod/mini`) but touches ten files, so it is deferred.

### Phase 1 step 1: remove the `vendor-mui` manual chunk (done)

Rollup now splits MUI by route. Eager JavaScript is 780 KiB raw, 259 KiB
gzipped (-226 KiB raw, -65 KiB gzipped). Total JS rose slightly (it was at the 3.81 MB limit)
because shared components now live in shared route chunks, so the total budget
was raised to 3.85 MB.

Lighthouse (same fixtures, one run each, so treat 5 points as noise):

| Route group                      | Desktop before to after | Mobile before to after |
| -------------------------------- | ----------------------- | ---------------------- |
| What-is, agentic, contact, legal | 53–58 to 61–63          | 77–81 to 81–86         |
| Store                            | 28 to 46                | 69 to 64               |
| Product                          | 46 to 48                | 66 to 74               |
| Home                             | 36 to 36                | 63 to 67               |
| Login / signup                   | 54–55 to 47–54          | 76–79 to 52–76         |

Login mobile had a 1.9 s observed-LCP outlier; rerun before reading anything
into it. Home and store LCP are still over 5 s: that is Phase 2 and 3 work.

### Phase 2 step 1: hold back the off-screen hero photos (done)

The home slider's slides 2 to 5 are lazy images, but they sit 1 to 4 screen
widths to the right, inside the browser's lazy-load distance, so all five hero
photos (about 800 KB on a phone) were fetched alongside the first photo and the
page's scripts. Slides 2 to 5 now use `content-visibility: hidden` until the
slider is armed: 2.5 s after load, or the first arrow tap. A Chromium check
showed `hero-1` fetched with the page and the other four 2.5 s later.

Lighthouse, home: modeled LCP 5.6 to 4.5 s desktop and 6.3 to 4.3 s mobile;
desktop score 36 to 54. Mobile score moved 67 to 58 on one run despite the
faster LCP, so it is noise until a repeat run says otherwise.

### Phase 3 step 1: load the donation checkout on first tap (done)

The store page imported `Donate` statically, which pulled the whole donation
checkout (payment hooks, scan step, MUI Select, Autocomplete, Popper, TextField,
Checkbox, delivery-location and payment-intent code, about 40 chunks) into the
store route for a button most visitors never tap. `DonateLauncher` now renders
the same `donateTrigger` button and imports the checkout on tap, hover or
focus; `Donate` takes `autoOpen` so it opens as it mounts. The two buttons
share markup, so nothing shifts when one replaces the other.

Lighthouse, store: mobile 58 to 74, desktop 48 to 53; modeled LCP 6.4 to 5.4 s
mobile and 6.7 to 5.9 s desktop. Home, same run: mobile 81 (LCP 3.7 s), desktop
56 (LCP 4.5 s).

Still open: store and product LCP over 4.5 s, 330 to 540 ms of blocking time on
product and the explainers, and the `zod` shrink (see Phase 0).

### Phase 1 step 2: mount the chat launcher and newsletter prompt after idle (done)

`NewsletterDialog` and `AssistantWidget` are not part of first paint, but the
layout imported both statically. `LayoutShell` now wraps lazy imports of both in
`IdleMount`, which renders nothing until `requestIdleCallback` fires (2 s
timeout). Server render and first client render both output nothing, so
hydration is unchanged. The newsletter's 20 s timer now starts a moment later.

Entry chunk: 582.7 to 561.3 KiB raw, 194.8 to 187.6 KiB gzipped. Two chunks
load on idle (`AssistantWidget` 12.9 KiB, `NewsletterDialog` 4.1 KiB). The
remaining entry weight, from a hidden-sourcemap attribution: `zod` 92 KiB,
`react-i18next` 61, `axios` 52, `@mui/material` 50, `i18next` 44,
`@tanstack/query-core` 35. Barrel imports of `@mui/material` do not affect the
production bundle (Rollup tree-shakes them), so the path-import item in Phase 1
is dropped; `zod/mini` is the one large remaining entry candidate.

### Zod Mini migration (2026-10-20)

All 11 client schema modules now import `zod/mini`. Runtime validation keeps
the prior object passthrough, coercion, nullable, trimming, URL, date-time,
integer, range and transform behavior using Mini's functional checks. The
production entry is 497.7 KiB raw / 170.1 KiB gzipped, down from 561.3 / 187.6
KiB (-63.5 KiB raw, -17.5 KiB gzip, or 11.3% / 9.3%). The initial 92 KiB
attribution was the Zod module tree, not the realized entry reduction. The
conversion typechecks and the six focused marketplace, store, product-review
and payment suites pass (29 tests).

### Local CI and Lighthouse refresh (2026-10-20)

The local CI gates pass: lint, whole-repo Prettier, Stylelint, translation
validation, typecheck, suppression/file-size/complexity baselines, both builds,
security headers, bundle size, unit coverage, E2E, Lighthouse and dependency
audit. E2E now includes screenshot baselines for home, cart, wallet picker and
the desktop store editor. The deploy-only catalog-generation check was not part
of GitHub Actions and reports that sitemap/prerender were not run in this
frontend-only CI pass.

The 28-route Lighthouse run used the deterministic local API and simulated
throttling. Observed LCP was 0.2–1.5 s while modeled LCP was above 4 s on many
routes, so these are lab comparisons, not production-user timings. Current
desktop measurements: home performance 54, LCP 5.17 s, TBT 222 ms; product 54,
LCP 4.48 s, TBT 226 ms; What-is-IVANA 58, LCP 3.70 s, TBT 189 ms; store 58,
LCP 4.77 s, TBT 150 ms. Home remains just below its 55 target; product remains
slightly above the 200 ms TBT target.

The bootup-time report names `vendor-react` (React, React DOM and React Router)
and the shared entry as the largest script evaluation sources. The entry took
154–198 ms of scripting on product and What-is-IVANA; `vendor-react` took
397–480 ms on those routes. The What-is-IVANA document accounted for 1.9 s of
total bootup attribution but only 8 ms of scripting, so it is not a JavaScript
long task. This rules out the old 330–540 ms TBT values in this run; product is
near the threshold, not in the prior range.

Three desktop repeats found privacy TBT 266–373 ms and store TBT 318–510 ms.
Neither repeated the prior 1.6–2.8 s spike; treat that spike as lab noise. Store
simulated LCP ranged 4.82–5.45 s and privacy 4.27–4.48 s. Keep both budgets as
warnings while simulated and observed LCP remain far apart. Do not change the
store data waterfall without a profile that separates request wait from render
work.

The store request trace shows product, store and category requests starting
together at about 347–352 ms after navigation; they are not a serial
store-then-categories waterfall in this fixture. The LCP product image starts
at 374 ms, after the catalog response and render, and Lighthouse marks it as
not discoverable in the initial document despite its eager/high-priority image
attributes. Its LCP breakdown attributes 370 ms to resource-load delay and 60 ms
to render delay. Product has the same 372 ms resource-load delay and is also not
discoverable in the initial HTML. SSR seeding could enable earlier discovery,
but these traces show a few hundred milliseconds of delay under the fixture;
that is insufficient evidence to add the hydration and payment risk during the
freeze. Home's LCP candidate in the desktop trace is the first featured-shelf
description at y=860, not the slider image; the first shelf remains within the
940 px test viewport.

### Final targeted rerun (2026-10-20)

Below-fold home shelves, area tiles and contact now mount through an idle-loaded
chunk. A public store's first catalog response is schema-validated and seeds the
first-page query while the browser prefetch is fresh. The user-facing store and
product queries continue to revalidate normally. Targeted Lighthouse checks
after these changes still miss the goals: home desktop score 40 and modeled LCP
5.59 s (mobile 82, 3.65 s); product desktop modeled LCP 4.68 s (mobile 4.53 s);
store desktop 4.71 s (mobile 7.82 s). Observed LCP was 0.31–1.06 s except store
mobile at 4.76 s, showing substantial lab variance. These are one-run checks,
not a stable three-run median; home score and store/product LCP remain open.

### Remaining safe items reviewed (2026-10-22)

No code changed. The two open Phase 1 items were checked and closed:

- **`main.tsx` deferral.** `initErrorTracking` and the service worker are
  already deferred. `restoreHandedOffCart` must run before the first render
  (it restores a cart carried into a wallet browser), and `onSessionEnded` is
  a single listener. `initNative` is a no-op on the web, but `lib/native` is
  also imported by the navbar, footer, query client and wallet hooks, so
  loading it dynamically would not take the seven `@capacitor/*` plugin
  wrappers out of the entry; the plugins' web code is already lazy. The
  possible saving is a few KiB against risk to the APK's splash and inset
  start-up, so it is dropped during the freeze.
- **Data-router extras in `vendor-react`.** `App.jsx` uses
  `createBrowserRouter`, and `UnsavedChangesGuard` (`useBlocker`) and
  `RouteError` (`useRouteError`) need a data router. Moving to the plain
  `BrowserRouter` would break both, so the item is dropped.

Local build: JS 4.40 MB total, largest chunk 495.6 KB, main stylesheet 17.5 KB
gzipped; `check:bundle` passes. A fresh `npm run lighthouse:ci` run reached
`/signup` before Chrome failed to start for `/product/9001` (connection timeout
to the debugging port), so no new stable three-run medians exist. Partial
simulated LCP: cinema 4.9 s, login 4.3 to 4.4 s, signup 4.1 to 4.2 s, all
warnings, with observed LCP at 0.4 to 0.9 s.

Still open and not safe to do under the freeze: SSR seeding for earlier LCP
image discovery on store and product. Phase 5's stable medians need a clean
three-run Lighthouse pass on a quiet machine.

### Three-run medians (2026-10-22)

`npm run lighthouse:ci` settings (local build, deterministic mock API, simulated
throttling), five routes, three runs per profile, median reported. Taken after
the audit fixes and before any further performance change.

| Route (profile)       | Score | FCP    | Modeled LCP | TBT    | Unused JS |
| --------------------- | ----- | ------ | ----------- | ------ | --------- |
| Home (desktop)        | 45    | 2.82 s | 4.86 s      | 386 ms | 97 KiB    |
| Home (mobile)         | 81    | 2.97 s | 3.71 s      | 178 ms | 97 KiB    |
| Store (desktop)       | 50    | 2.90 s | 4.84 s      | 271 ms | 96 KiB    |
| Store (mobile)        | 75    | 2.91 s | 4.84 s      | 179 ms | 96 KiB    |
| Product (desktop)     | 45    | 2.91 s | 4.71 s      | 380 ms | 98 KiB    |
| Product (mobile)      | 73    | 3.04 s | 4.56 s      | 303 ms | 98 KiB    |
| What-is-IVANA (desk.) | 54    | 3.04 s | 3.96 s      | 240 ms | 99 KiB    |
| What-is-IVANA (mob.)  | 76    | 3.19 s | 4.11 s      | 237 ms | 99 KiB    |
| Privacy (desktop)     | 52    | 2.97 s | 4.34 s      | 261 ms | 99 KiB    |
| Privacy (mobile)      | 73    | 3.11 s | 4.49 s      | 263 ms | 99 KiB    |

Against the success criteria:

- Unused JavaScript under 120 KiB per route: met (96 to 99 KiB).
- Median FCP under 2.6 s: not met (2.8 to 3.2 s).
- Home mobile at least 75 with LCP under 4 s: met (81, 3.71 s). Home desktop at
  least 55 with LCP under 4 s: not met (45, 4.86 s).
- Store LCP under 4.5 s and product LCP under 4 s: not met (4.84 s and
  4.56 to 4.71 s).
- Total blocking time under 200 ms: met on home mobile and store mobile only;
  home and product desktop sit at 380 to 386 ms.

Desktop TBT is higher than the 2026-10-20 single runs (150 to 226 ms); run-to-run
spread on this machine is large, so treat differences under about 100 ms as
noise. Privacy and store did not repeat the old 1.6 to 2.8 s blocking spike.
Performance and LCP stay warnings. A budget on unused JavaScript is now
reasonable to consider (all routes sit near 97 KiB), but only after another set
of runs agrees.

### Gradual budget promotion (2026-10-29)

The Lighthouse runner now makes three measurements per route/profile and prints
their median while retaining each run's report. Accessibility (minimum 0.9)
remains blocking. CLS (maximum 0.25) is the first promoted performance budget:
the complete October 25 and 28 runs both stayed at or below 0.13 across routes.

The first complete three-run pass on October 29 passed. Its route/profile
medians ranged from 0.41 to 0.81 for performance score, 3.9 to 5.1 seconds for
modeled LCP, 0.2 to 0.8 seconds for observed LCP, and at most 0.13 for CLS.
This confirms the CLS gate remains clear, but does not establish a useful
performance-score or LCP budget.

Performance score and modeled LCP remain warnings. In the October 25 and 28
single-run full audits, performance scores ranged from 0.25 to 0.81 and 0.49 to
0.80, respectively; modeled LCP ranged from 3.9 to 10.2 seconds across both
runs. Keep collecting three-run medians and compare independent full runs
before promoting any additional budget. In particular, do not enforce the
4-second modeled LCP threshold until production-like network measurements
establish a stable target.
