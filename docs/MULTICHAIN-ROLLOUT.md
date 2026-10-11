# EVM USDC (Base, Polygon): rollout and database safety

Nothing here has been applied to production. Everything below was verified locally first.

## What changes in each database

| Database                     | Change                                                                                                                                 | Touches live Solana checkout? |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| WRHSE API (Neon, `wrhseapi`) | Two additive migrations: `20261011120000_multichain_checkout` (two columns) and `20261011121000_evm_checkout_attempts` (one new table) | No (see below)                |
| IVANA Solana database        | Nothing                                                                                                                                | No                            |
| IVANA EVM ledger             | A **new, separate** Postgres (`EVM_DATABASE_URL`). It is never the Solana database                                                     | No                            |

The two WRHSE migrations, in full:

```sql
ALTER TABLE "CheckoutSnapshot" ADD COLUMN "paymentChain" TEXT NOT NULL DEFAULT 'solana';
ALTER TABLE "Order"            ADD COLUMN "paymentChain" TEXT NOT NULL DEFAULT 'solana';
CREATE TABLE "EvmCheckoutAttempt" (...);   -- new table, new unique index
```

There is no new enum value, no dropped or renamed column, and no data rewrite.

## Why the running version is not affected

- New columns are `NOT NULL` with a constant default. In PostgreSQL this is a metadata-only change (no table rewrite),
  and an insert from code that does not know the column still succeeds and stores `'solana'`.
- Verified against a real database (`npm run test:multichain-schema:db` in `wrhseapi`, which refuses any database that is
  not local and named `*_test`):
  - the columns are `NOT NULL DEFAULT 'solana'`;
  - a row inserted the way un-upgraded code inserts it gets `'solana'`;
  - the `PaymentMethod` enum is unchanged (`HBX`, `USDC`, `USDT`).
- The **committed** API code (today's production version) was run against a database with the migrations applied. All 10
  relevant database scripts pass.
- Replaying all 66 migrations from scratch produces exactly `schema.prisma` (`prisma migrate diff`: "No difference").

## Can it be applied to production without committing?

Yes, technically. Two things to know first.

1. **Render does not run migrations** (`wrhse-api-operations`). They are applied by hand with `npx prisma migrate deploy`, and
   code that needs a column must not be deployed first. Because these migrations are additive, running them before any new
   code ships is safe; the live API ignores the new columns.
2. **`wrhseapi/.env` points at the production Neon database.** `npx prisma migrate deploy` run from that folder changes
   production immediately. Do not run it casually. For local work use `npm run dev:multichain`, which uses its own
   disposable Postgres and sets its own URLs.

Applying the migrations records their names and checksums in production's `_prisma_migrations` table. After that the two
files must never be edited, and they should be committed unchanged, or a later `migrate deploy` will disagree with the
history. So "without committing" is possible but leaves production ahead of the repository until you commit.

The IVANA side needs no production database change. The engine needs its own new database and its own service.

## Safe order

1. **Rehearse on a copy.** In the Neon console create a branch of the production database (copy-on-write; production is not
   touched). Point `DATABASE_URL` and `DIRECT_DATABASE_URL` at the branch, run `npx prisma migrate deploy`, then run the
   database scripts and `test:multichain-schema:db` against it. Delete the branch afterwards: a branch has its own compute and
   counts against the CU-hours budget while awake (`wrhse-neon-compute-budget`). The local test scripts that have no
   self-guard (all but two) must only ever be given the branch URL.
2. **Apply to production** during a quiet period: `npx prisma migrate deploy`, then `npx prisma generate`. It takes a brief
   table lock, so it waits behind any long-running transaction.
3. **Deploy the engine** with its own database (`.env.example` in the engine folder; mainnets stay refused until
   `EVM_ALLOW_MAINNET=true`).
4. **Deploy the API, dashboard and client.** The client's EVM checkout stays off until its build sets
   `VITE_EVM_CHECKOUT=true`, so deploying code does not change checkout for anyone.
5. **Turn it on:** merchants add their EVM address under Wallets & mints, and the flag is enabled for the storefront build.

Rollback: unset the client flag (EVM UI disappears immediately) and stop creating intents. Keep the engine and the
settlement consumer running until every pending or paid intent is resolved. The additive schema can stay.

## Held payments

Separate transfers are not atomic like Solana's single transaction. A buyer can pay some legs and stop, or pay after the
quote expired. Such an intent is never fulfilled and never replaceable; it becomes `underpaid`. The merchant sees it as a
notice on Wallets & mints (payer, amount received, amount quoted) and refunds what arrived, in USDC, to the paying wallet.
When the buyer's wallet supports EIP-5792 atomic batches, the checkout uses one batch instead, so every leg is paid or none.
