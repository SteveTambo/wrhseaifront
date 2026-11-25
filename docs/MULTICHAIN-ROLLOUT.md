# EVM USDC and Arc atomic checkout: rollout and database safety

Nothing here has been applied to production. Everything below was verified locally first.

## What changes in each database

| Database                     | Change                                                                                                                                                        | Touches live Solana checkout? |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| WRHSE API (Neon, `wrhseapi`) | Existing additive migrations: `20261011120000_multichain_checkout` and `20261011121000_evm_checkout_attempts`; Arc reuses their chain field and attempt table | No (see below)                |
| IVANA Solana database        | Nothing                                                                                                                                                       | No                            |
| IVANA EVM ledger             | A **new, separate** Postgres (`EVM_DATABASE_URL`). It is never the Solana database                                                                            | No                            |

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
3. **Deploy the engine** with its EVM ledger (`.env.example` in the engine folder). Base and Polygon mainnets stay refused until
   `EVM_ALLOW_MAINNET=true`; Arc mainnet also requires `ARC_MAINNET_ENABLED=true`.
4. **Deploy the API, dashboard and client.** The client's EVM checkout stays off until its build sets
   `VITE_EVM_CHECKOUT=true`, so deploying code does not change checkout for anyone. Arc also requires `VITE_ARC_CHECKOUT=true`.
5. **Turn it on:** merchants add their EVM address under Wallets & mints, and the flag is enabled for the storefront build.

Rollback: unset the client flag (EVM UI disappears immediately) and stop creating intents. Keep the engine and the
settlement consumer running until every pending or paid intent is resolved. The additive schema can stay.

## Held payments

Separate transfers are not atomic like Solana's single transaction. A buyer can pay some legs and stop, or pay after the
quote expired. Such an intent is never fulfilled and never replaceable; it becomes `underpaid`. The merchant sees it as a
notice on Wallets & mints (payer, amount received, amount quoted) and refunds what arrived, in USDC, to the paying wallet.
When the buyer's wallet supports EIP-5792 atomic batches, the checkout uses one batch instead, so every leg is paid or none.

## Arc atomic checkout

Arc uses a separate router payment mode; Base and Polygon continue using their existing transfer/batch flow. IVANA signs the immutable quote and the Arc router verifies the signature, payer, token, expiry, intent, exact recipients and amounts before moving USDC. The buyer's atomic EIP-5792 batch approves the exact amount and calls the router together. A wallet without atomic-batch support is refused before submission; Arc never falls back to separate transfers. Router `Payout` events are the settlement evidence, and each unique intent hash can settle once.

The buyer path is MetaMask only. Selecting Arc Testnet opens MetaMask when the extension is detected, shows a waiting state while the account, network, and atomic check run, then shows the connected address. A dismissed prompt keeps the previous Arc account. If MetaMask cannot approve and pay in one confirmation, the account is cleared and the buyer is asked to update MetaMask; nothing is paid. The notice tells the buyer to connect MetaMask, approve Arc Testnet, and confirm one USDC payment covering the merchant, supplier, tax, and platform, with the network fee in USDC. Pay skips another account prompt when that address is already selected on Arc. The navbar MetaMask control stays an account-only connect and does not prepare Arc checkout.

Merchants reuse the existing EVM treasury address and supplier mappings. No additional merchant payout address or WRHSE schema migration is required. IVANA needs a router deployment per Arc chain, canonical Arc USDC, `EVM_ARC_AUTHORIZER_PRIVATE_KEY` in its secret manager, and an Arc RPC. Arc mainnet also requires `EVM_ALLOW_MAINNET=true` and `ARC_MAINNET_ENABLED=true`; the WRHSE API additionally requires `WRHSE_ALLOW_ARC_MAINNET=true`.

Roll out first on Arc Testnet (chain 5042002) with `VITE_ARC_CHECKOUT=true` only in a pilot build. Compile and review `ArcPaymentRouter.sol`, deploy it with `npm run deploy:arc-router`, put the verified address in the Arc `EVM_CHAINS` entry, and confirm IVANA reads the configured USDC and quote signer from the deployed router before enabling checkout. Mainnet needs contract review, deployment verification, Arc indexing/finality checks, monitoring, support/refund procedures, rollback review and a green coordinated `payment:gate`.

Rollback: set `VITE_ARC_CHECKOUT=false` to hide Arc while keeping Solana, Base and Polygon checkout available. Keep IVANA reconciliation running until submitted Arc transactions resolve; retain Arc engine and router settings while Arc intents remain pending.
