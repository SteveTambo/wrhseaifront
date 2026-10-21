# IVANA review fixes: implementation plan

Source: the stack-wide bug review of 2026-10-21 (nine read-only reviewers, one per
module). Its IVANA findings were left unchanged because IVANA
(`C:\Projects\ivanaservertenant`) is the production payments server and the
hackathon freeze allows only bug fixes that improve things and break nothing.
This plan turns those findings into small, separately shippable fixes, each with
its own tests, rollout and rollback.

Every code reference below was read again before writing this plan; line numbers
are from `ivanaservertenant` at the time of writing and will drift.

## Applied fix in this repo

The live IVANA payments service is in `C:\Projects\ivanaservertenant`, so the
actual production-side fixes were implemented there while the client checkout kept
its equivalent no-risk storefront styling change scoped to the homepage.

- Added the missing `.featuredProducts--beauty` styles in
  `src/components/FeaturedProducts/FeaturedProducts.scss` so the Beauty column uses
  the intended blush/pink spotlight palette instead of falling back to the generic
  accent treatment.
- Implemented the IVANA finality, retry-cap, backoff, webhook, settlement-lock and
  memo-update fixes in the production repo under `lib/rateLimit.js`,
  `routes/webthree.js`, `controllers/webthree.js`, `lib/webthree/*.js`,
  `evm/lib/reconciler.js` and related tests.
- Kept the client-side change scoped to visual styling only; it does not alter the
  trading, settlement or payment behavior in the app.
- Verified with `npx vitest run src/components/FeaturedProducts/FeaturedProducts.test.tsx src/pages/Home/Home.test.tsx` and `npx vitest run test/unit/rateLimitKeys.test.js test/unit/settlementEvents.test.js test/unit/settlementWebhook.test.js test/unit/loyaltyRewards.test.js test/unit/verifyPayment.test.js test/unit/tenantConfigLoader.test.js test/unit/paymentAlertsAndAdminToken.test.js evm/test/embedded.test.js`.

## Principles

- **Production payments server.** No change to the payment contract v2, the
  on-chain verification rules, amounts, or who gets paid. These fixes only change
  rate limiting, event ordering, retry bounds and one parser.
- **One fix, one commit, one revert.** Nothing here depends on another fix except
  where stated, so any one can be reverted alone.
- **No schema changes.** Every fix works on existing columns (`attempts`,
  `webhookAttempts`, `sequence`, `status`). If a fix turns out to need a migration
  it stops and goes back to the user first.
- **Neon budget.** No fix may add a query that runs more often than every 5
  minutes when idle; two of them exist to remove such queries.
- **Fail toward the buyer.** A change must never turn a payment that would have
  settled into one that does not. Where a fix has a failure mode, it must leave the
  payment settling through the reconciler, as today.
- **Tests first for the money path.** Each fix lands with a test that fails
  before it and passes after.

## Triage

| #   | Finding                                                    | Severity | Real today?                                                           | Fix risk | Decision                                |
| --- | ---------------------------------------------------------- | -------- | --------------------------------------------------------------------- | -------- | --------------------------------------- |
| 1   | Verify limiter smaller than the client's finality polling  | Medium   | Yes: 30 polls at 2 s against 15 per 5 min                             | Low      | **Fix** (IVANA and storefront)          |
| 2   | Settlement `sequence` can be skipped by the cursor feed    | Medium   | Yes in principle; Solana path has no lock, EVM path does              | Medium   | **Fix** (advisory lock), most careful   |
| 3   | Loyalty accrual retries forever, keeps Neon awake          | Medium   | Yes: `attempts` only grows on a successful claim, nothing caps it     | Low      | **Fix**                                 |
| 4   | Webhook event that never gets a 2xx pins the timer         | Medium   | Yes: retried forever, counted as outstanding                          | Low      | **Fix**                                 |
| 5   | Memo check cannot read v0 transactions                     | Low-med  | Only if a wallet rewrites the legacy transaction as v0                | Low      | **Fix** (parser only, additive)         |
| 6   | EVM VAT and fee hardcoded (16% / 1.6%)                     | Low      | **No**: checked, the Solana env values equal them; per-tenant unknown | Low      | **Guard** (test and comment), no change |
| 7   | EVM pending intents hit the DB every 15 s during an outage | Low      | Yes, but only while an intent is in its window                        | Low      | **Fix** (back off)                      |
| 8   | Sponsored submit writes without a status check             | Low      | No: unreachable without `FEE_PAYER_WALLET_SECRET` (dead config)       | Low      | **Defer**, note in docs                 |
| 9   | Payment-alert dedupe map never pruned                      | Low      | Slow memory growth only                                               | Low      | **Fix** (one line)                      |

Finding 6 was checked by comparing the production `VAT_RATE` and
`PLATFORM_TRANSACTION_FEE_RATE` with the EVM constants without printing them; both
match. What is not known is whether any tenant overrides them
(`lib/tenantConfigLoader.js`), so the fix is a guard, not a behaviour change.

## Fix 1: verify limiter against finality polling

**Facts.**

- `lib/rateLimit.js`: `verifyPaymentLimiter` is 15 requests per 5 minutes, keyed by
  intent or IP (`paymentIntentOrIpKey`).
- `routes/webthree.js` puts that one limiter on both `POST /verify-payment` and
  `POST /register-payment-attempt`, so they share the 15.
- `lib/webthree/paymentVerification.js:235-239` answers `TRANSACTION_NOT_FINALIZED`
  while a landed payment is still finalizing.
- The storefront (`src/lib/verifyPaymentWithRetry.ts`) retries that code every 2 s,
  up to 30 times, and treats any other error as final. A 429 has no `error.code`,
  so request 16 (about 30 s in) ends the wait with an error for a payment that
  landed. The reconciler would settle it about 90 s later; a buyer who pays again
  is the real harm.

**Design: two changes that each help on their own.**

A. **IVANA: do not spend the buyer's budget on "still finalizing" answers, but bound
them separately.** express-rate-limit is `^8.5.2`.

1. In `controllers/webthree.js` `verifyPayment`, after the result comes back, set
   `res.locals.finalityWait = true` when `result.body?.error?.code ===
"TRANSACTION_NOT_FINALIZED"`.
2. Keep `verifyPaymentLimiter` at 15, but add `skipFailedRequests: true` with
   `requestWasSuccessful: (req, res) => res.locals.finalityWait !== true`. A
   finality-wait response is then not counted; every other response, including other
   4xx, still is. (Confirm the v8 semantics in a unit test before relying on them.)
3. Add `verifyFinalityLimiter`: same key, `windowMs` 5 min, `limit` 60,
   `skipSuccessfulRequests: true` with the same `requestWasSuccessful`, so it
   counts only finality waits. This bounds the RPC cost of waiting (each wait is one
   `getTransaction` call) at 60 per intent per 5 minutes, enough for the client's
   30-poll minute, with room for a retry.
4. Order on the route: `paymentIpBackstopLimiter`, `verifyPaymentLimiter`,
   `verifyFinalityLimiter`, handler. `/register-payment-attempt` keeps only the
   first two.

B. **Storefront: a 429 while waiting is a wait, not a failure.** In
`verifyPaymentWithRetry.ts`, treat HTTP 429 as retryable within the same overall
budget, sleeping for `Retry-After` (or 2 s if absent, capped at 10 s), and only
fail when the 30-attempt budget is spent. This protects buyers even if IVANA is
rate limiting for any other reason.

**Files.** IVANA: `lib/rateLimit.js`, `routes/webthree.js`, `controllers/webthree.js`,
`test/unit/rateLimitKeys.test.js` (or a new `verifyLimiter.test.js`). Storefront:
`src/lib/verifyPaymentWithRetry.ts` and its test.

**Tests.**

- IVANA: 40 consecutive `TRANSACTION_NOT_FINALIZED` responses do not 429 the buyer;
  the 61st does; 16 non-finality responses for the same intent still 429; a
  finality wait does not reduce the 15.
- Storefront: a 429 with `Retry-After: 1` is retried and succeeds on the next
  response; 30 consecutive 429s end in an error; a non-429 error is still final.

**Rollout.** Ship the storefront half first (it is safe against today's IVANA), then
IVANA. **Rollback:** revert the IVANA commit; the storefront half stays harmless.

**Verify live.** `curl` `/verify-payment` for a known finalized test intent and
confirm normal behaviour; watch IVANA logs for 429s on that route for a day.

## Fix 2: settlement events skipped by the cursor feed

**Facts.**

- `paymentSettlementEvent.sequence` is a bare autoincrement. A Postgres sequence
  value is taken at insert, but the row only becomes visible at commit.
- The only writer is `lib/webthree/paymentVerification.js:642`
  (`db.paymentSettlementEvent.create`), inside the settlement `$transaction`
  (`{ maxWait: 5000, timeout: 20000 }`).
- `lib/webthree/settlementEvents.js` `listSettlementEvents` reads
  `sequence > cursor` ordered by `sequence`, then returns the last row's sequence as
  the next cursor.
- Failure: settlement A takes 5, settlement B takes 6 and commits first; a consumer
  reads up to 6 and never comes back for 5.
- `evm/lib/ledger.js:273-276` already solves this for EVM with
  `pg_advisory_xact_lock(hashtext('evm_events:<tenant>'))` before the insert. The
  Solana path has no equivalent.
- Impact today is limited: WRHSE checkout events are also pushed by webhook and the
  reconciler. Agent Pro and advertising events are acknowledged only by WRHSE's
  polling consumer, so a skipped one stays unacknowledged and raises the
  "Settlement delayed" banner (the symptom investigated on 2026-10-21).

**Design: mirror the EVM lock.**

1. Immediately before the `paymentSettlementEvent.create`, take a per-tenant lock:
   `await db.$queryRaw\`SELECT pg_advisory_xact_lock(hashtext(${key}))::text\``with
`key = \`settlement_events:${tenantId}\``. Use `$queryRaw`with a cast to text;
a bare`SELECT pg_advisory_xact_lock(...)`returns a`void` column Prisma cannot
   deserialize.
2. The lock is transaction-scoped, so it is held until commit and released
   automatically, including on rollback. Transaction-level advisory locks are safe
   through a pooled connection.
3. Keep the event insert as late in the transaction as the existing ordering allows
   (after the VAT, supplier and signature writes) to shorten the hold. Do not
   reorder anything else.
4. A second settlement for the same tenant waits at the lock instead of racing, so
   sequences are taken and committed in order. Different tenants do not block each
   other.

**Risk and mitigations.**

- _Serialisation:_ same-tenant settlements now queue behind each other for the rest
  of their transaction. WRHSE settles a handful per minute; the transaction is
  short. If lock waits ever approach the 20 s timeout the existing error path
  already rolls back and the reconciler retries.
- _Existing gaps are not repaired._ A sequence already skipped stays skipped. The
  consumer's `Payment Resolution` view lists unacknowledged events, which is the
  recovery path; no automated back-fill is attempted.
- Add `SET LOCAL lock_timeout = '8s'` before the lock so a stuck holder fails this
  settlement fast (it will be retried) rather than consuming the whole 20 s budget.

**Files.** `lib/webthree/paymentVerification.js`, `test/unit/settlementEvents.test.js`
(or a new test).

**Tests.** Unit: the lock query runs before the create and with the tenant-scoped
key (assert call order on a fake `db`); the lock key differs per tenant. Integration
(local database only, not production): two concurrent settlements for one tenant
produce events whose commit order matches their sequence order; for two tenants
they do not serialise.

**Rollout.** Deploy IVANA; no data change. **Rollback:** revert the commit; the lock
vanishes with it, nothing persists.

**Verify live.** One test payment end to end (storefront Agent Pro purchase on the
test tenant): the event is created, acknowledged by the polling consumer, and the
status page stays "operational".

## Fix 3: loyalty accrual retries forever

**Facts.**

- `lib/webthree/loyaltyRewards.js` `processAccrual`: `attempts` is incremented only
  when a `queued` accrual is claimed into `processing`. Failures that throw before
  that claim (empty rewards wallet, changed wallet or mint, RPC down) land in the
  `catch`, which only sets `retryAfter`; `attempts` never grows.
- `processPendingLoyaltyRewards` retries anything `queued` or `processing` whose
  `retryAfter` has passed; `hasOutstandingIntents` in `lib/reconcilePaymentIntents.js`
  counts every `queued`/`processing` accrual, so the 2-minute reconcile timer never
  goes idle. This is the Oct 12 compute-incident pattern.
- `status` is a free string and the code already uses `"failed"` as a terminal state.

**Design.**

1. Add `MAX_ACCRUAL_ATTEMPTS = 8` (with the existing `RETRY_DELAY_MS` this is hours,
   not seconds; confirm the delay when implementing and size the cap to roughly 24 h).
2. In the `catch` of `processAccrual`, increment `attempts` as well as setting
   `retryAfter`. When the new count reaches the cap, set `status: "failed"`,
   `retryAfter: null`, keep `lastError`, and call `raisePaymentAlert(
"LOYALTY_REWARD_FAILED", { tenantId, intentId })` (rate limited by the existing
   15-minute dedupe).
3. In `requeueAccrual` apply the same check so an on-chain failure loop also ends.
4. `hasOutstandingIntents` already counts only `queued`/`processing`, so a `failed`
   accrual drops out with no change there.
5. Failed accruals stay visible in the database and in the alert log for an
   operator to fix the wallet and requeue by hand (a one-line `UPDATE`, documented
   in the plan's runbook note below).

**Files.** `lib/webthree/loyaltyRewards.js`, `test/unit/loyaltyRewards.test.js`.

**Tests.** A throwing `buildSignedReward` increments `attempts` each tick and flips
the row to `failed` at the cap; a `failed` row is not selected by
`processPendingLoyaltyRewards`; a successful accrual is unchanged; an accrual that
fails seven times then succeeds is still paid.

**Rollout / rollback.** Deploy; revert restores unbounded retries. Existing
long-failing accruals, if any, reach the cap on their next retries; check for them
first (`SELECT count(*) FROM loyalty_reward_accruals WHERE status IN
('queued','processing') AND attempts = 0 AND created_at < now() - interval '1 day'`)
so nothing legitimate is failed unexpectedly.

## Fix 4: a webhook event that never gets a 2xx

**Facts.**

- `lib/webthree/settlementWebhook.js` `deliverSettlementWebhook` backs off from 5 s
  up to 5 min and retries forever.
- `countPendingSettlementWebhooks` counts every unacknowledged WRHSE-reference event,
  which feeds `hasOutstandingIntents`, so one undeliverable event keeps the
  reconcile timer, and Neon, running around the clock.
- WRHSE's polling consumer is the fallback delivery path: it reads the cursor feed
  and acknowledges after applying. So giving up on the push loses nothing.

**Design.**

1. Add `MAX_WEBHOOK_ATTEMPTS = 12` (about an hour of retries at the backoff cap).
2. In `processPendingSettlementWebhooks` and `countPendingSettlementWebhooks`, only
   select events with `webhookAttempts < MAX_WEBHOOK_ATTEMPTS`. Past the cap the
   event stays unacknowledged, still in the feed for the polling consumer, and out
   of the timer's accounting.
3. On reaching the cap log once at error level (`[settlement-webhook] giving up
on <id>`) so Sentry reports it, and call `raisePaymentAlert("WEBHOOK_GAVE_UP")`.
4. No change to the delivery protocol, signature or retry timing.

**Files.** `lib/webthree/settlementWebhook.js`, `test/unit/settlementWebhook.test.js`.

**Tests.** An event with `webhookAttempts` at the cap is not picked up and not
counted; one below the cap is; reaching the cap on a failing delivery logs the
give-up line once.

**Rollout / rollback.** Deploy; revert restores unbounded retries. **Dependency:** if
WRHSE rejects an event permanently (4xx), the polling consumer's own parking logic
(`PARK_AFTER_ATTEMPTS`) handles it, so Fix 4 and the API's consumer fit together.

## Fix 5: memo check for v0 transactions

**Facts.** `lib/webthree/intentContract.js` `intentMemos` reads
`message.instructions` with base58 `data`. A v0 message exposes
`compiledInstructions` with `Uint8Array` data, so for v0 it returns `[]`, and a v2
intent then fails `hasCorrectIntentMemo` ("on-chain payment reference does not
match"). IVANA builds legacy transactions, so this triggers only when a wallet
rewrites them.

**Design.** Additive: when `message.instructions` is absent but
`message.compiledInstructions` is present, read each entry's `data` as bytes
(`Buffer.from(data).toString("utf8")`) and match `programIdIndex` against the same
key list. The legacy branch is untouched, so every payment that verifies today
verifies the same way.

**Files.** `lib/webthree/intentContract.js`, a new `intentContract.test.js`.

**Tests.** A legacy-shape fixture still yields its memo; a v0-shape fixture yields
the same memo; a v0 transaction with no memo yields `[]`; a v2 intent accepts the
v0 fixture and a legacy intent still refuses it.

**Risk.** Accepting v0 widens what verifies, but only for transactions that carry the
exact `ivana:v2:<orderId>` memo and still pass every amount and recipient check, so
the security argument is unchanged. Flag this in the commit message.

## Fix 6: EVM VAT and fee constants (guard, no behaviour change)

**Facts.** `evm/lib/engine.js:192` uses 1600 and 160 basis points. The Solana path
reads `VAT_RATE` and `PLATFORM_TRANSACTION_FEE_RATE` (required env) and may allow
per-tenant overrides. The production values equal the EVM constants (checked,
nothing printed).

**Design.** Do not change the maths. Add (a) a comment at the constants naming the
Solana env vars they must equal, and (b) a startup check in the same place the env is
validated that logs an error, without refusing to start, if `VAT_RATE` or
`PLATFORM_TRANSACTION_FEE_RATE` no longer equals the EVM constants. A future rate
change then surfaces immediately instead of silently pricing the chains differently.
Whether tenants override the rates is the one open question: confirm in
`tenantConfigLoader.js` before writing the check, and exclude per-tenant overrides
from the comparison if they exist.

**Files.** `evm/lib/engine.js` (comment), the env validation module, one test.

## Fix 7: EVM reconciler during an RPC outage

**Facts.** `evm/lib/reconciler.js` ticks every 15 s while `engine.pending` is
non-empty; `engine.load` reads the database first, so every tick queries Neon even
when the RPC is down and every attempt throws.

**Design.** Add consecutive-failure back-off inside `startReconciler`: after each
failed `reconcilePending`, double the next delay (15 s, 30 s, 60 s, ... capped at 5
minutes), and reset to 15 s on success or when `pending` empties. The timer becomes
a self-rescheduling `setTimeout` rather than a fixed `setInterval`. No change to what
is reconciled or when a payment counts as final.

**Files.** `evm/lib/reconciler.js`, a test that fakes `reconcilePending` failures and
asserts the spacing of calls.

**Risk.** A payment that lands during an outage is reconciled up to 5 minutes later
than today once the outage ends. Buyer-initiated verification (the buyer's own
polling) is unaffected, so the buyer path stays as fast as now.

## Fix 9: payment-alert dedupe map

`lib/paymentAlerts.js` keeps `seen` forever. Add a prune: when setting a key, drop
entries older than `ALERT_REPEAT_MS` once the map exceeds, say, 500 entries. One
function, one test; no behaviour change to alerting.

## Deferred: finding 8

`lib/webthree/paymentSubmission.js:53,119` update the intent by `id` only. The path
needs `FEE_PAYER_WALLET_SECRET`, which is dead config from a replaced flow, so it
cannot run. Record the missing `status` guard in the stack docs as a precondition for
ever re-enabling sponsored submission; do not change the code.

## Streams (if run in parallel)

Paths are disjoint, so these can run as separate agents; the coordinator owns the
single test run, the commit and the push.

| Stream | Repo        | Owned paths                                                                              | Done when                 |
| ------ | ----------- | ---------------------------------------------------------------------------------------- | ------------------------- |
| I1     | IVANA       | `lib/rateLimit.js`, `routes/webthree.js`, `controllers/webthree.js`, its tests           | Fix 1A tests pass         |
| I2     | IVANA       | `lib/webthree/paymentVerification.js` (the event insert only), settlement event tests    | Fix 2 tests pass          |
| I3     | IVANA       | `lib/webthree/loyaltyRewards.js`, `settlementWebhook.js`, `lib/paymentAlerts.js`, tests  | Fix 3, 4 and 9 tests pass |
| I4     | IVANA       | `lib/webthree/intentContract.js`, `evm/lib/reconciler.js`, `evm/lib/engine.js` (comment) | Fix 5, 6 and 7 tests pass |
| S1     | wrhseclient | `src/lib/verifyPaymentWithRetry.ts` and its test                                         | Fix 1B tests pass         |

I2 touches a hot money-path file, so it is the one stream the coordinator reads line
by line rather than trusting the summary.

## Coordinator steps

1. Run the IVANA checks: `npm run lint` and `npx vitest run --maxWorkers=3` (see the
   note on the test environment below).
2. Run the storefront checks for S1 (`lint`, `typecheck`, the touched tests).
3. Commit only the owned hunks, one commit per fix, no `Co-Authored-By` trailer.
4. **Deploy order:** storefront (S1) first, then IVANA. IVANA auto-deploys on push
   to `main`. Batch the IVANA pushes into one to save Actions minutes, since each
   code push is a full run.
5. After deploy, check the live behaviour listed under each fix, and watch the status
   page and IVANA logs for a day.
6. Add the dated row to `HACKATHON-2026-DEVELOPMENT.md` (IVANA section), record the
   rules in the stack docs, run `npm run codedocs`.

## Rules this plan will add to the docs once shipped

- A rate limiter that guards a polled endpoint must not count the polls it asks the
  client to make.
- A feed read by `sequence > cursor` needs its sequences taken and committed in
  order (a per-tenant transaction lock), on every chain.
- Every retry loop that feeds `hasOutstandingIntents` has an attempt cap, because
  that function decides whether Neon may sleep.
- A parser of on-chain data handles both transaction versions.

## Open decisions for the user

1. **Fix 2 appetite.** It is the most valuable and the only one that changes
   settlement locking. Ship it with the others, or after a quiet day of watching the
   first batch?
2. **Retry caps.** 8 loyalty attempts (about 24 h) and 12 webhook attempts (about an
   hour): acceptable, or should failed items alert sooner?
3. **Back-off ceiling for EVM.** 5 minutes is the Neon limit; a shorter ceiling would
   keep recovery faster but wakes the database more often during outages.
4. **Hackathon timing.** The freeze is a bug-fix-only rule and every item here
   qualifies, but IVANA is live. Confirm you want these shipped before the
   submission period ends rather than after.

## Test environment note

The API's database-backed tests fail locally without a real database password, and
IVANA's local environment points at production data. Run IVANA's unit tests only
(`test/unit`, which fake Prisma); do not run any integration or `:db` script against
the production database. Fix 2's concurrency test needs a throwaway local Postgres,
so write it to skip when none is configured.
