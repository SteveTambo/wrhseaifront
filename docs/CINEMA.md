# Cinema

Cinema is a marketplace area at `/area/cinema`. One merchant storefront can offer screenings and concessions, with separate **Movies & screenings** and **Snacks & drinks** sections. Concessions are Food products; the existing Food/non-Food cart separation stays in force. Tickets and concessions never share a Cinema checkout, payment, order or QR entitlement.

## Merchant setup

Choose Cinema in Store Setup → Areas. Choose Food as well to offer concessions. Saving these areas creates missing Screenings, Snacks and Drinks categories without automatically adding Food to the store.

Create one Cinema product for each general-admission screening. Supply movie title, auditorium, venue address, IANA timezone, start/end instants, sales cutoff, admission window and capacity. Venue-local input is converted independently of the browser timezone; ambiguous/skipped daylight-saving times are rejected. Screening details and capacity are fixed after publication; price, photos and accepted currencies can be edited. Publish a new screening for another session.

Cinema products use `admissionKind: CINEMA`, not Events sale stages. Existing Events continue using `eventStage`. One screening is allowed per Cinema ticket checkout. The attendee form collects name, email and phone without street-delivery fields; existing country/payment eligibility checks still apply.

## Capacity, payment and fulfilment

The API owns a `CinemaScreening` ledger and durable `CinemaReservation` drafts. A row lock reserves capacity before the provider call. Capacity, held places and sold tickets have a database check constraint preventing overselling. The original draft and idempotency key survive lost provider responses.

The shared verified order-creation path consumes the reservation, creates the order and issues individual ticket QRs in one transaction. Admission stock is not also decremented through normal product inventory. Ticket snapshots retain film, venue, auditorium, timezone and admission instants. Ticket-only orders have no collection QR; separate Food orders retain their collection QR.

The reservation worker reconciles once at startup (to recover holds left from before a restart) and then only while holds exist: it sleeps until the earliest hold can next change (once its provider intent expires, 1 to 30 minutes; a hold with no intent yet is retried in 5), and a new hold wakes it. With nothing held it makes no database reads, because every read keeps Neon's compute awake. A missing Cinema table (migration not applied) stops it quietly rather than retrying on a timer. Closing a browser does not release a hold. Provider errors and unknown payment state keep it held. For Solana, IVANA's tenant-authenticated inventory-release endpoint waits for intent expiry, a post-expiry blockhash and registered attempts to expire at finalized height, and two reference-history checks without successful payments. It persists `inventory_released` as a terminal intent status. Cinema builds and verification require the inventory reference. EVM reservations release only on the existing engine's final expired verdict; underpaid intents retain their holds for payment resolution.

The door must select the correct screening. The API enforces selection, the snapshot admission window, staff/tenant access, one-time admission and refunded-order guards. Admission and cancellation lock the same screening row. Same-scan retry behaviour remains; manual post-event admission is disabled for Cinema.

## Cancellation and refunds

The merchant's screening edit screen contains a cancellation panel. Before the film starts and before any patrons have been admitted, cancellation stops new sales and admission, preserves paid orders and queues one cancellation notice per paid order through the durable email outbox. Existing held payments remain recoverable; a payment settling after cancellation is recorded and added to the refund list.

The merchant sends refunds from their own wallet, then records the transaction reference in the cancellation panel. This is an owner-confirmed refund record, not an automated or independently verified transfer. Check the original receipt's paid currency and charges when refunding; the list's USDC figure is the order's net amount. Pending cancellation refunds and unresolved reservations block account deletion. Started/admitted screenings require support rather than ordinary cancellation.

Multiple admission tiers sharing one capacity pool and multi-venue chain management are not in this general-admission release.

## Rollout

1. Deploy IVANA's inventory-release endpoint and Cinema transaction-reference support first. Existing checkout types are unchanged.
2. Apply API migration `20261014120000_cinema_screenings` and regenerate Prisma. The migration also upserts the Cinema area. Do not enable Cinema sales on an API instance with the old schema/client.
3. Deploy the API and client. `CINEMA_SALES_ENABLED` defaults to disabled; set it to `true` only after private-store end-to-end payment/recovery/admission checks and real concurrent Postgres reservation testing.
4. To stop new Cinema sales, disable the flag. Keep recovery, existing paid orders, admission and cancellation/refund records operational. Do not roll back by deleting the new data.

Verification includes client/API/IVANA regression suites, hermetic browser tests for discovery, storefront separation, cart persistence and attendee fields, plus migration/constraint checks in an embedded PostgreSQL engine. No live migration, real payment or deployment is performed by those tests. Real multi-connection PostgreSQL and live payment-provider finality must be checked before enabling sales.

For the real concurrency check, set `CINEMA_TEST_DATABASE_URL` to a local database whose name includes `cinema` and `test`, then run `node --import tsx scripts/test-cinema-capacity.ts` in wrhseapi. It creates and removes only its own isolated test schema and exercises simultaneous reservations for the final place using the actual Prisma transaction path. It refuses hosted/production database URLs.

## Reserved seating (client and API live)

A screening can sell numbered seats instead of anonymous admissions. wrhseapi implements the contract below (migration `20261014160000_cinema_seating`); a screening without a seat map stays general admission. Every seeded demo screening is seated. The buyer's seat map shows for any screening that has one; `VITE_CINEMA_SEATING` only controls whether merchants can create a seated screening.

- **Merchant setup.** With `VITE_CINEMA_SEATING=true`, the new-screening form offers **Reserved seating**: rows (A-Z, up to 26) and seats per row (up to 40). Capacity is rows x seats and is not typed. The grid is fixed after publication, like capacity.
- **Screening shape.** `cinemaScreening.seating = { rows, seatsPerRow }` on create and read. `cinemaScreening.takenSeats` lists seats sold or held. Seat ids are `A1`..`Z40` (row letter, 1-based number).
- **Buyer.** The product page shows the seat map (up to 10 seats per checkout). Add to cart stores `seatIds` and sets `quantity` to their count; picking again replaces the seats. Checkout sends `lineItems[].seatIds` on both the Solana and EVM intents.
- **The API** holds the chosen seats under the same row lock and reservation as capacity, reject a taken or non-existent seat with 409 and a message, issue one ticket per seat, and return the seat on each ticket as `seat` (printed on the PDF ticket). The API stays the authority: a map that was fresh when it loaded can be stale at checkout.
- **Not included yet.** Aisles, unavailable seats and accessible seating, scanner display of the seat, and showing `seat` on emails.

## Checkout recovery

A Solana cinema checkout saves its original creation request and idempotency key in browser storage before calling the API. A timeout or lost response retries that same draft, including after reload; closing the dialog does not abandon held seats. A changed cart recovers only the original request and waits for confirmed inventory release before taking another hold. Storage that cannot preserve the draft blocks creation before any reservation is requested. Completed payments clear the saved draft.

Definite seat/validation rejections before reservation let the buyer choose again with a new key. The API adds `details.inventoryReleased: true` to `CINEMA_ATTEMPT_CONFLICT` only for a reservation already released by its authoritative reconciliation path; uncertain or still-held drafts do not carry that verdict. Clients must not infer safe release from elapsed time, an outage or a missing response.

EVM retries include the selected seats in immutable attempt terms. Older drafts remain recoverable only for their original snapshot seats. `underpaid` is held for refund and must never offer more wallet transfers; an operator-confirmed `refunded` intent is closed and its browser attempt can be cleared. Check provider status again immediately before the wallet sends, and never offer transfers after the quote expires. Cinema metadata and seat selections are preserved in EVM quote items and receipts.
