# Low-impact post-quantum hardening plan

## Scope and guardrails

Harden WRHSE-controlled transport and key-management practices without
changing checkout behavior. Do not change Arc or Solana transaction formats,
wallet signatures, payment API contracts, or checkout database schemas.
Avoid new application environment variables and custom cryptographic code.

## Phase 1: Inventory and baseline

- Map WRHSE-controlled TLS hops: browser to edge, edge to API origin, and
  service-to-service connections used by WRHSE and the Buyer MCPs.
- Record TLS versions, key-exchange groups, certificate-signature algorithms,
  termination points, and whether each hosting provider supports managed
  hybrid post-quantum key exchange.
- Verify stored payment-key and backup encryption configuration without
  exposing secret values. Confirm AES-256-GCM key custody, access boundaries,
  rotation procedures, backup encryption, and restore procedures.
- Capture baseline handshake failures, API latency, and checkout test results.

**Exit:** a reviewed inventory identifies which changes are provider settings
and which would require application or key-format changes. No runtime changes
are made in this phase.

## Phase 2: Preserve and verify existing at-rest protection

- Retain AES-256-GCM and the current ciphertext/data format if nonce
  uniqueness, authentication-tag verification, key separation, and access
  controls meet the existing design.
- Use existing key-management and backup controls to address any identified
  access, rotation, or restore gap. Plan any key rotation with a tested
  rollback; do not change payment-key formats or add a second encryption layer.
- Document any classical asymmetric key wrapping used by a KMS or backup
  system as a remaining dependency. Do not build a custom post-quantum wrapper.

**Exit:** payment keys and backups have verified access and recovery controls,
with no checkout code, schema, or configuration changes.

## Phase 3: Pilot provider-managed hybrid TLS

- If the edge and origin providers support it, offer TLS 1.3 hybrid key
  exchange (for example, X25519 with ML-KEM-768) alongside existing groups.
- Prefer provider-managed configuration. Keep compatible fallback during the
  pilot; do not add application environment variables or implement TLS
  cryptography in WRHSE.
- Test browser access, API calls, Node.js Buyer MCP connections, and testnet
  checkout. Confirm supported clients negotiate the hybrid group and that
  fallback clients continue to work.
- Compare handshake failures, latency, and checkout test results with the
  baseline. Roll back the provider setting if compatibility or reliability
  regresses.

**Exit:** the pilot improves key-exchange confidentiality for supported
connections without changing payment requests, wallet signing, or checkout
records. Document that classical certificate signatures may remain.

## Explicitly deferred

- Do not alter Arc or Solana signing; their networks determine accepted
  transaction signatures.
- Do not add application-level post-quantum key wrapping, new KMS key formats,
  ML-DSA verification paths, or dual-signed payment messages in this plan.
- Revisit post-quantum signatures for non-payment artifacts only as a separate
  proposal with operational and compatibility requirements.

## Verified implementation status (2026-12-03)

### Transport

- The storefront is a Cloudflare Worker on `www.wrhse.top`; its configured API
  origin is `https://api.wrhse.top/api`. Both public hostnames currently resolve
  to Cloudflare edge addresses. IVANA runs on Render at
  `https://ivanaservertenant.onrender.com`; WRHSE's API and IVANA are also
  Render-hosted.
- Cloudflare documents X25519MLKEM768 hybrid key agreement for TLS 1.3
  visitor-to-edge connections. This is provider-managed and requires no
  application change. A local TLS 1.3 request to the storefront succeeded, but
  the Windows Schannel probe did not expose the negotiated group, so it does
  not verify that this particular request used the hybrid group.
- Cloudflare lists default Node.js hybrid key-agreement support in Node
  22.20.0+ and 24.5.0+. Both Buyer MCP packages currently allow Node 22.0+;
  earlier supported runtimes can fall back to classical key exchange, so PQ
  negotiation is not guaranteed for every MCP user. The compatibility choice
  is to retain the current minimum and accept fallback; no package version
  bump is needed for this choice.
- Cloudflare documents Automatic Key Exchange as enabled by default for zones;
  it prefers hybrid key agreement when the origin supports it and retains
  compatible fallback. The account's actual zone setting and per-request
  origin negotiation have not been verified. Do not enable a hybrid-only
  compliance requirement: Cloudflare documents that an origin without PQ
  support can then cause HTTP 525 responses, including for Worker `fetch()`.
- Render's public TLS documentation confirms managed certificates and HTTP to
  HTTPS redirects, but does not state whether its origin proxies support
  X25519MLKEM768 or expose a key-exchange control. The Render origin leg is
  therefore unverified; no TLS setting was changed.
- A production checkout, TLS handshake-group telemetry, and repeatable
  latency/failure baseline were not collected. The public Cloudflare
  `ClientTLSKeyExchangeGroup` Logpush field can verify visitor-to-edge
  negotiation; origin support needs provider confirmation or a direct
  handshake test against the actual Render origin.

References: [Cloudflare PQC overview](https://developers.cloudflare.com/ssl/post-quantum-cryptography/),
[Cloudflare PQC to origin](https://developers.cloudflare.com/ssl/post-quantum-cryptography/pqc-to-origin/),
[Cloudflare product support](https://developers.cloudflare.com/ssl/post-quantum-cryptography/pqc-cloudflare-products/),
[Cloudflare software support](https://developers.cloudflare.com/ssl/post-quantum-cryptography/pqc-support/),
and [Render TLS](https://render.com/docs/tls).

### Stored secrets and verification

- WRHSE API merchant payment keys use AES-256-GCM with 32-byte keyring
  material, random 12-byte nonces, 16-byte authentication tags, and tenant/key
  ID additional authenticated data. New writes are encrypted; legacy
  plaintext reads require an explicit temporary flag. The documented rotation
  procedure retains old key IDs while ciphertext or backups still depend on
  them. Its focused crypto tests pass (3/3).
- IVANA wallet secrets and dashboard tokens use AES-256-GCM with random
  12-byte nonces and authenticated ciphertext. Rotation supports a previous
  encryption key and re-encrypts values when normal account/configuration
  flows read them. Its focused crypto tests pass (25/25). This format does not
  bind a tenant or field name as GCM additional authenticated data; changing
  that would require a separately designed backward-compatible migration and
  is outside this PQC plan.
- Source and runbook inspection confirms the intended separate deployment
  variables and rotation procedures. Actual Render secret-store access
  permissions, production key independence, Neon/Render backup encryption,
  and a restore from backup were not verifiable from repository access. Do not
  claim those controls are confirmed until an authorized operator checks the
  provider consoles and restore procedure.

### Implementation decision

The low-complexity edge protection is already provider-supported; no code,
payment contract, database, or runtime-variable change is justified by the
available evidence. Keep Cloudflare in automatic/fallback mode. The remaining
action is operational: confirm the Cloudflare zone setting and ask Render
whether the actual origin TLS endpoint supports X25519MLKEM768. If it does,
verify negotiation and compatibility before considering any stricter setting.
Otherwise retain current TLS and record the Render origin as a provider
limitation. Continue to defer custom PQC, application key wrapping, and
transaction-signature changes.
