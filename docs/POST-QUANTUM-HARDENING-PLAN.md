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
