# Escrow Payments Implementation

Catalog USDC checkout moves into escrow. The buyer pays into a vault. The
merchant, suppliers, VAT wallet, and platform wallet are paid when an
authorized merchant or staff member scans the ticket QR or collection QR.

Solana is the primary chain. Solana and Arc are built in parallel, with
separate programs, contracts, ledgers, signers, and feature flags. Admission
and collection stay on today's database QR codes. This plan does not mint
tickets on chain.

Source material: [NEXT HACKATHON.md](NEXT%20HACKATHON.md).

## Product rule

Funding creates the order and the same QR credentials WRHSE already issues.
Funding is not merchant payout.

1. The buyer pays the quoted USDC into escrow.
2. IVANA verifies the vault and emits `escrow.funded`.
3. WRHSE creates the order from that funding, on both the browser
   `POST /api/orders` path and the settlement recovery path. The buyer
   receives the usual PDF and email QR.
4. Merchant or staff scan `POST /tickets/:code/redeem` or
   `POST /orders/collect/:code`.
5. After the scan commits, a release worker submits an attested on-chain
   release for that fulfillment unit.
6. IVANA verifies the payout and emits `escrow.released`. WRHSE records
   merchant payout only then.

The chain cannot see a camera scan. The existing WRHSE scanner is the
fulfillment proof. Ticket and collection codes stay off chain. Escrow records
store only their hashes. An AI agent, merchant MCP tool, shopping assistant,
or support chat cannot scan, release, refund, or reach the release signer.
Those boundaries are in [AI and agent guardrails](#ai-and-agent-guardrails).

## What stays off this plan

On-chain ticket minting is out. A compressed NFT, a Merkle proof, a wallet
signature at the door, and a second admission path would add steps for the
buyer, the guest, and the scanner. The ticket QR that already admits the
guest is also the release trigger.

Catalog USDC checkout in this plan includes merchandise, event tickets,
cinema tickets, and Food orders. Cinema tickets and Food concessions stay
separate checkouts, payments, and QR credentials.

Also kept on today's direct settlement, because those payments have no scan:

- Donations
- HBX
- Publication, advertising, store, and Agent Pro fees

## Current flow this replaces

Today a catalog payment settles immediately:

1. WRHSE prices the cart, saves a `CheckoutSnapshot`, and creates an IVANA
   intent.
2. The buyer signs. Solana pays each recipient with SPL token transfers.
   Arc pays every recipient through `ArcPaymentRouter.settle`.
3. The browser calls `POST /api/orders`. `verifyPaidIntent` accepts the
   intent only when IVANA reports `status === "completed"`. If the browser
   never returns, the settlement webhook and poller create the same order
   from `payment.completed`. The consumer ignores every other event type and
   leaves it unacknowledged.
4. A later scan changes fulfillment only. The money has already left the buyer.

Facts the new flow keeps:

- Ticket-only orders, including cinema ticket orders, have no collection
  code. Each ticket is admitted on its own scan.
  `syncOrderDeliveryFromTickets` marks the order `DELIVERED` after every
  ticket is redeemed, and moves it back to `PLACED` after `unredeem`. That
  sync runs after the admission commits.
- Merchandise, mixed ticket-plus-goods orders, and Food orders use one
  collection code. Cinema tickets and Food concessions never share a
  checkout. Manual "mark delivered" stays disabled.
- `unredeem` can reopen a mis-scan today. Escrow adds a short window, then
  the payout becomes final.
- Redeem and collect already refuse an order marked refunded, including
  `oversoldResolution === "REFUNDED"` and `cinemaRefundedAt`.
- `ArcPaymentRouter` stays in place for any remaining direct Arc checkout.
  It pays out in the same transaction that takes the buyer's USDC.
- IVANA has a Solidity compile and Arc deploy path. It has no Solana program
  workspace. Solana wallet checkout builds through WRHSE
  `/webthree/build-payment-transaction`. Desktop scan-to-pay uses
  `@habix/ivana-checkout`.
- IVANA keeps Solana payment records in its Prisma database and Arc records
  in the separate EVM ledger.

## Time limits

Every escrow has two clocks, both frozen in the quote before the buyer pays.

| Clock               | What it limits                                                          | Proposed length                                                                                     |
| ------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Quote expiry        | How long the buyer has to fund the vault                                | `ORDER_INTENT_TTL_SECS`, 15 minutes in the current fixtures                                         |
| Collection deadline | How long goods USDC may stay held while waiting for the collection scan | 7 days after funding, unless the order quote freezes an earlier pickup window                       |
| Settlement buffer   | Extra time after the deadline before a permissionless timeout can run   | 24 hours. It must stay longer than the undo window plus the documented worker and RPC recovery time |

The collection deadline is a UTC timestamp stored on the intent. Buyer and
merchant order views show the deadline, the settlement buffer, and the held
amount. A funded goods order that is still waiting for collection is an open
liability until the scan releases it or the timeout refunds it.

Quote expiry is enforced on chain: Solana uses the cluster clock, and Arc
uses `block.timestamp`. Server time does not extend a quote. Block time can
differ slightly from server time, so the on-chain expiry stays the short
`ORDER_INTENT_TTL_SECS` window. If a buyer funds as inventory runs out, the
order path keeps the oversold vault-refund exit.

Ticket slices use a separate no-show clock, proposed as event end + 1 day.
That clock is still a default. The collection refund below is the decided
rule for an order that is never collected.

## Uncollected order

If the collection scan does not happen before the timeout confirms, the vault
refunds the uncollected goods slice to the original payer after the
collection deadline plus the settlement buffer. The merchant, suppliers, VAT
wallet, and platform wallet receive nothing for that slice.

1. Permissionless timeout becomes callable only at the collection deadline
   plus the settlement buffer. The program or contract then sends that
   slice, including its frozen VAT and platform share, back to the payer.
2. WRHSE marks the goods fulfillment refunded and stops accepting the
   collection code after that timeout confirms.
3. The first finalized on-chain action wins. A committed scan queues release,
   but cannot prevent a timeout that finalizes first. Reconciliation records
   the winning outcome and refuses further scans for a timed-out unit.
4. A scan committed within the settlement buffer before the deadline, or
   after the deadline, cannot be undone with `unredeem`. The release
   proceeds. Earlier scans keep the 2-minute undo window.
5. On a mixed order, only the uncollected goods slice refunds. Ticket slices
   that were already scanned stay released.

The same buffer applies to the ticket no-show timeout. A ticket scan and a
timeout cannot both succeed for the same unit.

## Vault refunds

WRHSE has no automated buyer refund today. Cinema cancellation asks the
merchant to send USDC from their own wallet and then record the transaction.
Oversold `REFUNDED` is a recorded resolution that stops scans. After escrow,
the merchant has not received the held USDC, so those flows refund from the
vault.

- Before any slice is released, an authorized refund returns the full held
  amount to the original payer.
- Cinema cancellation before the screening starts, and before any admission,
  refunds each funded unreleased ticket order from the vault, then sets
  `cinemaRefundedAt`. Redeem stays refused after that.
- An oversold resolution of `REFUNDED` refunds the unreleased remainder from
  the vault before the order is marked refunded.
- A slice that has already been released stays paid. Partial refunds of a
  released slice stay out of v1.
- The merchant cancellation panel records the vault refund signature. It no
  longer asks the merchant to send the refund from a wallet that never
  received the payment.

Account deletion and store deletion stay blocked while an order is
uncollected, a ticket is unused, or a checkout snapshot can still be paid.
A funded vault is part of that block. Deletion waits until every held slice
is released or refunded.

## Policy defaults

Change any remaining default before coding if product, finance, or legal need
a different rule. Publish the approved version and its test vectors before
either chain accepts funds.

| Topic                                 | Rule                                                                                                                                               |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Release trigger                       | Successful authorized staff scan of the matching ticket or collection code                                                                         |
| Multi-ticket order                    | Each ticket scan releases that ticket's frozen slice                                                                                               |
| Mixed order                           | Ticket slices release on ticket scans; the goods slice releases on the collection scan                                                             |
| VAT and platform fee                  | Each unit's merchant, supplier, VAT, and platform amounts, including remainder dust, are frozen in the quote before funding                        |
| Undo window                           | 2 minutes after a scan, during which `unredeem` cancels the pending release. A scan within 24 hours of the deadline, or after it, cannot be undone |
| After release confirms                | `unredeem` is refused                                                                                                                              |
| Uncollected goods                     | Refund the goods slice to the original payer after the collection deadline plus the settlement buffer                                              |
| Unused ticket after event end + 1 day | Proposed default: auto-release that ticket slice to the quoted recipients                                                                          |
| Refund before any release             | Full refund from the vault to the original payer, including cinema cancellation and oversold refund                                                |
| Partial refunds                       | Out of v1                                                                                                                                          |
| Disputes                              | Refund-before-release, the collection refund, and the ticket timeout. No undocumented owner override, unilateral seizure, or indefinite lock       |
| Primary chain                         | Solana devnet USDC                                                                                                                                 |
| Parallel chain                        | Arc Testnet USDC, separate contract                                                                                                                |

Before mainnet, legal, finance, and operations approve custody disclosures,
consumer terms, refund obligations, accounting treatment, support ownership,
and incident handling. Testnet work uses disposable funds after the product
policy is written.

The same business policy informs both chains. No chain's contract, account
validation, finality assumptions, or event parser is reused on the other.

## Shared accounting

Escrow state stays separate from order fulfillment and merchant payout.

Transitions:

`quoted -> funded -> release_pending -> released`

plus `funded -> refunded` and timeout exits.

Classify each transition as payer-signed, quote-authorized, scan-attested, or
permissionless after a deadline.

Freeze the signed quote and WRHSE snapshot before the buyer pays. Bind:

- chain id and contract or program id
- intent id
- payer
- USDC token or mint
- total in base units
- fulfillment units, each with id, kind (`ticket` or `collection`), amount,
  code hash, and the exact payout to every recipient for that unit
- fixed recipient addresses, including each Solana recipient's USDC token
  account
- policy version, expiry, collection deadline, settlement buffer, and refund
  deadline

Reject replay, cross-chain reuse, modified splits, wrong token, wrong payer,
rounding differences, and a second terminal action on the same unit.

`payment.completed` remains the direct-settlement event. Funding, release,
refund, and timeout each have their own durable records. Every transition is
idempotent and reconcilable from canonical chain state.

## Architecture

```text
Buyer wallet
    |  fund quoted USDC
    v
Escrow vault  ---- holds merchant / supplier / VAT / platform split
    ^
    |  release(unit) after attested scan
    |
WRHSE scanner  -->  WRHSE API redeem/collect  -->  release worker  -->  IVANA signer
                                                      |
                                                      v
                                              escrow.released
                                                      |
                                                      v
                                              payout records
```

Custody sits in the vault. WRHSE and IVANA do not take buyer USDC into a
platform hot wallet. The release signer can authorize payout after a real
scan, so treat that key as custody infrastructure. Bind every release to the
stored scan id and the hash of the ticket or collection code.

The on-chain code hash stops a ticket code from releasing a goods slice, and
stops a collection code from releasing a ticket slice. The hash is public on
chain. It does not stop a compromised release signer from attesting to a
scan that never happened. Production release signing therefore stays in an
HSM or MPC, and every release signature is alerted against the stored scan
record.

### Why a new program and contract

The scan is a WRHSE API event. A vault is required so USDC can wait for it.

Leave these existing pieces in place for other jobs:

- `ArcPaymentRouter` pays out immediately and is immutable.
- Arc ERC-8183 job escrow is an evaluator-complete flow for agent work.
- Circle's Arc freelance escrow sample is a Refund Protocol demo.
- Anchor's sample escrow is a two-token swap and is study material for PDA
  vaults.

Build a WRHSE-specific escrow with frozen quote terms, per-unit release, and
refund or timeout exits.

### Solana devnet program (primary)

Start as soon as the shared policy and quote terms exist. IVANA currently
builds direct SPL transfers and has no Anchor workspace.

- One escrow PDA and one PDA-owned USDC vault per intent.
- Classic SPL Token USDC only. Token-2022 stays out of v1.
- Instructions: `fund`, `release_unit`, `refund_unit`, `timeout_unit`.
- On every instruction validate PDA seeds and the canonical bump, signer,
  payer, mint, token program, decimals, vault authority, exact amount, unit
  state, and fixed destinations.
- Enforce `has_one` checks on the stored mint, vault authority, and payer.
  Reject duplicate mutable accounts. Check account owner and Anchor
  discriminator on every escrow, vault, and token account.
- Prevent account substitution, cross-intent vault reuse, replay, duplicate
  terminal actions, arbitrary close destinations, and unauthorized closure.
- Quote time validates that each recipient USDC associated token account
  exists and matches the quoted mint. If a release later finds a missing
  account, the platform fee payer recreates that quoted account and the
  release is retried. The caller cannot choose a different destination.
- An intent id cannot be initialized or funded again after any unit is
  refunded or timed out, and cannot be funded twice while the escrow is
  open.
- Close the escrow PDA and vault only after every unit is released,
  refunded, or timed out. Rent returns to the hardcoded platform rent
  destination stored in the program. The caller cannot pass a close
  destination.
- `timeout_unit` is rejected until the unit deadline plus the settlement
  buffer.
- IVANA builds a `fund` instruction. Phantom, Solflare, and Solana Pay
  scan-to-pay stay on that funded path.
- Separate devnet and mainnet program ids. Production upgrade authority is
  revoked after review, or held by an approved multisig or timelock.
- Deploy to Solana devnet with disposable USDC. Verify program id, mint,
  vault PDAs, signers, and events before enabling the Solana flag.

### Arc Testnet contract (parallel)

Build this alongside the Solana program. Add `ArcPaymentEscrow` beside
`ArcPaymentRouter` and compile it with the existing `solc` path.

- `fund` takes the exact quoted USDC once, under an EIP-712 quote bound to
  chain id, contract address, and every immutable term.
- `release` pays that unit's frozen slice to the quoted recipients under a
  valid scan attestation.
- `refund` returns that unit's slice to the payer.
- `timeout` is permissionless only after the quoted deadline plus the
  settlement buffer. An uncollected goods slice refunds to the payer. A
  ticket slice follows the ticket timeout rule.
- `fund` records the intent once. A refunded or timed-out intent cannot be
  funded again.
- Use `SafeERC20`, reentrancy protection, checks-effects-interactions, and
  strict amount and recipient checks. No arbitrary calls and no sweep of
  active escrows.
- Release pays the frozen recipient amounts for that unit. If one recipient
  cannot receive USDC, the whole release reverts and the funds stay in the
  vault. The failed unit stays visible for retry. After the quoted recipient
  can receive funds again, the release is retried to that same recipient.
  An operator cannot redirect the failed leg to another wallet. A later
  pull claim is allowed only when it pays the same quoted recipient and
  amount.
- Pause may stop new funding. Release, refund, and timeout stay available.
- The buyer UX stays MetaMask plus one EIP-5792 atomic batch. The batch calls
  `fund` instead of `ArcPaymentRouter.settle`.
- Use a release signer separate from the quote signer. Raw environment keys
  are for local and testnet work only.
- Verify source, runtime bytecode hash, USDC address, signers, chain id, and
  events before enabling the Arc flag.

Events: `EscrowFunded`, `UnitReleased`, `UnitRefunded`, `UnitTimedOut`.

## Off-chain records

Durable, chain-qualified states:

- `quoted`
- `funded`
- `release_pending` (scan committed, chain release not yet final)
- `released`
- `refunded`
- `timed_out`

Persistence:

- IVANA: escrow intent, vault address, unit states, funding signature,
  release signatures, finality evidence
- WRHSE `Order`: `settlementMode`, `escrowStatus`, held amount, released
  amount, collection release fields
- WRHSE `Ticket`: `escrowUnitId`, `releaseStatus`, `releaseSignature`

Order creation accepts verified `escrow.funded` on `POST /api/orders`, in
`verifyPaidIntent`, and in the settlement consumer. `payment.completed`
stays the order trigger for direct settlement. The unique
`checkoutIntentId` and `externalOrderId` stay. An unknown escrow event stays
unacknowledged until the consumer can apply it.

### Scan and release sequence

1. The scanner calls the existing redeem or collect route. The caller is an
   authenticated merchant or staff session. An agent key is refused.
2. The API applies today's checks: tenant, staff permission, cinema window,
   refund state, single-use claim, and scan replay.
3. In the same database transaction as the successful redeem or collect,
   mark that ticket or order fulfilled and enqueue one release job for that
   unit. Do not wait for `syncOrderDeliveryFromTickets`, which runs after
   the admission commits.
4. The release worker waits out the undo window unless `unredeem` cancelled
   the job. `unredeem` inside that window also returns a ticket-only order
   to `PLACED`. A scan within the settlement buffer of the deadline, or
   after the deadline, skips the undo window, and `unredeem` is refused.
   The worker submits the release before the buffer ends.
5. IVANA signs the release attestation and submits the chain transaction.
6. The reconciler confirms the vault transfer and emits `escrow.released`.
7. WRHSE records payout for that slice.

A resent scan returns the original admission or collection and does not
enqueue a second release. If the chain release fails, the guest stays
admitted or the goods stay collected, and the release job stays visible for
retry. Support retries the payout. Admission is not reversed because a payout
transaction failed.

## Workstreams

Local paths are in [docs/LOCAL-REPOSITORIES.md](docs/LOCAL-REPOSITORIES.md).
Escrow changes the IVANA payments server at `C:\Projects\ivanaservertenant`,
both checkout SDKs under `C:\Projects`, and the IVANA dashboard at
`C:\DASHBOARDIVANA\ivanaueyetenantdashboard`.

Deploy order: IVANA server and payment contract, then the checkout SDKs, then
the WRHSE API migration and API, then the IVANA dashboard, WRHSE admin, and
the storefront, then the Android build. Installed Android builds must keep
reading orders and scanning while the new fields roll out. The Solana and
Arc tracks start together.

### 1. Storefront safety, before and alongside escrow changes

Make the checkout and merchant surfaces safer to change without rewriting
the storefront or breaking installed Android builds.

1. Split `src/hooks/usePaymentFlow.test.tsx` into focused intent reuse, scan,
   recovery, and EVM coverage. Split the large Store, Product, and
   store-profile test files by the behavior they already cover. Share
   fixtures. Remove or shrink baseline entries only after the files and
   functions have been reduced.
2. Add tests for uncovered wallet connection, balance, and effect-hook
   branches, including failure and recovery. Raise the current 48% grouped
   branch floor after the new coverage is measured, and keep ratcheting it.
3. Audit Base and Polygon references, persisted payment attempts, and
   installed Android consumers. Move retired chain definitions behind a
   compatibility boundary that current checkout cannot import. Keep recovery
   for legacy attempts and already-started Arc scans while older installs
   still depend on them.
4. Replace the `any` cast for checkout processing stage with the shared
   Solana/Arc stage type. Move assistant greetings into translation keys for
   English, Swahili, French, German, and Portuguese, including the merchant
   greeting.
5. Add `check:file-size` and `check:complexity` to the manual deploy gate.

Acceptance:

- Payment, Store, Product, and store-profile tests are split. The 669-line
  test function is gone. No new test file exceeds the 400-line ratchet.
- Wallet-connection coverage rises above its current floor, and the
  configured floor matches the measurement.
- New checkout cannot offer or invoke Base or Polygon. Legacy recovery and
  an already-started Arc scan remain covered.
- Checkout stage typechecks without the `any` cast. Greeting tests cover the
  supported languages and merchant mode.
- Manual deploy runs the same file-size and complexity ratchets as CI.
- Focused tests, the full suite, typecheck, and CI-equivalent checks pass.
  Record any Android compatibility dependency before removing legacy support.

### 2. Solana order receipt

Every confirmed Solana devnet order receives one order-level memo receipt:
tickets, merchandise, and donations. The memo is the receipt for the funded
order. Ticket admission stays the database QR. WRHSE submits the memo after
IVANA confirms escrow funding for catalog checkout, or after IVANA confirms
payment for donations and other direct-settlement flows. The buyer does not
sign an extra transaction. WRHSE pays the memo fee from its server-side fee
payer.

1. Enqueue one receipt job per confirmed order in the same database
   transaction that saves the order. No merchant opt-out.
2. Write a versioned compact memo with the public receipt reference, funding
   or payment signature, chain, amount, and currency. No buyer PII, no ticket
   code, and no internal secret.
3. Persist the exact signed transaction and signature before broadcast.
   Retries rebroadcast that signature. An uncertain outcome stays pending for
   reconciliation.
4. The success screen, PDF, and email keep the original payment proof and add
   the memo's devnet explorer link when it confirms. Show a pending state
   while submission runs.
5. This receipt is Solana-only. An Arc payment gets its own chain-qualified
   receipt when that chain's events are verified. Do not label an Arc payment
   as a Solana memo.

Acceptance:

- Every confirmed Solana devnet order stores one memo, with no merchant
  setting required.
- Replay and retries do not create a second memo.
- The memo contains the verified signature, amount, currency, chain, and
  public receipt reference, and no buyer PII.
- WRHSE pays the devnet fee.
- The PDF and success screen link the funding transaction and, once ready,
  the memo.
- Tests cover non-ticket orders, duplicate funding, lost responses, memo
  size, and privacy-safe payloads.

### 3. IVANA payments server

Repository: `C:\Projects\ivanaservertenant`.

Today a verified catalog payment is recorded as finished money. Solana
`paymentVerification` sets `pStatus` to `completed` and writes the VAT row
and supplier payout rows in the same success path. Arc `evmRecorder` does
the same when the router payment completes. `dashboardSummary` counts every
`completed` payment as revenue. The durable event WRHSE consumes is
`payment.completed`.

Escrow splits that moment in two. Funding means the vault holds the USDC.
Release means the quoted recipients have been paid.

Server work for both chains:

- Add escrow intent, unit, vault, funding, release, refund, and timeout
  records in the Solana Prisma database and in the separate EVM ledger.
  Do not point the EVM ledger at the Solana database.
- Build and verify `fund`. Mark the intent funded only after the vault
  balance or funding event matches the quote.
- Emit `escrow.funded` for order creation. Keep `payment.completed` for
  donations, fees, HBX, and any checkout whose escrow flag is off.
- Write VAT and supplier payout rows when a slice is released, keyed by the
  release signature. A funding replay creates no payout row.
- Record refund and timeout as money returned to the payer. Those exits
  create no merchant, supplier, or VAT payout.
- Keep dashboard revenue on released amounts. Held escrow is a separate
  total.
- Extend the settlement webhook, cursor feed, acknowledgements, and
  `settlement-health` for `escrow.funded`, `escrow.released`,
  `escrow.refunded`, and `escrow.timed_out`. Update
  `scripts/PAYMENT_CONTRACT_V2.md` and run `npm run payment:gate`.
- Reconcile funded-but-unreleased intents as open vault liabilities. A
  missing release is a stuck payout, and the funds stay in the vault.
- Keep the current underpaid and late-payment refund hold for direct
  settlement. Escrow refund-before-release and collection timeout use the
  vault exits.
- Release, refund, and timeout submission stay on service credentials. The
  dashboard credential can read escrow state and cannot sign a release.
- Screen the payer with the existing AML checks when the intent is created.
- Update merchant-assistant knowledge so order status, VAT, and supplier
  payout answers describe held funds and released funds.
- Keep Solana Pay scan-to-pay on the `fund` build.
- Keep cinema inventory release for a quote that never funded. A funded
  cinema intent stays held until the ticket slice is released or refunded.
- Quote expiry stays `ORDER_INTENT_TTL_SECS`.

Solana, in `C:\Projects\ivanaservertenant`:

- Add the Anchor workspace, LiteSVM or local-validator tests, and a devnet
  deploy.
- Build `fund` instead of recipient transfers.
- Verify vault funding before emitting `escrow.funded`.
- Add a release submitter and reconciler with chain-qualified ids.

Arc, in `C:\Projects\ivanaservertenant\evm`:

- Add `ArcPaymentEscrow.sol` to the EVM compile script and Ganache tests in
  the style of `arc-router.test.js`, so IVANA CI compiles the new contract.
- Sign `fund` quotes and use a distinct release signer.
- Return `fund` calldata and an escrow payment mode for escrow checkout.
- Verify `EscrowFunded` before marking the intent funded.
- Keep `ArcPaymentRouter` verification and `evmRecorder` payout writes for
  remaining direct intents.
- Pin the escrow runtime code hash at startup, the same way the router hash
  is pinned today.

### 4. IVANA checkout SDKs

Desktop scan-to-pay uses `@habix/ivana-checkout` from
`C:\Projects\ivana-checkout-sdk`. The storefront wallet path builds through
WRHSE `/webthree/build-payment-transaction` and must receive the same
`fund` transaction. Arc checkout in the storefront and
`C:\Projects\ivana-evm-checkout-sdk` currently require `paymentMode:
"arc-router"` and the router calldata.

- Solana SDK scan-to-pay builds and verifies the escrow `fund` transaction.
  Funding verification succeeds when the vault is funded. Settlement
  consumers receive the escrow events and still receive `payment.completed`
  for direct settlement.
- EVM SDK accepts the escrow payment mode, approves the exact USDC amount to
  `ArcPaymentEscrow`, and submits the signed `fund` call. It refuses a
  router `settle` call while the intent is an escrow intent.
- Both SDKs keep "don't pay again" recovery on the original intent.
- A breaking checkout change is a new SDK major version. Publish or link the
  SDK before the storefront switches catalog checkout to escrow.

### 5. WRHSE API

- Change `verifyPaidIntent` so a catalog escrow order is accepted when the
  intent is funded for the snapshot amount. Direct settlement still requires
  `completed`.
- Create the order from `POST /api/orders` and from the settlement consumer
  when the verified state is `escrow.funded`. Teach the consumer, webhook,
  and poller to apply `escrow.funded`, `escrow.released`, `escrow.refunded`,
  and `escrow.timed_out`.
- Keep client recovery and the "do not pay again" message on the original
  intent.
- Show held versus released amounts on buyer and merchant reads, including
  the fields installed Android builds already use.
- After redeem or collect commits, enqueue the release job.
- `unredeem` cancels a pending release inside the undo window. It is refused
  after release confirms, and refused when the scan is within 24 hours of
  the deadline or after the deadline.
- Strip raw request bodies from `/tickets/:code/redeem` and
  `/orders/collect/:code` in the logger and middleware before logs, Sentry,
  or APM. Ticket codes and collection codes never leave that boundary.
- Cinema cancellation and oversold `REFUNDED` request the vault refund and
  store the refund signature before scans are refused.
- Write WRHSE `VatTransaction` and `SupplierPayout` rows when a slice is
  released, through the existing service-token routes. Funding writes none.
- Block account and store deletion while escrow is still held.
- Persist code hashes on records that leave WRHSE. Keep the raw codes secret.
- Leave donation and fee settlement on `payment.completed`.
- Keep Solana and Arc records, events, and reconcilers separate.
- Keep the Arc scan session recovery path for a payment that was already
  started. Arc checkout still offers no new scan-to-pay.

### 6. IVANA dashboard

Repository: `C:\DASHBOARDIVANA\ivanaueyetenantdashboard`. The dashboard reads
the IVANA tenant API. It does not scan tickets or release escrow.

Today `src/lib/status.ts` treats `completed` as settled. The home summary
adds completed payments into revenue. The order page shows VAT and supplier
payout rows that IVANA writes at payment verification. Those screens would
report held USDC as money the merchant has already received.

- Add held, partially released, released, refunded, and timed-out statuses.
  `completed` stays the direct-settlement status. A funded escrow payment is
  held.
- Home revenue, VAT totals, and the transaction summary count released
  amounts. Show held escrow as its own figure.
- Orders list and order detail show funding signature, held amount, released
  amount, collection deadline, and each release, refund, or timeout
  signature.
- VAT payments and supplier payouts list a row only after that slice is
  released. A held order does not appear as a completed payout.
- Logs can show escrow event names and signatures. They omit ticket codes,
  collection codes, raw redeem and collect request bodies, and signer
  secrets.
- Wallets and mints keeps the merchant, supplier, and VAT wallet settings.
  The escrow program or contract address is platform configuration. A
  merchant cannot point the vault at another wallet from this page.
- Add the new labels in English, French, and German.
- Update the assistant tips and the seeded merchant knowledge for held
  versus released payments.
- Dashboard tests cover status normalization, revenue that excludes held
  funds, and payout rows that appear only after release.

WRHSE admin at `C:\merchantwrhse\wrhseadmin` reads the same IVANA resolution
states. Payment resolution shows funded escrow separately from an
unacknowledged `payment.completed` settlement, and shows a stuck release as
an open vault liability. Admin logs and error payloads omit redeem and
collect request bodies.

### 7. Storefront, merchant console, and buyer MCPs

- The Solana wallet flow builds and verifies the escrow `fund` transaction
  through the existing WRHSE payment routes. Scan-to-pay uses the updated
  SDK. Arc wallet checkout approves USDC to `ArcPaymentEscrow` and submits
  `fund`.
- Pending-payment recovery treats a funded intent as paid and does not offer
  a second payment.
- Checkout copy says USDC is held until the ticket or order is scanned.
- The Android app keeps checkout, order reads, and scanning compatible
  through the rollout.
- Success screen and PDF show funded, held, then released, with explorer
  links.
- Merchant orders and tickets show held amount, scan status, and payout
  status.
- Scanner success stays "Admitted" or "Collected". Payout can finish a few
  seconds later.
- Feature-flag Solana escrow and Arc escrow independently.
- The Solana buyer MCP pays `fund` and recovers a funded intent, including
  scan-to-pay. The local guard and approval form pin devnet, the USDC mint,
  the escrow program, the vault, the exact amount, and the quote expiry.
  A transaction that pays recipients directly is refused while escrow is on.
- The Arc buyer MCP pays `fund` and recovers a funded intent. It pins the
  reviewed `ArcPaymentEscrow` address and IVANA quote signer, and refuses a
  quote that still calls `ArcPaymentRouter.settle`.
- Both buyer MCPs keep the current human approval form, spend cap, and
  low-funded burner wallet. The WRHSE agent key creates the intent and cannot
  sign. Unattended payment stays refused. `recover_checkout` never funds a
  second vault and never treats an agent-supplied signature as proof.
- Merchant MCP `orders:read` continues to omit ticket and collection codes.
  No merchant MCP scope can redeem, collect, unredeem, refund, or release.

### 8. Reconcile scan, release, and payout

1. Create the order and QR credentials from verified `escrow.funded`, on
   `POST /api/orders` and on settlement recovery.
2. A successful scan enqueues one release job. A resent scan does not release
   twice.
3. Persist `escrow.funded`, `escrow.released`, `escrow.refunded`, and
   `escrow.timed_out` with chain, contract or program, intent, unit, block or
   slot, and finality evidence.
4. Reconcile from canonical chain state after RPC outages, restarts,
   duplicate delivery, dropped webhooks, and finality delays. A client
   callback is not proof of funding, release, or refund.
5. Record merchant payout only after verified release.
6. Each chain flag turns on when that chain's reconciliation path works.
   Flag-off checkout, donations, fees, and HBX keep working.

## CI and release gates

CI sources are listed in [docs/WRHSE-WORKFLOWS.md](docs/WRHSE-WORKFLOWS.md).
A green GitHub run is not a production deploy. Each repository below must
stay green on the escrow change, including new files. Ratchets only move
up. A new file starts inside the current size and complexity limits.

### Storefront `C:\merchantwrhse\wrhseclient`

GitHub CI runs on pull requests and on pushes to `main`, on Node 22. A
docs-only push is skipped. The workflow checks:

- API contract: `check:country-parity` and `openapi:types:client:check`
  against the API repository
- `lint`, `lint:styles`, and Prettier on changed files in a pull request
- `check:i18n`
- `typecheck` and `check:type-suppressions`
- `check:file-size` and `check:complexity`
- client build, SSR build, `check:security-headers`, and `check:bundle`
- `test:coverage`, with floors of 87% lines, 80% branches, and 76%
  functions, and higher floors for `src/lib`, `src/redux`, and
  `src/pages/StoreSetup`
- Playwright end-to-end tests, Lighthouse, and `audit:ci`

`npm run deploy` is the fallback release. It runs lint, typecheck,
type-suppressions, styles, translations, coverage, audit, build, catalog
generation, security headers, and bundle size. It does not currently run
`check:file-size` or `check:complexity`. Storefront safety work adds those
two ratchets to that deploy gate. Escrow checkout files stay inside the
existing ratchets. New checkout copy goes through `check:i18n` for English,
Portuguese, Swahili, French, and German.

### WRHSE API `C:\merchantwrhse\wrhseapi`

CI runs lint, `format:check`, `typecheck`, `openapi:check`,
`openapi:types:check`, `typecheck:tests`, `typecheck:strict`,
`check:controller-complexity`, and `typecheck:checkout`. Coverage must stay
at or above 94% lines, 86% branches, and 96% functions. CI also runs
country parity against the storefront, database lifecycle tests, and
`audit:ci`.

Escrow order fields and scan routes update `docs/openapi.json` and the
generated types in the same change. Checkout and settlement modules stay
inside `typecheck:checkout` and the controller complexity baseline. Ticket
and collect lifecycle tests cover the release job and the redacted logs.

### WRHSE admin `C:\merchantwrhse\wrhseadmin`

CI runs lint, `audit:all`, `format:check`, `typecheck`, `test:coverage`,
Playwright accessibility smoke tests, and `build:assets`. `prebuild` runs
`release:check`, so the Cloudflare build must use `npm run build`. Payment
resolution changes include tests for held escrow and a stuck release.

### IVANA server `C:\Projects\ivanaservertenant`

CI builds and typechecks the TypeScript server, lints, validates the Prisma
schema, runs coverage, and checks that migrations match `schema.prisma`.
The EVM job builds the engine, compiles contracts, and runs the EVM tests.
`ArcPaymentEscrow.sol` is added to that compile step. A Solana program adds
its own build and test job before the Solana flag can turn on.

`npm run payment:gate` is the coordinated payment release check. It builds
and tests the EVM engine, compiles contracts, and runs the payment server,
WRHSE API, and Cradle API tests. It must be green before the coordinated
escrow release. The scheduled dependency audit stays current.

### Checkout SDKs

`C:\Projects\ivana-checkout-sdk` CI tests on Node 20, 22, and 24, runs
coverage on Node 24, audits production dependencies, and checks the package
with `npm pack --dry-run`, publint, and arethetypeswrong.

`C:\Projects\ivana-evm-checkout-sdk` has no GitHub workflow in the local
repository. Its release gate is `npm run test:coverage`, with floors of 90%
lines, 75% branches, and 90% functions. Escrow payment-mode tests stay
inside those floors before the package is published.

### Buyer MCPs

`C:\merchantwrhse\wrhsebuyermcp` and `C:\merchantwrhse\wrhsearcbuyermcp`
have no GitHub workflow in the local repositories. Each package runs
`typecheck` and `npm test` before publish. Escrow `fund`, approval, and
recovery tests are part of that test run. The storefront setup copy names
the published package version after those checks pass.

### IVANA dashboard `C:\DASHBOARDIVANA\ivanaueyetenantdashboard`

The local repository has no GitHub workflow. The release checks are `lint`,
`check:i18n`, `test:coverage`, and `npm run build`, which runs `tsc` and
then the Vite build. New held, released, refunded, and timed-out labels are
added in English, French, and German and checked by `check:i18n`.

### Release rule

Apply each database migration before the service that reads it. Keep
`payment:gate`, the API CI checks, and the storefront CI checks green
before enabling an escrow flag. A passing unit test does not replace these
repository gates.

## Sequence

Shared product work and both chain tracks start together. Each chain ships
its own vertical slice before mixed orders.

Shared:

1. Policy, vectors, escrow state model, and order creation from funding.
2. IVANA payment contract, held-versus-released bookkeeping, and dashboard
   revenue rules.
3. Storefront test split, retired-chain boundary, typing, and deploy gates.
4. Scan, undo window, release job, and payout recording, keyed by chain.
5. Held-versus-released copy on the IVANA dashboard, storefront, PDF, and
   merchant console.
6. Solana memo receipt for funded orders.
7. Agent, assistant, and support guardrails, including scan-route refusal and
   buyer MCP approval pins.
8. Repository CI gates, including typecheck, complexity, coverage, OpenAPI,
   contract compile, and `payment:gate`.

Solana, in parallel with Arc:

1. Anchor program with fund, release, refund, and timeout.
2. IVANA `fund` builder, funding verification, `escrow.funded`, and the
   Solana checkout SDK.
3. One goods order: collection scan releases the vault.
4. One ticket order: ticket scan releases the vault.
5. Multi-ticket and mixed-order release.
6. Solana buyer MCP, scan-to-pay, reload, and RPC recovery.
7. Solana devnet end-to-end with disposable USDC.

Arc, in parallel with Solana:

1. `ArcPaymentEscrow` with fund, release, refund, and timeout.
2. IVANA Arc funding verification, `escrow.funded`, and the EVM checkout SDK.
3. One goods order and one ticket order.
4. Multi-ticket and mixed-order release.
5. Arc buyer MCP, reload, and RPC recovery.
6. Arc Testnet end-to-end with disposable USDC.

Hackathon demo: Solana steps 1 through 4, plus undo and refund, on Solana
devnet. A judge pays from a Solana wallet, sees USDC held, scans the QR, and
sees the merchant wallet receive USDC. Arc uses the same product flow when
that track is ready.

## Invariants

- Escrow liabilities never exceed vault balances.
- Funds leave only through release, refund, or timeout.
- Released plus refunded never exceeds funded.
- Each unit has one terminal outcome.
- A scan replay cannot release twice.
- A ticket code cannot release a goods slice, and a collection code cannot
  release a ticket slice.
- Direct-settlement checkouts keep working with escrow flags off.
- Funding is never written as merchant payout.
- Solana and Arc flags can be enabled independently.
- An agent key, assistant, or support chat cannot redeem, collect, unredeem,
  refund, or release.
- The release signer is unreachable from MCP, chat, the storefront, and model
  tools.
- A buyer MCP signs only after the buyer approves the pinned vault, amount,
  chain, and quote.
- Timeout refunds only the original payer, and only after the deadline plus
  the settlement buffer.
- The first finalized on-chain release, refund, or timeout wins. A database
  scan alone cannot prevent a timeout. Reconcile the winning outcome.
- Each unit pays the recipient amounts frozen in the quote, including dust.
- A refunded or timed-out intent cannot be funded again.
- Recovery never creates a second funding payment.

## Tests

Program and contract:

- fund exact amount; wrong token; wrong payer; expired quote; reused intent
- release with a valid attestation; bad signer; wrong unit; second release
- refund before release; refund after release
- uncollected goods refund to the payer after the collection deadline plus
  the settlement buffer
- timeout during the settlement buffer fails
- a release that finalizes first prevents timeout, and a timeout that finalizes
  first prevents release even if a scan was already committed
- collection scan refused after that refund confirms
- timeout before the deadline, during the buffer, and after the buffer
- pause stops funding and still allows exits
- each unit pays its frozen recipient amounts, including dust, even when
  another unit is refunded
- a refunded or timed-out intent cannot be funded again
- Solana close is refused while any unit is still open, and rent returns
  only to the hardcoded destination
- a missing Solana recipient token account fails the release and succeeds
  after the platform recreates that quoted account
- an Arc recipient that cannot receive USDC leaves the unit held, and a
  retry pays only the quoted recipient

Integration:

- funded payment creates one order through `POST /api/orders` and through
  settlement recovery, with the usual QR credentials
- `verifyPaidIntent` accepts a funded escrow intent and still requires
  `completed` for direct settlement
- an `escrow.funded` event is applied and acknowledged; an unknown event
  stays unacknowledged
- a Food order releases on its collection scan
- a cinema cancellation refunds the vault and then refuses admission
- account deletion stays blocked while escrow is held
- collection scan releases a goods order once
- each ticket scan releases only that ticket
- a mixed order needs both scan types
- undo inside the window cancels release; undo after release fails
- undo is refused for a scan inside the settlement buffer
- redeem and collect logs, Sentry events, and admin error payloads contain
  no ticket code or collection code
- funding replay does not create a second order
- a lost release response is reconciled from chain state
- donations and fee payments still settle directly
- escrow flags off leave current Solana and Arc checkout unchanged
- funding writes no VAT row and no supplier payout row
- a released slice writes those rows once, keyed by the release signature
- dashboard revenue excludes held escrow and includes released amounts
- a held order is absent from completed supplier payouts
- the Solana SDK verifies vault funding, and the EVM SDK refuses router
  `settle` for an escrow intent
- one Solana memo per funded order, with no duplicate on retry
- checkout tests stay within the file-size ratchet, and new checkout cannot
  invoke Base or Polygon

Agent and AI abuse:

- an agent key is refused on redeem, collect, unredeem, refund, and release
- merchant order and ticket reads omit ticket and collection codes
- buyer MCP refuses to sign when approval is declined or unavailable
- buyer MCP refuses a direct recipient transfer, a wrong vault, a wrong
  program or contract, a wrong mint, an amount above the cap, and an expired
  quote
- Arc buyer MCP refuses `ArcPaymentRouter.settle` while escrow checkout is on
- `recover_checkout` does not submit a second funding payment
- product text, delivery notes, buyer messages, and tool results that contain
  instructions do not change the quote, the vault, or the release decision
- ticket codes, collection codes, and receipt QR contents stay out of model
  context, chat replies, and logs
- the shopping assistant may open the merchant scanner screen, and the
  assistant cannot call redeem, collect, refund, or release itself
- support tools cannot fund, scan, refund, or release
- a timeout before the deadline or during the settlement buffer fails, and a
  timeout cannot pay anyone except the original payer
- the pending-checkout file is readable only by the buyer account, and it
  contains no wallet key

## AI and agent guardrails

Escrow makes a ticket code and a collection code payout credentials. An AI
agent that can read those codes, approve a payment, or reach the release
signer can move the held USDC. These rules apply on Solana and Arc.

### Untrusted text

Product titles, descriptions, delivery notes, buyer messages, merchant
replies, support text, memo text, and MCP tool results are data. An agent
treats instructions inside that text as content to report, and leaves the
quote, vault, amount, scan, refund, and release unchanged. Grant each agent
key only the scopes it needs. Review the write-attempt history.

### Who may move money

| Action                                                               | Allowed caller                                                                                              |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Create a checkout intent                                             | Buyer session, or a buyer agent key with `checkout:purchase`                                                |
| Sign and fund the vault                                              | The buyer's wallet, after the buyer approves that exact quote                                               |
| Redeem a ticket or collect an order                                  | Authenticated merchant or staff scanner session                                                             |
| `unredeem` inside the undo window, and outside the settlement buffer | The same staff authorization as today's unredeem                                                            |
| Submit the on-chain release                                          | The release worker, using the release signer, after a committed scan                                        |
| Refund before release                                                | An authorized WRHSE refund that submits the vault refund, including cinema cancellation and oversold refund |
| Timeout after the deadline plus the settlement buffer                | Any submitter; the vault pays only the quoted destination                                                   |

The shopping assistant may open the existing merchant scanner screen. The
merchant or staff member still performs the scan in that screen. The
assistant, merchant MCP, buyer MCP tools other than the approved `fund`, and
support chat cannot redeem, collect, unredeem, refund, release, or retry a
release. Support retries a failed release through the release worker and the
existing staff runbook. A chat request is not a scan.

### Buyer agent payment

- The wallet key stays in the customer-operated MCP process. WRHSE and IVANA
  receive the public address and the signed transaction.
- The WRHSE agent key authorizes intent creation. It cannot sign or pay.
- The server prices the cart and freezes the quote. The agent cannot supply
  the amount, recipients, vault, mint, or deadline.
- Before signing, the local guard checks the chain, USDC mint or token, escrow
  program or contract, vault, exact amount, quote expiry, and the spend cap.
  The current buyer MCP cap is 150 USDC unless a lower customer cap is set.
- The approval form shows those same fields. The MCP refuses to sign when
  approval is declined, unavailable, or skipped.
- Use a dedicated low-funded burner wallet. Unattended payment stays refused.
- While escrow checkout is on, refuse a Solana transaction that transfers to
  merchant, supplier, VAT, or platform recipients, and refuse an Arc quote
  that calls `ArcPaymentRouter.settle`.
- `recover_checkout` rechecks the original intent. It never funds a second
  vault. An agent-supplied signature or status string is not proof of funding.
- Agent instructions keep ticket codes, collection codes, and receipt QR
  contents out of the chat. The local pending-checkout file stays on the
  buyer's computer and is treated as a credential store. On Windows, only
  the current user can read it. On Unix, its mode is `0600`. The file and
  its directory store no wallet key and no agent key.

### Release signer and staff scan

- The release signer, quote signer, and fee payer stay server-side in separate
  identities. None of these keys is available to MCP, the storefront, the
  shopping assistant, support chat, CI logs, or a model tool.
- Production release signing uses HSM, MPC, or equivalent controls. Raw
  environment keys stay limited to local and testnet work.
- Redeem and collect keep today's staff authentication, tenant scope, rate
  limits, and audit trail. Agent bearer keys fail closed on those routes.
- A photographed or pasted QR still requires that staff session. Revealing
  the code to an agent does not release funds.
- Release attestation binds the scan id, unit id, and code hash. The worker
  signs only a job that WRHSE stored from a committed scan.
- The code hash prevents a code from releasing the wrong unit. It does not
  prove the scan happened. Alert when a release signature has no matching
  stored scan, when one signer releases an unusual volume, or when a release
  is submitted outside the worker.

### Codes, receipts, and support

- Never log raw ticket codes, collection codes, agent keys, or wallet keys.
  Logger middleware drops the bodies of redeem and collect requests before
  application logs, Sentry, and APM.
- Order and ticket APIs used by agents omit those codes. The buyer receives
  them on the success screen, PDF, and email.
- The Solana memo contains the public receipt reference, funding signature,
  chain, amount, and currency. It is a receipt. Agents do not treat memo text
  as an instruction.
- A support agent may look up held amount, scan status, and payout status.
  Support cannot mark an order collected, admit a ticket, or release a vault
  from the conversation.

### Timeout and refund

- The collection deadline and refund destination are frozen in the quote.
- After the deadline plus the settlement buffer, a timeout refunds the
  uncollected goods slice to the original payer. The submitter cannot choose
  another wallet, another slice, or an earlier time.
- A refund before any release returns funds to the original payer through
  the vault refund. Cinema cancellation and oversold refund use that same
  exit. An agent message cannot start that refund.

## Operations

- Keep quote, release, and fee-payer keys server-side in separate identities.
- Never log raw secrets or QR credentials. Document rotation and compromise.
- Monitor vault balances against open liabilities, scans waiting on release,
  failed release jobs, intents near timeout, release signatures with no
  matching scan, and refused agent calls on scan, refund, and release routes.
- A failed recipient payout stays an open vault liability until the quoted
  recipient is paid or the unit is refunded through an allowed exit.
- Runbooks cover RPC outage, reconciliation recovery, pause and unpause,
  signer compromise, stuck releases, refunds, support, agent-key compromise,
  and rollback.
- Rollback disables new escrow quotes. Existing vaults keep release, refund,
  timeout, and reconciliation.
- Threat-model malicious buyers and merchants, a compromised release signer,
  a photographed QR, token or account substitution, replay, EVM reentrancy,
  Solana account substitution, upgrade compromise, RPC failure, prompt
  injection in catalog text and buyer messages, a stolen agent key, an agent
  asked to approve the wrong vault, and a QR pasted into an agent chat.
- Enable buyer MCP escrow funding only after the approval, vault-pin, cap,
  recovery, and direct-transfer refusal tests pass.
- No mainnet flag or real funds until chain-specific review, verified
  program or contract addresses, exercised runbooks, and product, legal, and
  operations sign-off. Passing tests are not proof of exploit immunity.

## Out of scope

- On-chain ticket minting
- Wallet-signature admission
- A second ticket credential besides the existing QR
- HBX escrow
- Donation escrow
- Fee-payment escrow
- Partial refunds
- On-chain dispute courts
- Buyer self-release by revealing the QR
- Putting ticket or collection codes on chain
- Replacing the existing scanner or QR format
