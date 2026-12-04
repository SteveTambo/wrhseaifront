# WRHSE multichain local pilot

The WRHSE EVM product design is currently Arc-only. Base and Polygon remain in
the local stack solely as compatibility fixtures for the retained client and
IVANA engine branches; testing them does not make them current WRHSE checkout
options.

Start from `C:\merchantwrhse\wrhseclient`:

```powershell
npm run dev:multichain
```

The launcher starts WRHSE, its actual API, IVANA's gateway, the independent EVM engine, a local EVM blockchain, a separate PostgreSQL test database, and the IVANA dashboard. It applies existing migrations only to `wrhse_multichain_test` on loopback port You need to add 55439. Existing databases and deployed services are not used.

Requires Node 24, dependencies installed in all four repositories (including `ivanaservertenant/evm`), and PostgreSQL binaries. Defaults match this workstation. Override `LOCAL_PG_BIN`, `IVANA_REPO`, or `IVANA_DASHBOARD_REPO` for another workstation.

## Test a purchase

1. Open [WRHSE](http://localhost:5173/product/1). The seeded store has merchandise and an admission ticket; current IDs are in `.local/multichain/fixture.json`.
2. Add an item, open the cart, and proceed to checkout.
3. Choose **Base (local test)** or **Polygon (local test)** as the payment network, then **Connect Phantom** (or the local test account). Without a browser extension, this specific local development mode uses the funded local test account automatically. Both local chains use one receiving address, exactly as Base and Polygon would. With an extension installed, connect it to chain 31337 (Base stand-in, RPC `http://127.0.0.1:8545`) or 31338 (Polygon stand-in, RPC `http://127.0.0.1:8546`) with a disposable funded local account.
4. Enter delivery/contact details, accept the terms, and pay. The wallet approves the exact token amount before the atomic payment.
5. Download the receipt or ticket. Use the merchant test session below to collect merchandise or admit a ticket through the existing scan screens. Codes can be used once; retrying the same scan is safe.

Links:

- [Buyer storefront](http://localhost:5173)
- [Merchant session](http://localhost:1337/api/local/session) — ordinary authenticated merchant pages after this local-only login.
- [IVANA chain workspaces](http://localhost:5174/chain-workspaces) — select the EVM pilot to see its receiving wallet, supplier mappings, balance, and payments.

All balances and accounts are disposable test funds. The published Ganache development mnemonic is intentionally insecure and must never hold real funds. Production builds cannot enable the automatic local wallet. The standalone local credential/session routes are not imported by production startup. Emails stay queued locally; use the downloadable receipt/ticket for testing.

## Automated verification

Leave the local stack running, then open a second terminal:

```powershell
npm run test:multichain
```

These browser tests use the real WRHSE API, IVANA engine, contracts, and database. They cover normal ticket checkout, losing a blockchain broadcast response, recovering after reload without a saved transaction hash, idempotent order creation, collection/admission, duplicate scan refusal, ticket PDF download, and server fulfillment after the browser disappears. Only country detection is fixed to Kenya for consistent form choices.

The EVM engine's tests run with `npm test` in `C:\Projects\ivanaservertenant\evm`. WRHSE and IVANA's existing test commands remain available.

## Scope and deployment

Implemented: independent EVM ledger shared by configured chains, shared merchant authentication, ONE merchant receiving address for EVM chains (set under Wallets & mints in the IVANA dashboard), USDC catalog checkout, signed immutable split terms, atomic Arc merchant/VAT/platform/supplier payouts, on-chain verification, payment recovery, existing orders/tickets/QR fulfillment, and network-aware receipts. Solana's original checkout remains in place.

Arc checkout is implemented in both WRHSE buyer paths:

- **Platform checkout:** the storefront uses MetaMask and submits the exact USDC
  approval and quote-bound router call in one atomic EIP-5792 batch.
- **Agent checkout:** `wrhse-arc-buyer-mcp` runs locally for the customer, requests
  explicit purchase approval, then submits an exact USDC allowance transaction
  followed by the quote-bound router payment as a separate transaction. It can
  recover an uncertain result without submitting a duplicate payment.

Both paths use IVANA's payer-bound quote and `ArcPaymentRouter` settlement on
Arc Testnet. The agent MCP's two-transaction sequence is distinct from the
platform's atomic batch; both are implemented checkout paths.

The engine retains Base (8453), Polygon (137), Base Sepolia (84532), Polygon Amoy (80002), Arc (5042), Arc Testnet (5042002), and local test-chain support (31337 and 31338). The current WRHSE EVM design uses Arc only; Base and Polygon are not current buyer-facing options. Mainnets are refused unless the operator sets `EVM_ALLOW_MAINNET=true`. Real chains accept only Circle's native USDC. The legacy non-Arc branches offer Phantom and MetaMask. Arc Testnet checkout offers MetaMask only: selecting the network opens MetaMask when it is detected, a dismissed prompt keeps the previous Arc account, and a wallet that cannot approve and pay in one confirmation is cleared with an update message. Pay reuses that account when it is already selected on Arc. The network fee message on Arc is USDC, including the Circle faucet. The local Arc entry is a UI mock only and cannot create or settle an Arc payment. One EVM address works across these EVM networks. EVM donations, Solana-native-app wallet bridges, fiat cash-out, and cross-chain transfers are outside this initial scope. Admission/collection QR codes work for paid EVM orders.

The local Arc entry described above applies only to the disposable multichain
launcher: it adds synthetic network metadata for previewing the storefront UI.
That launcher has no Arc node, Arc engine or Arc router, so it cannot execute
either Arc checkout path. This local-fixture limitation is not a statement that
platform or agent Arc checkout is unimplemented.

Arc checkout does not offer scan to pay; connect MetaMask and pay in the
browser. A scan session that was already started still displays a WalletConnect
`wc:` pairing QR. MetaMask Mobile scans and approves the pairing on a chain it
already has; the desktop then adds and switches to Arc Testnet, binds the
connected payer, creates the payer-specific Arc quote, and requests one atomic
payment confirmation on the phone. A session
can be resumed only by the payer it first recorded. Set
`VITE_WALLETCONNECT_PROJECT_ID` in local development and allow the storefront
origin in the Reown project. Production builds use the public project ID in
`scripts/public-build-config.mjs` unless overridden. The local Arc mock cannot
exercise this payment path; API session tests and client unit tests cover the
bind, resume, pairing, unbound QR cancellation, desktop-only scan option,
expiry and settlement UI. A bound quote stays available until IVANA confirms
it is safe to replace.

For internal Base Sepolia / Polygon Amoy compatibility testing, follow `C:ProjectsivanaservertenantevmREADME.md`. The current WRHSE EVM rollout target is Arc Testnet. Before handling real funds on any EVM network, review the Solidity contract and authorization-key operations, verify the contract and Circle USDC addresses, agree on confirmation/finality and compliance policies, and complete the repositories' release checks. Do not use the mock token as real USDC. This local guide does not establish whether an external Arc deployment is currently configured; the local launcher never deploys to Arc.

Stop the launcher with Ctrl+C. Test data is retained under the client `.local/multichain` and engine `evm/.local` folders so recovery survives restarts. Keep the blockchain, contract addresses, and EVM ledger together; replacing one alone would invalidate persisted intents. These folders are ignored by Git.
