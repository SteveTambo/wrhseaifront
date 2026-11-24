# Customer-operated agent purchase plan

## Goal

Let a customer-operated agent make a WRHSE purchase using a dedicated burner
wallet funded and controlled by that customer. Start with a devnet proof of
concept. The agent signs locally; WRHSE facilitates checkout and never receives
or stores the wallet's private key.

The existing merchant MCP at `/mcp` remains merchant-side. The existing
customer-issued WRHSE agent key gains an explicit `checkout:purchase`
permission used to authorize buyer checkout intent creation. The first buyer
integration remains a separate, local MCP server; only that local process has
access to the customer's wallet secret.

## Implementation status

The devnet buyer MCP now lives in its own repository,
`C:\merchantwrhse\wrhsebuyermcp` (`SteveTambo/wrhsebuyermcp`, npm
`wrhse-buyer-mcp`). `main` is `0.1.14`. The old `tools/wrhse-buyer-mcp`
directory in this repository is gone. It runs as a separate
stdio MCP server, requires a customer-operated burner wallet, checks devnet
RPC identity and balances through IVANA's intent-scoped relay, presents a
separate approval form, and persists local payment-recovery state without
persisting the key. Its signing guard
accepts only the burner's USDC token account, standard USDC transfers matching
the quoted amount, associated-token-account creation, and capped compute
budget instructions.

Buyer checkout intent creation is authorized by the existing WRHSE merchant
agent key with the new, opt-in `checkout:purchase` permission. The local MCP
uses the key only to authenticate intent creation; it signs locally with the
separate burner-wallet key. Service endpoints have defaults. Payment mint and
RPC operations come from IVANA's checkout transaction and intent-scoped RPC
relay, so the configured RPC URL and credentials stay server-side. The customer
configures only those two secrets.

The prototype currently supports public non-ticket products from one store.
No real devnet transaction has been made. The remaining release gate is a
customer-configured, explicitly approved low-value purchase against a
controlled devnet listing. Recipient token-account owners are not independently
allowlisted by the local guard; the flow relies on the configured WRHSE/IVANA
checkout services to construct the payout transaction, and must remain limited
to low-funded devnet burners until that trust boundary is reviewed.

## Scope and trust boundaries

- **Wallet owner/operator:** the customer creates and funds a dedicated burner
  wallet, controls its signing key, and is responsible for its funds.
- **Local buyer MCP server:** runs on the customer's machine, reads the key from
  a Windows user environment variable, derives the public address, and signs
  only the payment transaction for the checkout intent it just created.
- **Agent client:** calls constrained buyer tools and receives catalog, quote,
  and order results. The private key is not included in prompts, MCP tool
  arguments/results, source code, logs, or network requests.
- **WRHSE and IVANA:** continue to validate the catalog, price and payment,
  verify the on-chain transaction, and record the order through existing APIs.
  They receive public wallet and transaction data, never the signing key.

This is agent-funded checkout, not delegated user-wallet spending. There is no
buyer account authorization, allowance, user-wallet key import, x402/AP2 flow,
or agent spending mandate in this phase.

## Proposed purchase flow

1. Customer creates a new, dedicated Solana burner wallet for the agent, funds
   it with a small amount of devnet USDC and enough devnet SOL for fees, and
   stores its secret as a user-scoped Windows environment variable. Restart the
   agent host after setting the variable so the process can read it.
2. Customer enables `checkout:purchase` on their WRHSE agent key and stores
   that key plus the burner-wallet secret as user-scoped Windows environment
   variables. WRHSE and IVANA service URLs have defaults; IVANA supplies the
   RPC through its intent-scoped relay. Agent instructions say to use only the
   configured burner wallet; they must never contain either key.
3. Agent searches public listings and prepares a cart. The local server only
   accepts purchasable products from one public/available store and applies
   existing checkout constraints. It does not trust agent-supplied prices.
4. Local server creates an idempotent payment intent through the public
   checkout API, using the locally derived wallet address. It returns the
   catalog-confirmed line items, total/breakdown, expiry, and a short intent
   reference for review.
5. Before signing, the local server checks the intent is current, the payment
   method and cluster are supported, the quote is within the configured
   per-purchase limit, and the wallet has sufficient test funds. The initial
   test release requires an explicit customer approval for each purchase.
6. Local server builds/signs/sends using the supported IVANA checkout SDK (or
   the equivalent existing protocol), registers the payment attempt, confirms
   and verifies the transaction, and recovers ambiguous outcomes by checking
   the original signature. It must not create another payment while the first
   attempt may still settle.
7. After payment is verified, local server records the order with the returned
   checkout token and transaction details, then returns the order status and
   reference to the agent. Retries reuse the intent/idempotency key rather than
   creating duplicate orders.

The exact SDK adapter and request/response fields must be checked against the
currently published SDK and API contracts before implementation. Prefer the
SDK's established signing and recovery behavior over reimplementing payment
protocol steps in the MCP tool.

## Implementation phases

### Phase 0 — Confirm the contract and test environment

- Verify the current public listing, payment-intent, build, registration,
  verification, and order-recording contracts in the WRHSE API and IVANA SDK.
- Confirm which customer/delivery fields are mandatory and which product types
  are supported for the first test.
- Create a devnet-only test store/product and a low-value test purchase
  procedure; use no production wallet or live customer data.
- Record a compatibility checklist for checkout protocol, supported
  `paymentMethod`, chain/RPC, fees, and intent expiry.

**Exit:** a documented end-to-end request sequence and a devnet fixture whose
price and stock are controlled by the server.

### Phase 1 — Build the local buyer MCP prototype

- Create a small standalone Node.js MCP server/client package, separate from
  the WRHSE API's merchant `/mcp` endpoint. Use stdio transport for a local
  agent integration; do not expose the wallet signing operation as a public
  HTTP service.
- Start with read-only public catalog tools, plus `prepare_checkout` and
  `purchase_checkout`. Keep the tool surface narrow; do not expose merchant
  management, arbitrary transfers, arbitrary transaction signing, or an
  arbitrary URL/API proxy. The narrowly allow-listed, intent-scoped IVANA RPC
  relay is the only network relay.
- Load the WRHSE agent key and burner-wallet secret once at process start from
  `WRHSE_BUYER_AGENT_KEY` and `WRHSE_BUYER_SOLANA_SECRET_KEY`. Validate the
  wallet encoding and derive the public address. Fail closed if either key is
  missing or malformed, or if IVANA's configured RPC is not on devnet.
  Burner-only use is an operator policy, not something the server can infer
  from a key.
- Relay only the buyer operations required for checkout through IVANA's
  server-side `SOLANA_RPC_URL`; do not expose the provider URL or credentials.
  Scope RPC reads and recovery queries to the intent wallet, configured mint,
  and registered payment signatures. Broadcast only a valid wallet-signed
  transaction whose signature and blockhash match a registered attempt.
- Keep the secret only in process memory for signing. Never print it, include
  it in thrown errors, return it from tools, or send it to WRHSE/IVANA. Redact
  request and exception logging around wallet material.
- Fetch authoritative product and pricing data from WRHSE; reject
  agent-provided prices and enforce single-store/availability/quantity rules
  again when creating the intent.
- Enforce an explicit maximum amount per purchase and require user approval
  before signing in the first test release. Do not offer autonomous/unattended
  signing until a separate risk review and customer-facing controls are agreed.
- Use one idempotency key per checkout attempt. Persist only the minimum
  non-secret recovery state needed to resume safely; never persist the private
  key or an unsigned/signed transaction longer than needed.

**Exit:** a local agent can browse, prepare a quote, receive approval, and
complete checkout with a mock/fake signer. The WRHSE key authorizes intent
creation only; wallet custody remains local.

### Phase 2 — Harden checkout orchestration and recovery

- Reuse the official SDK's keypair-compatible wallet interface and payment
  recovery logic where supported. If an adapter is needed, isolate it behind a
  typed wallet interface and test it separately.
- Validate the transaction against the intent and configured cluster before
  signing: expected fee payer, supported token/program, exact quoted transfer
  amount, standard associated token accounts, and capped compute fees. Do not
  provide a generic "sign transaction" tool. Independently allowlisting payout
  owners remains a production-readiness review item.
- Register the payment attempt at the protocol-required point, preserve the
  signature before broadcast, and distinguish rejected, failed, and
  indeterminate sends. For indeterminate sends, verify the original signature
  and wait out the blockhash validity window before offering a retry.
- Create/record an order only after verified payment, using the existing
  checkout token and intent association. Treat API timeouts as unknown outcomes
  and reconcile before retrying.
- Return safe, actionable errors to the agent: quote expired, insufficient
  funds, approval declined, payment pending/unknown, payment verified, or order
  recorded. Do not describe an unknown payment as failed or safe to pay again.

**Exit:** automated tests prove one payment/order under retries and safe
recovery when responses or RPC connections are interrupted.

### Phase 3 — Devnet end-to-end test and operator instructions

- Run the local MCP server with a newly created, low-funded burner wallet and
  IVANA's configured devnet RPC through the checkout relay. Confirm that the
  wallet's address and balances are correct before the first signing request.
- Execute one explicitly approved low-value purchase against a controlled
  public listing. Verify the on-chain signature, IVANA verification, WRHSE
  order, and resulting merchant order view.
- Test refusal and recovery cases: no secret, malformed secret, wrong cluster,
  insufficient SOL/USDC, quote above limit, expired intent, declined approval,
  failed send, ambiguous send, duplicate tool call, and order API timeout.
- Document Windows setup, agent-client configuration, variable naming, wallet
  creation/funding, supported product types, limits, and key rotation. State
  plainly that environment variables are accessible to processes running as
  that Windows user and are suitable here only for low-funded test burner
  wallets.
- Include an agent instruction template that says to use only the configured
  burner wallet, never request or reveal its secret, show the authoritative
  quote, obtain approval, and stop on payment-unknown responses.

**Exit:** a repeatable devnet test guide and evidence that the full checkout
works without exposing the private key to the agent conversation or WRHSE.

## Required tests

- Secret parser: supported encoding, invalid length/encoding, empty variable;
  assert logs and errors never contain the value.
- Wallet interface: public key derivation, signing only the expected intent
  transaction, no arbitrary transaction or transfer tool.
- Tool validation: invalid product/store/quantity, stale quote, unsupported
  payment method/cluster, amount limit, and explicit approval requirement.
- Protocol integration with mocked WRHSE/IVANA responses: intent, build,
  register, sign, broadcast, verify, order recording, and idempotent retry.
- Failure/recovery: signing rejection, registration refusal, network failure
  before/after broadcast, payment still pending, expired blockhash, duplicate
  call, and order-recording timeout.
- Devnet E2E: one funded-burner purchase, server-side price/stock validation,
  successful chain verification and exactly one recorded order.

## Out of scope for this test

- WRHSE hosting, generating, funding, or storing customer wallets or keys.
- Putting the secret in the current merchant MCP key record or merchant
  dashboard.
- User-wallet delegation, spend allowances, unattended purchasing, recurring
  purchases, or multi-store carts.
- An API endpoint that signs transactions on behalf of agents.
- Changing merchant MCP scopes or exposing buyer tools on the existing
  merchant `/mcp` endpoint.

## Release decision after devnet

Do not treat a successful devnet transaction as authorization for unattended
production purchases. Before broadening beyond explicit approval and burner
wallet testing, review signing isolation, transaction validation, spending
limits, auditability, customer disclosures, wallet-key storage guidance, and
support/reconciliation procedures. Keep the buyer MCP package versioned
independently from merchant MCP and preserve existing checkout compatibility.
