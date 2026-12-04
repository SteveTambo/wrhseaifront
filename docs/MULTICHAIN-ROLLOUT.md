# EVM USDC and Arc atomic checkout: rollout and database safety

The Arc scan-to-pay addition is additive: it reuses the established Arc quote,
atomic payment, and settlement path, and adds a WRHSE API session table. Apply
the migration before deploying the API version that reads that table.

WRHSE's current EVM checkout design is Arc-only and USDC-only. Base and Polygon
branches remain in the client and IVANA engine for compatibility, but are not
part of the current buyer-facing design or an approved fallback.

## What changes in each database

| Database                     | Change                                                                                                                 | Touches live Solana checkout? |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| WRHSE API (Neon, `wrhseapi`) | Existing checkout migrations plus `20261125190000_arc_scan_session`, which adds the payer-bound Arc scan session table | No (see below)                |
| IVANA Solana database        | Nothing                                                                                                                | No                            |
| IVANA EVM ledger             | A **new, separate** Postgres (`EVM_DATABASE_URL`). It is never the Solana database                                     | No                            |

The existing EVM checkout migrations add:

```sql
ALTER TABLE "CheckoutSnapshot" ADD COLUMN "paymentChain" TEXT NOT NULL DEFAULT 'solana';
ALTER TABLE "Order"            ADD COLUMN "paymentChain" TEXT NOT NULL DEFAULT 'solana';
CREATE TABLE "EvmCheckoutAttempt" (...);   -- new table, new unique index
```

The Arc migration adds only `ArcScanSession` and its unique intent index. There
is no new enum value, no dropped or renamed column, and no data rewrite. IVANA's
Solana database and EVM ledger are unchanged.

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
2. **Apply the checked-in migrations to production** during a quiet period:
   `npx prisma migrate deploy`, then `npx prisma generate`. This includes the
   Arc scan session table and takes a brief
   table lock, so it waits behind any long-running transaction.
3. **Deploy the engine** with its EVM ledger (`.env.example` in the engine folder). Keep the current WRHSE EVM configuration on Arc Testnet; retained Base and Polygon engine support does not make those chains WRHSE checkout options. Arc mainnet requires both `EVM_ALLOW_MAINNET=true` and `ARC_MAINNET_ENABLED=true`.
4. **Deploy the API and client.** The API and client must be deployed together
   after the migration. Arc scan-to-pay uses the existing
   `VITE_EVM_CHECKOUT=true` and `VITE_ARC_CHECKOUT=true` feature gates plus
   the public `VITE_ARC_PAYMENT_CONTRACT` and `VITE_ARC_QUOTE_AUTHORIZER`
   pins. Set these to the reviewed Arc Testnet router and IVANA quote signer;
   keep the feature gates off until the pilot is ready. No IVANA dashboard
   change is required.
5. **Turn it on:** merchants add their EVM address under Wallets & mints, and the flag is enabled for the storefront build.

Rollback: unset the client flag (EVM UI disappears immediately) and stop creating intents. Keep the engine and the
settlement consumer running until every pending or paid intent is resolved. The additive schema can stay.

## Held payments

Legacy EVM transfer-mode intents are not atomic like Solana's single transaction. A buyer can pay some legs and stop, or
pay after the quote expired. Such an intent is never fulfilled and never replaceable; it becomes `underpaid`. The merchant
sees it as a notice on Wallets & mints (payer, amount received, amount quoted) and refunds what arrived, in USDC, to the
paying wallet. The current Arc path requires EIP-5792 atomic batches and never uses separate transfers.

## Arc atomic checkout

Arc uses a separate router payment mode. IVANA signs the immutable quote and the Arc router verifies the signature, payer, token, expiry, intent, exact recipients and amounts before moving USDC. The buyer's atomic EIP-5792 batch approves the exact amount and calls the router together. A wallet without atomic-batch support is refused before submission; Arc never falls back to separate transfers. Router `Payout` events are the settlement evidence, and each unique intent hash can settle once. Base and Polygon retain their existing transfer/batch engine modes only for compatibility and other configured integrations; they are not the current WRHSE checkout path.

The buyer path is MetaMask. Checkout does not offer Arc scan to pay. A scan
session that was already started still uses WalletConnect: the API creates a
short-lived session without calling IVANA or reserving cinema seats. The
desktop displays the WalletConnect `wc:` pairing URI; MetaMask scans and
approves the pairing on a chain it already has. The desktop then adds and
switches to Arc Testnet, binds the connected address, creates its
payer-specific quote, and requests one atomic payment confirmation on the
phone. The same wallet can resume the saved
intent; a different wallet is refused. Once bound, the session expiry follows
the quote expiry. The desktop polls for the settled order and shows its
receipt. Closing the desktop dialog does not cancel the payment. Mobile browser
checkout and Android-wallet checkout remain on their existing connect flows. A
wallet without atomic-batch support is refused before submission; Arc never
falls back to separate transfers. Set `VITE_WALLETCONNECT_PROJECT_ID` for
local development. Production builds use the public Reown project ID in
`scripts/public-build-config.mjs` unless overridden. Allow the production
storefront origin in the Reown project. The project ID is public client
configuration. The desktop can
cancel an unbound QR immediately; once a payer is bound, the QR remains until
the quote expires and IVANA confirms replacement is safe.

Merchants reuse the existing EVM treasury address and supplier mappings; no
additional payout configuration is required. The API scan-session migration is
the only new database change. IVANA needs a router deployment per Arc chain,
canonical Arc USDC, `EVM_ARC_AUTHORIZER_PRIVATE_KEY` in its secret manager,
and an Arc RPC. Arc mainnet also requires `EVM_ALLOW_MAINNET=true` and
`ARC_MAINNET_ENABLED=true`; the WRHSE API additionally requires
`WRHSE_ALLOW_ARC_MAINNET=true`.

Roll out first on Arc Testnet (chain 5042002) with `VITE_ARC_CHECKOUT=true` only in a pilot build. Compile and review `ArcPaymentRouter.sol`, deploy it with `npm run deploy:arc-router`, then set the emitted router address and `routerRuntimeCodeHash` as `paymentContract` and `paymentContractCodeHash` in `EVM_CHAINS`. Configure `finality:"deterministic"` and `confirmations:1`. Set the storefront's public router and quote-authorizer pins and the agent MCP's `WRHSE_ARC_BUYER_ROUTER_ADDRESS` and `WRHSE_ARC_BUYER_QUOTE_AUTHORIZER` to the same reviewed addresses. Confirm IVANA verifies the deployed runtime hash, USDC and quote signer before enabling checkout. Mainnet needs contract review, deployment verification, Arc finality checks, monitoring, support/refund procedures, rollback review and a green coordinated `payment:gate`.

Rollback: set `VITE_ARC_CHECKOUT=false` to hide Arc while keeping Solana checkout available. Do not treat retained Base or Polygon code as a payment fallback. Keep IVANA reconciliation running until submitted Arc transactions resolve; retain Arc engine and router settings while Arc intents remain pending.
