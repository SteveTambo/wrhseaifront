# Navbar and store map journey review

Reviewed 2026-10-04. Fixes are implemented in the client and API. The region field migration is prepared but has not been applied to a database. Native-device and production behavior still need deployment verification.

## Scope and evidence

Traced navbar hydration, account refresh, desktop dropdowns, mobile navigation, search, cart entry, wallet connection/disconnection, country detection, map opening/closing, area filtering, city grouping, coordinate loading, store links, merchant location entry, and public store API visibility.

Nine controlled client probes reproduced current defects or missing recovery controls. Thirty-five distinct existing client tests and thirteen existing API tests passed. Eleven search tests were also repeated with the focus probe. These checks used mocked requests/providers and local generated data; they did not send production messages, change accounts, or connect real wallets. Docker remained stopped. Native device behavior and responsive browser geometry were inspected in source, not exercised on a device.

Probe scripts and logs are retained outside the repository under the Windows temporary directory, in `wrhse-navbar-map-review-probes` and files starting `wrhse-navbar-`. Probes assert current broken behavior; they are reproduction evidence, not regression tests for future fixes.

## Findings

### NM-01 — P1: failed logout appears successful

`src/components/Navbar/Navbar.jsx:234` starts the logout request, swallows rejection, and clears Redux authentication after 200 ms independently of the response. The API session is an httpOnly cookie, cleared only by the server response (`wrhseapi/controllers/auth.controller.ts:540`). A failed request can therefore leave an authenticated browser session while the interface presents the user as signed out.

Reproduced: rejected logout request still changed the navbar to “Account,” without an error. Cookie persistence follows from the server/client contract; the probe did not inspect a real cookie. Await successful logout before completing the signed-out transition, show a retryable failure, and prevent delayed logout callbacks from clearing a newly established session.

### NM-02 — P2: mobile Shop recovery loops requests during an outage

`src/components/Navbar/Navbar.jsx:181` refetches whenever the menu is open, the areas query has failed, and fetching has stopped. A failed refetch returns to those same conditions, starting another request. The loop is additional to the HTTP client's own GET retries.

Reproduced with asynchronous failures: six calls occurred without closing/reopening the menu or clicking Retry; the sixth mocked success stopped the loop. Retry once per opening, or require the existing Retry button after that attempt, with bounded backoff.

### NM-03 — P2: account dropdown lacks outside-click and Escape dismissal

The navbar uses `useDismissMenu` for Shop and information menus (`Navbar.jsx:214`), but not for the account menu. Account settings, payments, and logout stay exposed after clicking outside or pressing Escape.

Reproduced both actions while the account menu was open. Apply the same dismissal behavior to an account wrapper ref, and return focus to its trigger when dismissed by keyboard.

### NM-04 — P2: mobile menu ignores Escape

The mobile menu registers Android Back and a scrim click, but has no Escape handler. Desktop information/Shop dropdowns and search do have Escape handling. A keyboard user can leave the mobile panel open and page scrolling locked.

Reproduced: Escape left the “Close menu” trigger visible and `body.style.overflow` set to `hidden`. Add keyboard dismissal and deliberate focus movement/restoration for the mobile navigation panel.

### NM-05 — P2: widening the viewport leaves an invisible menu locking scroll

The mobile menu's scroll lock (`Navbar.jsx:203`) depends only on `menuOpen`. Above 768 px its panel becomes `display: none` (`Navbar.scss:571`), but there is no breakpoint listener to close it. Resizing a window from mobile width to desktop width while the menu is open leaves the body locked and the Android handler active for an invisible panel.

Source-confirmed; no responsive browser reproduction performed. Close the mobile panel when leaving its breakpoint and release its scroll lock.

### NM-06 — P2: search advertises a modal without containing keyboard focus

`src/components/SearchPanel/SearchPanel.jsx` renders `role="dialog"` and `aria-modal="true"`, but only focuses the input and handles Escape. It does not trap focus, make background content inert, or restore the opener's focus.

Reproduced: two Shift+Tab presses from the initially focused search input moved focus to a background button while search remained open. Use the shared dialog/focus infrastructure, preserving the intended panel appearance, and restore focus on close.

### NM-07 — P2: navigation can leave discovery overlays covering the new page

The navbar's navigation effect (`Navbar.jsx:193`) closes menus and cart only, and watches `location.pathname` only. It does not close search or the wallet picker. The globally mounted `StoreMap` has no route-change dismissal. Browser Back or navigation from another control can therefore change the underlying route while these overlays remain open. Search results and map store links explicitly close themselves, so those normal link clicks are unaffected.

Source-confirmed. Dismiss route-specific discovery overlays on an actual router location change, including Back/Forward and query-only navigation where appropriate.

### NM-08 — P2: delayed wallet reconnect reverses an explicit disconnect

`src/hooks/useWalletConnection.js:235` accepts the result of automatic trusted reconnect without a cancellation/generation check. `disconnectWallet` clears the address but does not invalidate that pending work. The wallet picker also permits overlapping connect attempts without a busy state.

Reproduced the reconnect/disconnect race: disconnect cleared the wallet, then resolving the older trusted reconnect restored it. Use a connection generation guard across connect, reconnect, and disconnect; reject stale completions and disable repeated picker submissions while connecting. Overlapping picker attempts were source-inspected, not separately reproduced.

### NM-09 — P2: Android Back does not dismiss the map

`src/components/StoreMap/StoreMapDialog.jsx:171` uses MUI `Dialog` directly and never registers `useBackButton`; `StoreMap.jsx` also lacks a handler. WRHSE's native Back dispatcher (`src/lib/native.js:72`) handles registered layers, then changes history or offers app exit. MUI's Escape support does not register with that dispatcher.

Source-confirmed: Back can navigate behind the map or reach the exit flow instead of closing it. Use `SharedDialog` or a stable map Back handler. Confirm on Android after implementation, including the area selector's open state.

### NM-10 — P2: a transient coordinate failure disables map markers indefinitely

`StoreMapDialog.jsx:112` converts coordinate download errors to `[]`, and the query has `staleTime: Infinity`. React Query consequently treats a failed download as permanent successful empty data. The lower-level loader correctly evicts its rejected promise, but the query prevents another invocation.

Reproduced: closing/reopening after a failed coordinate download never called the loader again and still showed no marker after the mock became healthy. Preserve the failure as an error, keep the city directory usable, and provide bounded retry/recovery without making successful static coordinates stale.

### NM-11 — P2: case variants split one city into overlapping markers

`StoreMapDialog.jsx:144` groups by the original trimmed city string, while coordinate lookup normalizes case. The store API accepts any trimmed city name, so case variants are valid persisted input.

Reproduced: “Nairobi” and “nairobi” produced two city groups and two markers with identical positions. Group by a shared canonical city key while retaining a readable display name. Align normalization with merchant options and the coordinate generator.

### NM-12 — P2: different cities with the same name receive one arbitrary location

`scripts/generate-city-map-points.mjs:37` deduplicates by normalized city name across an entire country and keeps the first coordinate. Merchant location entry flattens all states into unique city names (`src/pages/StoreSetup/StoreProfileForm.jsx:243`); stores save no state/province identifier. The map then groups every matching store into that one location.

Verified against installed source data and generated JSON: twenty US Springfields are represented by the Colorado coordinate (37.40835, -102.61436). A store based in another Springfield would be placed there. Store a region-aware location identity and generate matching coordinates, or mark ambiguous names as unplaced until merchants resolve them. Do not silently pick the first city.

### NM-13 — P2 recovery gap: buyers cannot correct the detected map country

`StoreMapDialog.jsx:77` fixes the country from IP detection; the toolbar exposes only an Area selector. VPNs, travel, detection errors, or the Kenya fallback can select the wrong market. Unsupported detected countries get no coordinates, and the client removes stores outside that country even if their shipping scope is global.

Reproduced the control gap with US detection and a Kenyan store: the map was empty, queried only US, and offered only the Area combobox. Add a supported-country selector seeded by detection, clearly label the selected market, and reset city selection when it changes. This is a recovery/product gap, not evidence that IP detection itself returned an incorrect country during the review.

## Checks that did not reveal a defect

- Public store queries enforce approved/public status and return allowlisted fields; private-link access is separate. Thirteen focused API tests passed.
- Map store links use the tenant slug and explicitly close the dialog. Area changes clear city selection. Public/private filtering and directory fallback passed existing component tests.
- Country lookup shares in-flight work, bounds the request, validates cached country codes, and avoids caching failures. Five existing tests passed.
- Successful static location downloads are cached and rejected downloads are evicted by the loader. Nine existing location tests passed; NM-10 is in the consuming query.
- Search debounce, request abort signaling, result navigation, and Escape dismissal passed existing tests. The search defect identified here is focus containment/lifecycle.
- Account refresh is scoped to the current account and its reducer checks the expected user ID. No cross-account refresh defect was identified.

## Implementation status

All thirteen findings have implementation changes. Region-aware locations add the nullable `Store.locationRegion` field; its migration is `wrhseapi/prisma/migrations/20261004140000_add_store_location_region/migration.sql`. Existing records keep a null region and are only mapped when a city name resolves uniquely. Merchants can keep unchanged legacy locations while updating other store fields; those locations remain unpinned when ambiguous. Static city map data was regenerated with region codes and names. The migration remains unapplied, so region writes and API reads require the API migration before deployment.

The changes include server-confirmed logout, stale-wallet connection guards, bounded menu retry, complete menu dismissal, responsive menu cleanup, search focus containment and route cleanup, route dismissal for the map and wallet picker, native Back handling for the map and its area selector, coordinate retry, normalized city grouping, region-specific coordinates, and a selectable map country. Client targeted lint/typecheck and API typecheck/Prisma schema validation passed; both repositories pass `git diff --check`. No tests were added or run for implementation. Native-device and live integration behavior remains unverified, and the database migration is still pending.
