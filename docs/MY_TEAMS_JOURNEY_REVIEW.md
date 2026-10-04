# My Teams journey review

Reviewed 2026-10-04. Status: T1–T9 implemented in the client and WRHSE API. The findings below describe the original behavior before the fixes. See [implementation and validation](./MY_TEAMS_JOURNEY_FIXES.md).

Scope: Profile/My Teams, owner verification codes, membership creation/removal, product sharing/unsharing, assigned-member onboarding, shared product views, ticket lists/events/history/admissions/undo/admitter filters, order collection, account and product deletion, scanner identity, merchant assistant and payment configuration boundaries. Reviewed the client and `C:/merchantwrhse/wrhseapi`. My Teams authorization is implemented in WRHSE; no IVANA payment-server change was needed for this review.

## Findings

### T1 — Removing a teammate does not revoke assigned access (P1)

`removeTeamMember` deletes only the TeamMember row. ProductShare has independent User and Product foreign keys; it has no TeamMember relationship or deletion cascade. Shared product reads, ticket lookup/history/redeem permissions, and physical-order collection continue to trust those shares without checking whether membership still exists.

Reproduction: add a teammate, share an event or physical product, then remove them from My Teams. Their shared products remain available. With a buyer's code they can still admit tickets, read their history, and collect an order when all its physical products were assigned to them. The owner sees a successful removal and an empty team, which wrongly suggests access ended.

Sources: [member deletion](C:/merchantwrhse/wrhseapi/controllers/account.controller.ts:352), [independent share model](C:/merchantwrhse/wrhseapi/prisma/schema.prisma:370), [shared product reads](C:/merchantwrhse/wrhseapi/controllers/product.controller.ts:247), [ticket permission helper](C:/merchantwrhse/wrhseapi/controllers/ticket.controller.ts:31), [order collection permissions](C:/merchantwrhse/wrhseapi/controllers/order.controller.ts:606).

Fix direction: revoke membership and its shares atomically, enforce active membership in the common authorization path, and prevent a concurrent share request from recreating access after removal. `shareProduct` currently checks membership separately before its upsert, so deleting shares alone leaves that race. Preserve historical admission records.

Validation: a controlled handler reproduction removed membership and then successfully read shared products, accessed ticket history, redeemed a ticket, and collected an order using the former member's identity.

### T2 — Assigned teammates are blocked by their own merchant onboarding; lists use their own tenant (P1)

All Products, Tickets and Orders screens are children of StoreSetupLayout. That layout requires the caller's own payments key, store profile and category completion before rendering any child. A teammate with a normal account cannot reach shared products or either scanner. The public ticket/collection landing pages also link into these gated routes.

Creating a separate store does not complete the assigned-member journey: `/tickets`, `/tickets/events` and `/orders` use accountTenantScope, which always selects the member's own tenant. They cannot display their employer's event list or orders. Ticket scanning itself supports shared access by resolving the scanned code's tenant, so the backend and the visible workflow disagree.

Sources: [route nesting](C:/merchantwrhse/wrhseclient/src/routesConfig.jsx:222), [payments gate](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/StoreSetupLayout.jsx:219), [onboarding gate](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/StoreSetupLayout.jsx:390), [landing-page scanner links](C:/merchantwrhse/wrhseclient/src/pages/Verify/Verify.jsx:24), [account tenant resolution](C:/merchantwrhse/wrhseapi/middleware/accountTenantScope.ts:11), [ticket list/event routes](C:/merchantwrhse/wrhseapi/routes/ticket.route.ts:25), [order list route](C:/merchantwrhse/wrhseapi/routes/order.route.ts:24).

Fix direction: provide an authenticated assigned-workspace journey independent of merchant/payment onboarding. Resolve an authorized store/product context from active assignments for shared lists and scanners. Retain owner-only scope for catalog changes, payments, bulk archives and other merchant operations.

Validation: component reproduction confirmed an assigned ticket URL renders the payments setup gate and never mounts its scanner when the account has no key. API routing and middleware were traced for the separate-store case.

### T3 — Verification codes bind a mutable username, allowing the wrong account to be added (P1)

The OTP request resolves a target account but stores only the submitted username alongside the owner's code. Verification performs a new username lookup and creates membership for whichever account owns that name at that time. If the intended target renames their account and another account takes the old username during the ten-minute verification window, the owner's original code adds the replacement account.

Both lookups are case-insensitive. Registration lowercases usernames, but profile updates do not; the ordinary case-sensitive unique index permits case variants through profile updates. This also makes the case-insensitive `findFirst` ambiguous.

Sources: [request target lookup](C:/merchantwrhse/wrhseapi/controllers/account.controller.ts:105), [stored username](C:/merchantwrhse/wrhseapi/controllers/account.controller.ts:159), [verification lookup](C:/merchantwrhse/wrhseapi/controllers/account.controller.ts:195), [membership insertion](C:/merchantwrhse/wrhseapi/controllers/account.controller.ts:299), [profile username validation](C:/merchantwrhse/wrhseapi/lib/schemas.ts:149), [username unique field](C:/merchantwrhse/wrhseapi/prisma/schema.prisma:19).

Fix direction: bind the challenge to the immutable target user ID and use it for verification and insertion. Normalize and validate username updates consistently, handling existing case collisions before changing uniqueness rules.

Validation: controlled handler reproduction accepted an existing username-bound code and created membership for a replacement user ID.

### T4 — A teammate cannot undo a successful scan for another store (P2)

Redeem resolves the ticket's tenant using scanTenantScope. Unredeem uses accountTenantScope instead. A member with their own store can redeem an assigned ticket from another store, then the offered Undo action searches their own tenant and returns 404. Without their own key it returns 403. This prevents recovery from a mistaken admission.

Sources: [redeem and undo middleware](C:/merchantwrhse/wrhseapi/routes/ticket.route.ts:53), [undo lookup](C:/merchantwrhse/wrhseapi/controllers/ticket.controller.ts:517), [client Undo action](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/TicketsList.jsx:322).

Fix direction: resolve the scanned ticket's context for undo and explicitly check active owner/assignment permissions in its handler. Merely changing middleware is unsafe because unredeem currently assumes owner-scoped tenant resolution.

Validation: controlled accountTenantScope + unredeem reproduction returned 404 for a staff member's assigned ticket from another store.

### T5 — OTP consumption and membership insertion are not atomic (P2)

Verification clears the owner's code before inserting membership, in separate database operations. A transient insert failure leaves neither membership nor a usable code. Retrying the same submission returns INVALID_OTP even though the original code was valid and no member was added.

The email-send failure path also clears challenge fields unconditionally. An older request whose email fails after a newer challenge was saved can erase the newer challenge. This second case is established by the unconditional cleanup path; it was not exercised against an email service.

Sources: [challenge consumption](C:/merchantwrhse/wrhseapi/controllers/account.controller.ts:275), [separate insertion](C:/merchantwrhse/wrhseapi/controllers/account.controller.ts:299), [unconditional failed-email cleanup](C:/merchantwrhse/wrhseapi/controllers/account.controller.ts:170).

Fix direction: consume and insert in one transaction with guarded challenge validation; condition failed-email cleanup on the exact challenge that failed. Preserve safe success responses for duplicate submissions.

Validation: controlled insertion failure consumed the OTP; a subsequent retry returned INVALID_OTP.

### T6 — Delayed team responses overwrite the current product filter or page (P2)

`loadTeamMembers` unconditionally writes every response into shared component state. It has no cancellation or request-generation guard. Switching filters/pages while a previous request is pending can show the older result under the newer selection. Adding a member from a later page also calls the old page's load function immediately after setting page 1, creating competing reads.

Sources: [team loading and state writes](C:/merchantwrhse/wrhseclient/src/pages/Profile/Profile.jsx:150), [add-member reload](C:/merchantwrhse/wrhseclient/src/pages/Profile/Profile.jsx:168).

Fix direction: use scoped query state or a request-generation/abort guard; reload using the explicit intended page/filter. Disable or distinguish loading state from a genuine empty team.

Validation: component reproduction selected an event, received its assigned member, then resolved an earlier All-products request. The screen displayed an unassigned member while the event filter remained selected.

### T7 — Removing members leaves the count and pagination stale (P2)

Removal filters only the displayed page after its animation. It neither updates totalCount nor refetches/clamps the current page. With 21 members, removing the sole row on page 2 leaves an empty view saying “No team members yet” and “Showing 21–21 of 21 team members”, despite 20 members remaining. Removing from an earlier page also leaves a short page instead of filling from subsequent rows.

Sources: [local-only removal update](C:/merchantwrhse/wrhseclient/src/pages/Profile/Profile.jsx:356), [team pager](C:/merchantwrhse/wrhseclient/src/pages/Profile/ProfilePanels.jsx:505).

Fix direction: refresh the authoritative total/page after deletion, clamp to the last valid page, and distinguish filtered/page-empty results from an entirely empty team.

Validation: component reproduction confirmed the stale 21 count and empty second page after successful deletion.

### T8 — Removing a member hides their historical admissions from the admitter filter (P2)

`listAdmitters` builds its options from current TeamMember rows, then looks for tickets redeemed by those IDs. Removing someone from the team removes them from the filter even though their admission records remain. When no current team remains, the function returns without querying tickets. Ticket history still resolves the former member's name; the filter therefore excludes real recorded activity.

Source: [current-team-only admitter list](C:/merchantwrhse/wrhseapi/controllers/ticket.controller.ts:196).

Fix direction: derive historical admitters from authorized ticket records and resolve their names separately. Keep former members available as historical filter options without granting them active access.

Validation: controlled handler reproduction returned no admitter options for a removed member with historical admissions.

### T9 — Retrying a successful product share reports an unrelated team-membership error (P2)

If the first share POST succeeds but its response is lost, a retry returns PRODUCT_ALREADY_SHARED/400 with “This user is already added to your team”. The client reports failure, even though the requested assignment already exists. The upsert would support an idempotent result, but the preflight existing-share rejection prevents that.

Sources: [existing-share rejection](C:/merchantwrhse/wrhseapi/controllers/product.controller.ts:394), [share failure display](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/ProductsList.jsx:471).

Fix direction: return the existing assignment as success for an authorized retry and use product-specific wording. Maintain active membership and tenant checks before returning it.

Validation: the existing teamAndShare test explicitly confirms the duplicate share returns this 400 and misleading message.

## Validation and boundaries

- Five isolated API handler probes confirmed T1, T3, T4, T5's insertion failure and T8. No database connection or email was used.
- Three temporary component probes confirmed T2's payments gate, T6 and T7. They asserted the observed broken behavior; passing these probes means the bugs were reproduced, not fixed.
- Existing API team/sharing and scan-scope tests: 15 passed.
- Existing client account API and product-sharing tests: 34 passed.
- Total: eight reproduction probes and 49 existing tests passed. The temporary component probe was removed after validation; application files were not changed.
- Owner-scoped membership removal, team-required sharing, tenant-restricted catalog writes, individual product unsharing, account-deletion share cascades and code-derived scan scope already have working guards. Team membership does not grant another account access to payment keys, catalog editing or merchant-assistant data; these remain tied to the caller's account. The findings above concern assigned operations and their lifecycle.

## Previous deployment follow-up

The three previous releases are live. The client GitHub CI run for `1e55968` passed unit coverage, lint, type checks and builds, but failed two checkout browser smoke tests (9 browser tests passed). Both failed waiting for the payment-success heading. The smoke fixture does not mock `/webthree/register-payment-attempt`, which the payment flow now calls before broadcasting; its API catch-all aborts that request. This is a separate checkout-test follow-up, not a My Teams result. No repair was made as part of this review.

[CI browser failures](https://github.com/SteveTambo/wrhseaifront/actions/runs/37184713499/job/111384137154), [unhandled fixture catch-all](C:/merchantwrhse/wrhseclient/tests/e2e/checkout-smoke.spec.js:221), [pre-broadcast registration](C:/merchantwrhse/wrhseclient/src/hooks/usePaymentFlow.js:521).
