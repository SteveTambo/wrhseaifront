# Cinema implementation plan

Date: 14 October 2026. Status: general-admission implementation added locally; migration/deployment and live verification remain pending. See [CINEMA.md](CINEMA.md) for implemented behaviour and rollout.

## Intended experience

Add **Cinema** as a marketplace area at `/area/cinema`. A cinema operates one WRHSE storefront with two clearly separated sections:

- **Movies and screenings:** choose a screening, buy admission tickets, receive one admission QR per ticket.
- **Snacks and drinks:** place a separate Food order, receive a collection QR, collect at the concession counter.

**Tickets and Food must remain separate carts/checkouts and separate orders.** Preserve the existing Food/non-Food cart separation. Sharing a storefront does not mean sharing a payment or receipt. Do not implement ticket-and-popcorn bundles, automatically move snacks into ticket checkout, or bypass the separation by categorising snacks only as Cinema.

Proposed first release: general admission, one screening per ticket checkout, one merchant per order. Reserved seats, multiple ticket-price tiers sharing capacity, multi-venue chains, and concession preparation queues are later extensions. These are proposed scope choices, not requirements already supplied by the user.

## Architecture findings

Read `CODEDOCS.md`, the relevant source specifications and implementation in wrhseclient, wrhseapi, and IVANA. Source files are authoritative: CODEDOCS is generated and should not be edited directly.

| Existing part         | Finding                                                                                                                                 | Consequence for Cinema                                                                            |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Storefront            | React 18/Vite, Redux persisted cart, TanStack Query, Cloudflare SSR, Capacitor Android                                                  | Extend existing Area, Store, Product and merchant screens; no separate app                        |
| API                   | Express/TypeScript, Prisma/Postgres; tenant-scoped catalog, orders and tickets                                                          | Keep cinema data and entitlements in wrhseapi                                                     |
| Areas                 | `lib/marketplaceAreas.ts` and rerunnable `scripts/seed-areas.ts`; public GET only                                                       | Add seeded `cinema` area; no new area-creation endpoint                                           |
| Navigation            | Area tiles and existing area route use API data                                                                                         | New area appears through existing discovery; static SEO/build lists still require updates         |
| Store categories      | Stores support multiple areas; categories belong to an area; uncategorised products can retain `areaId`                                 | Cinema merchant joins Cinema and Food; screening categories belong to Cinema, concessions to Food |
| Ticket classification | Product form/controller recognise Events specifically; ticket issuance uses non-null `eventStage` from the authorised checkout snapshot | Merely adding an area will not make Cinema products valid admission products                      |
| Cart separation       | `cartReducer.js` and `Product.jsx` separate Food from non-Food and clear conflicting cart contents                                      | Preserve this rule and its buyer messaging; concessions must retain Food classification           |
| Checkout              | API prices products, checks stock and saves immutable terms before IVANA payment                                                        | Snapshot screening details and capacity reservation before payment                                |
| Payments              | Merchant-scoped IVANA intent, wallet/QR payment, verification, webhook/feed recovery                                                    | Reuse payments; no Cinema-specific wallet or settlement engine                                    |
| Stock                 | Checked before payment, deducted only when the order is created; oversells are recorded after payment                                   | Existing stock alone cannot guarantee screening capacity                                          |
| Tickets               | One opaque QR per ticket; conditional admission, scan retry identity, staff product assignments and audit history                       | Reuse admission security and add screening context and admission windows                          |
| Fulfilment            | Ticket-only orders have no collection code and become delivered after all tickets are admitted                                          | Cinema ticket orders use admission only; Food orders use collection only                          |
| Timing                | Existing events use an end date and day-based grace; normal redeem does not enforce screening time                                      | Add exact screening instants without changing legacy event semantics                              |
| Customer form         | Current checkout requests delivery fields even for tickets                                                                              | Add a cinema attendance mode with contact details and no street-delivery form                     |

Primary source locations:

- Client: `src/pages/Area/Area.jsx`, `src/pages/Store/Store.jsx`, `src/pages/StoreSetup/StoreProfileForm.jsx`, `ProductForm.jsx`, `ProductFormFields.jsx`, `src/pages/Product/Product.jsx`, `src/redux/cartReducer.js`, `src/components/Cart/`, `src/lib/orderPdf.js`, `src/pages/StoreSetup/TicketsList.jsx`, `src/pages/Profile/TeamWorkspaceLayout.tsx`.
- API: `prisma/schema.prisma`, `lib/marketplaceAreas.ts`, `lib/categoryArea.ts`, `controllers/product.controller.ts`, `lib/checkoutLineItems.ts`, `lib/checkoutSnapshot.ts`, `lib/stock.ts`, `controllers/order.controller.ts`, `lib/tickets.ts`, `lib/ticketOrderDelivery.ts`, `controllers/ticket.controller.ts`, `lib/mailer.ts`, `lib/paymentSettlementConsumer.ts`.
- IVANA: `lib/webthree/paymentIntent.js`, `paymentVerification.js`, `paymentAttemptLease.js`, and settlement interfaces. Intent expiry is configurable; payment verification also handles attempts that settle after the nominal expiry. A local countdown alone cannot safely free capacity.

## Implementation sequence

### 1. Introduce the Cinema area and merchant setup

1. Add `{ slug: "cinema", name: "Cinema" }` to the API area registry, with a suitable optimised tile asset when available. Upsert through the existing seed script during rollout.
2. Keep `/area/cinema` on the existing area route. Update sitemap/prerender static lists and page metadata, search/discovery copy, and `WhatIsWrhse` area descriptions.
3. Let a merchant select Cinema and Food on the existing store profile. Seed missing categories idempotently: Cinema → Screenings; Food → Snacks, Drinks. Avoid duplicate categories on repeated saves. Offer Food enrolment when the cinema wants concessions; do not silently add an area the merchant has not selected.
4. Preserve area-removal protections, public/private store access, approval/publication rules and tenant ownership.

Deliverable: Cinema can be found and selected, while existing areas continue to work. This is the foundation, not a complete cinema-ticketing launch.

### 2. Model a screening and identify cinema tickets explicitly

Use **one admission product per screening** in the first release. Product remains the priced catalogue entry and the existing staff-assignment key. A movie can have several screening products.

Proposed additive model:

- A tenant-owned `CinemaScreening` linked one-to-one to its admission Product: movie title, auditorium label, venue address, IANA timezone, `startsAt`, `endsAt`, sales cutoff, admission opening/closing instants, total capacity and lifecycle status (draft, scheduled, cancelled, ended). Require valid time ordering and a concrete venue.
- An explicit product entitlement discriminator, such as `admissionKind = CINEMA`, nullable for legacy products. Cinema tickets use this discriminator and their screening link; existing Events tickets continue to use `eventStage` through a compatibility helper. Do not reuse `ProductType`: featured/trending remains merchandising placement.
- Screening metadata and admission kind in checkout/order snapshots and issued tickets. Bought tickets retain the movie, auditorium, location and screening time even if the product is renamed or removed.
- A persistent capacity reservation associated with the checkout attempt, screening, quantity and later intent/order IDs. Enforce unique attempt ownership and state transitions in the database.

Do not overload `eventDate` with a screening start time or force Cinema through Early bird/Advance labels. Define how the existing required `Ticket.eventDate` stays populated for new Cinema tickets while separate screening fields drive exact timing; legacy event dates retain their current meaning.

Validate on the API, not just the form: a Cinema admission product belongs to that merchant's Cinema area; a screening cannot be linked across tenants; Food products cannot carry Cinema admissions. Restrict incompatible reclassification after paid tickets exist. Protect screening records from deletion while payments or entitlements remain outstanding.

### 3. Reserve screening capacity before a buyer pays

This is a release requirement for finite screenings, including general admission.

1. In a database transaction, lock/check the screening, validate sales status/cutoff and reserve the requested quantity against capacity minus sold tickets and outstanding reservations. Duplicate attempts return their own reservation; concurrent buyers cannot both claim the final place.
2. Persist the authorised checkout terms and reservation before exposing a payment intent. IVANA is a separate service, so creation needs a recoverable sequence rather than a transaction spanning both databases. Reuse its idempotency key to reconcile an ambiguous response before releasing or creating another intent.
3. On verified payment, the existing shared order-creation path consumes the reservation, records the order and issues tickets atomically and once. Client confirmation, webhook and settlement polling must all reach this same path. Do not also deduct admission stock through the ordinary stock helper.
4. Closing checkout or reaching a browser timer does not release capacity. Release only after server reconciliation establishes that the associated intent and registered attempts cannot still settle. While IVANA or the blockchain cannot provide that verdict, keep the reservation and show a pending state.
5. Recover reservations after API restarts; reconcile retries, lost intent responses, expired attempts and late verification. Use bounded background work consistent with existing API jobs and database wake-up constraints.
6. Once paid, fulfil the saved terms even if the merchant closes sales or changes the catalog. An unexpected paid reservation conflict is an operator-visible resolution case; never silently acknowledge settlement or issue admissions beyond capacity.

For the first release, derive admission availability from the screening ledger, not a second independently editable Product quantity. Stop merchants reducing capacity below sold plus active reservations. The exact safe-release contract with IVANA must be proven before launching; reuse existing finality/attempt checks where they suffice and extend the server interface only if necessary.

### 4. Build the buyer journey with separate purchase paths

1. Cinema discovery shows cinemas and upcoming screenings. A cinema storefront provides **Movies & screenings** and **Snacks & drinks** sections, with Film/date/time/auditorium labels.
2. A screening product page shows venue-local time and location before purchase. General admission quantity is checked against available capacity. The first release prevents mixing different screenings in one ticket checkout with clear buyer feedback.
3. Concessions are normal Food products within the same merchant storefront. Their Add to cart action follows the existing Food separation and notification; no automatic snack add-on enters ticket checkout.
4. Cinema ticket checkout asks for attendee contact details, shows the screening summary and uses existing accepted-payment-method intersection, merchant key readiness, eligibility checks, wallet/QR flows and recovery. Delivery-address fields are conditional on fulfilment type; regulatory/country checks remain authoritative and distinct from delivery details.
5. Success/email/PDF show individual admission codes, film, screening time, venue and auditorium. Food success/email/PDF show the separate collection code and food items. Cinema ticket orders never receive a concession collection code.
6. Update shared ticket/physical-line helpers everywhere they currently infer entitlement from `eventStage`: cart/success views, payment/recovery schemas, order recording, PDFs/email, delivery synchronisation and team workspace labels.

The homepage Events row currently selects all products with `eventStage`. Keep Events and Cinema discovery intentional when introducing the new discriminator; Cinema should not accidentally disappear from discovery or be labelled as an event sale stage.

### 5. Adapt merchant operations, admission and reporting

- Merchant editor: screening details, capacity, sales/admission windows and clear remaining/sold/held figures. Concessions retain the existing Food product editor.
- Ticket list/scanner: select the screening/auditorium being staffed; reject the wrong screening and admission outside its configured window on the server. Preserve one-time admission, same-scan retry responses, refunded-order guards and tenant/product staff permissions.
- Concession counter: existing Food order collection; no ticket scan marks Food collected, and no collection scan admits a patron.
- Reports: ticket sales, admissions and concession orders remain distinguishable for the same merchant. Capacity reservations are not sales revenue.
- Screening edits/cancellation: block moving a screening with active paid entitlements through ordinary product edits. Provide a deliberate cancellation workflow with buyer communication and recorded resolution. WRHSE is non-custodial; a merchant refund needs a payment/refund record, not merely a cancelled flag. Existing oversold-refund handling is not a general cancellation/refund system. Define whole ticket-order cancellation in v1; partial ticket refunds are later scope.
- Review existing archive-unused, manual admission, account deletion and outstanding-checkout guards against precise screening timing. Cinema must not inherit the event end-date grace or bypass open-entitlement protections.

## Verification and acceptance

Use existing unit, integration and Playwright infrastructure. Required scenarios:

1. Cinema area appears in discovery, merchant setup, sitemap and SSR; public/private/blocked and country-filtered access follow existing rules.
2. A screening is an admission product; Food is a collection product. Forged client classification, cross-tenant links and incompatible category assignments are rejected.
3. Tickets and Food remain separate after add-to-cart, reload, retry and payment recovery. Switching follows existing cart separation; a cinema storefront can sell both without a mixed checkout.
4. Two concurrent attempts for the final place yield one reservation. Retries consume neither capacity nor stock twice. Run locking/query tests against a real test Postgres database, not only Prisma mocks.
5. Lost intent response, browser closure, API restart, delayed webhook, expired intent with a registered attempt and payment-service outage do not free payable capacity or lose a paid order.
6. Client confirmation racing webhook/feed recovery produces one order and the purchased number of tickets. Snapshot metadata survives product edits/removal.
7. Wrong-screening, early/late, duplicate and refunded ticket scans fail appropriately. Same scan retry succeeds without a second admission. Food collection has no admission side effects.
8. Venue timezone and daylight-saving boundaries display consistently; sales and admission cutoffs use instants rather than browser-local calendar days.
9. Existing Events, Food, other retail, donations and enabled payment chains pass regression checks. Ticket-only delivery still synchronises correctly; PDF failure leaves buyer access through existing email codes.

Run the applicable client/API lint, type checks, coverage gates, SSR/build/catalog checks and browser flows. Include IVANA's payment-contract and reconciliation tests for the inventory-release interface.

## Rollout and boundaries

1. Implement additive schema and backward-compatible API/snapshot handling first. Existing Android clients must continue reading and checking out legacy products; Cinema writing may require updated client capabilities.
2. Enable screening/reservation services behind a launch flag, then seed the area and deploy the client/SEO changes. Deploying an area before its ticket path exists must not allow incomplete Cinema admissions to be sold.
3. Exercise a private cinema storefront through separate ticket and Food checkouts, admission and collection. Launch public cinema sales only after capacity/recovery tests pass.
4. On rollback, disable new Cinema sales but preserve paid order fulfilment, reservations, recovery and scanning. Do not drop additive columns or erase outstanding payment state.
5. Update each repository's source documentation and regenerate CODEDOCS after implementation.

No new payment chain, payment provider or wallet prerequisite is introduced. Cinema inherits WRHSE's current stablecoin/wallet payment access; conventional card/mobile-money onboarding would be a separate product requirement. Public listing fees, review and non-custodial settlement remain existing platform behaviour.

**Recommended delivery order:** area/setup → screening data and validation → capacity/payment recovery → storefront and separate checkout paths → scanner/merchant operations → verification and rollout. Assigned seating follows only after this general-admission path is proven.
