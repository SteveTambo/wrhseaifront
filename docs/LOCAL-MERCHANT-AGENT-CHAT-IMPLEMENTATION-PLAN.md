# Local merchant-agent chat implementation plan

## Goal

Add an optional chat lane in the merchant assistant that sends turns to a
merchant-controlled local worker, which runs the merchant's chosen model and
uses the existing WRHSE `/mcp` endpoint when appropriate. Model execution stays
on the merchant's machine; WRHSE stores and delivers chat messages.

The existing merchant assistant remains unchanged: its current merchant lookup
and FAQ requests continue to use `POST /api/assistant/merchant-ask`, with the
same answers, fallback behavior, and public-assistant fallback for accounts
without a merchant tenant. The local agent is a separate, explicit choice,
modeled on the widget's existing **Talk to a person** support-chat entry. It
must not silently replace or intercept normal assistant messages.

## Existing support pattern to follow

Live support already provides a working chat lifecycle:

- The storefront assistant starts a chat, stores its session token in
  session-scoped storage, sends messages with client-generated idempotency IDs,
  and polls for new messages by increasing message ID.
- The API persists ordered messages, updates activity on writes, validates
  ownership on every request, and prunes idle chats.
- The admin panel polls a queue and individual threads, claims a waiting chat
  atomically, and replies only after claiming it.
- Admin presence is refreshed by polling; unanswered sends are retryable, and
  message bodies are not logged.

Relevant implementation: `wrhseapi/controllers/support.controller.ts`,
`wrhseapi/lib/supportChat.ts`, `wrhseapi/prisma/schema.prisma`
(`SupportChat`/`SupportMessage`), `wrhseclient/src/api/supportApi.ts`,
`wrhseclient/src/components/AssistantWidget/useAssistantSupport.ts`, and
`wrhseadmin/src/Support.jsx`.

Reuse these behavioral patterns and polling conventions, but do not reuse the
`SupportChat` tables or visitor-token authorization. Support chats are
short-lived and anonymous; merchant-agent chats must be tenant-owned and
authorized by the signed-in merchant and the linked agent key.

## Proposed user experience

1. Keep the current merchant assistant as the default lane.
2. In merchant mode only, add a distinct **Talk to my agent** entry alongside
   the existing support entry. It is shown only when the account has an
   eligible active agent key and a worker heartbeat is recent.
3. If no worker is online, keep the current merchant assistant fully usable.
   The UI may show an offline status in the agent entry, but must not redirect
   or drop a normal assistant question.
4. Once the merchant explicitly enters the agent lane, show the thread, worker
   status, pending/retrying state, and an end-chat action. If the worker
   disconnects after a message is sent, retain the message and show it waiting
   or failed; do not silently submit it to `merchant-ask`.
5. On sign-out or account/tenant change, stop polling and clear in-memory
   selection. Do not expose or persist the agent key in browser storage.

## Architecture

```text
Merchant browser --cookie session--> WRHSE agent-chat API / database
                                      ^                 |
                                      |                 | polling / claimed job
                                      |                 v
Merchant worker --agent key----------+          Local model / orchestrator
       |
       +--agent key--> WRHSE /mcp tools
```

The API never connects to a merchant machine and never executes a model. The
worker makes outbound HTTPS requests to WRHSE, so the chat can be used from a
phone while the worker is running on another merchant-controlled device.

## API and persistence

Create a separate merchant-agent-chat route/controller/service rather than
adding this behavior to `merchant-ask` or `/mcp`.

### Browser-authenticated operations

- Read worker presence for the authenticated account's configured tenant.
- Create or resume a chat session.
- Enqueue a user message with a client-generated idempotency ID.
- Poll the session for messages after a monotonic cursor.
- End the session.

Every operation verifies the current authenticated account and tenant. A
client-supplied tenant or chat ID is never sufficient authorization.

### Worker-authenticated operations

- Heartbeat/register and leave/offline.
- Claim the next eligible job for the key's tenant.
- Complete a claimed job with an assistant message, or return an explicit
  failure state.

Authenticate these requests with the existing merchant-agent key system, and
bind worker presence, claims, and writes to the authenticated key's user and
tenant. Add a narrow worker/chat permission, preferably an explicit
`agent-chat:worker` scope gated by active Pro, rather than treating every
catalog-enabled key as permission to consume private chat jobs. Keep MCP scopes
separately least-privileged for the tools the worker actually needs.

### Data and delivery behavior

Use dedicated merchant chat/session, message, and job records (or an equivalent
schema with clear constraints). Do not use in-memory presence: it fails across
API instances and restarts. Store `lastSeenAt` against the key/tenant and
compute online status from a short server-defined heartbeat TTL.

Model jobs as durable, conditional state transitions such as queued → claimed →
completed/failed. Store a claim lease and attempt count. A worker crash makes
the lease reclaimable; only the current claim may complete a job. Claim and
completion must be safe to retry. Keep messages ordered with monotonic IDs and
poll with `after=<id>`, matching support chat.

Persist chat turns, not model credentials or model execution details. Bound
message size, context size, poll batch size, queue depth, retries, and session
lifetime. Do not log message bodies, agent keys, or model-provider secrets.
Define and implement a retention policy before release; a support-like
disposable session that is deleted on close and after idle expiry is the
recommended v1 unless product requirements call for retained history.

## Worker

Ship a small, versioned local executable/package separate from the API. It
should support explicitly named CLI runtimes through separate adapters, each
with a tested non-interactive invocation contract; do not claim generic
support for arbitrary providers. It should:

- Read the merchant-agent key and model runtime configuration from local
  environment/configuration, never from browser state or prompts.
- Heartbeat, poll/claim jobs, pass only bounded session context to the selected
  local runtime, and post assistant text against the active claim.
- Connect to WRHSE `/mcp` as a client using that key and the worker's configured
  MCP scopes; the worker, not WRHSE, invokes tools.
- Retry transient network failures safely, honor leases, avoid duplicate
  replies, and stop claiming promptly on shutdown.
- Treat user chat text and tool output as untrusted input. Tool authorization
  remains enforced by WRHSE's existing per-request MCP tenant, scope, Pro,
  expiration, and write-budget checks.
- Never start a listener that WRHSE must reach, expose a local MCP server to
  WRHSE, or require a public tunnel.

Document installation, key setup/rotation/revocation, supported runtime,
required scopes, local secret storage, network requirements, and troubleshooting.

## Client and profile integration

- Add typed functions in a dedicated API module for presence, session, send,
  poll, and end operations; do not change `askMerchantAssistant`.
- Add a separate agent-chat state/hook in `AssistantWidget`. Reuse support's
  cursor-based polling, retry-safe client IDs, visibility-aware polling,
  account-switch guards, status/error presentation, and accessible chat
  behavior where appropriate.
- Keep the support chat and agent chat as separate lanes with separate session
  state and API endpoints.
- Add worker status and setup guidance to **Profile → AI agents**. Reuse the
  existing key list/revocation model; never display a previously issued secret.
- Provide clear status labels: offline, connected, waiting, responding,
  disconnected/retrying, and ended. Do not label an agent online merely
  because a key exists.

## Authorization and abuse controls

- Require an authenticated merchant cookie and tenant scope for browser
  operations; verify account ownership on every chat/session operation.
- Require a valid, unrevoked, unexpired key bound to the same merchant tenant
  for worker operations. Check active Pro and the dedicated worker scope on
  each request, not only at worker registration.
- Revoke/disable presence immediately when the key is revoked, expires, loses
  tenant binding, or Pro expires.
- Rate-limit heartbeat, queue claims, messages, and polls; bound pending jobs
  per tenant and enforce leases/claim ownership atomically.
- Keep worker endpoints independent of MCP tool calls. No browser endpoint may
  submit MCP calls using the worker's key.
- Use standard error responses for offline, expired/revoked key, wrong tenant,
  expired chat, lease loss, and exhausted retries. Do not treat auth failures
  as offline or as success.

## Delivery phases

### 1. Lock product and protocol decisions

- Confirm each supported CLI runtime and its invocation interface.
- Confirm active Pro is required and add `agent-chat:worker` as a narrow key
  scope.
- Specify heartbeat TTL, claim lease, retry count, queue limits, and disposable
  session retention.
- Specify behavior when a worker goes offline after accepting a message: keep
  queued/retry status in the explicit agent lane, never fall back silently.

### 2. API schema and worker protocol

- Add dedicated persistence and migration for chat sessions, ordered messages,
  jobs/leases, and persistent worker presence.
- Add validated, rate-limited browser and worker endpoints and key-scope
  enforcement.
- Make enqueue/claim/complete idempotent and race-safe; ensure lease expiry
  recovers abandoned claims.
- Add API tests for tenant isolation, auth, Pro/scope checks, duplicate sends,
  simultaneous claims, expired leases, revoked keys, worker loss, and cleanup.
- Document endpoints and the security/retention contract.

### 3. Local worker

- Build the outbound-only worker client and one supported local model-agent
  adapter.
- Add tests for polling, heartbeat expiry, graceful shutdown, retries, duplicate
  completion, and MCP configuration without exposing secrets in logs.
- Test against a local API/test database and verify the worker can reach WRHSE
  from a network that cannot accept inbound connections.

### 4. Merchant client and setup

- Add the separate agent lane, status, enqueue, polling, error, and end-session
  UI while leaving `merchant-ask` behavior and tests intact.
- Add key-scope/setup guidance and presence to Profile → AI agents.
- Cover account switch/sign-out, stale polling responses, hidden tabs, offline
  transitions, retry behavior, and support/agent-lane separation.

### 5. Rollout

- Deploy the database migration before API code that requires it.
- Release API endpoints, then the worker package, then enable the client entry
  behind a feature flag or controlled rollout.
- Start with a small internal merchant cohort; observe queue age, lease
  reclaim, worker heartbeat, API load, and error rates without logging message
  content.
- Roll back by hiding/disabling the new entry and worker endpoints; existing
  `merchant-ask`, support chat, and MCP integrations remain operational.

## Acceptance criteria

- Existing `POST /api/assistant/merchant-ask` requests and current assistant
  behavior are unchanged when the user does not explicitly enter the agent
  lane.
- A merchant can use the local agent from any signed-in client while the
  merchant-controlled worker is online, including chat opened on a phone.
- WRHSE never needs an inbound connection to the worker and never runs a model.
- Only a worker authenticated with an active, appropriately scoped key for the
  same tenant can see or complete that tenant's jobs.
- A worker crash, duplicate request, concurrent claim, or lost response cannot
  silently drop or duplicate a chat turn; expired leases are recoverable.
- Key revocation, key expiry, tenant rebind, or Pro expiry prevents subsequent
  job access.
- The browser never receives, stores, or sends the worker's agent key.
- Existing merchant assistant, buyer assistant, and live support flows pass
  their current tests; new flows have focused API, worker, and widget coverage.

## Main implementation surfaces

- API: `wrhseapi/prisma/schema.prisma`, migration, a new merchant-agent-chat
  controller/route/service, `lib/merchantAgentKeys.ts` scope validation,
  `app.ts` route wiring, and `docs/API-SPEC.md` / `docs/ARCHITECTURE.md`.
- Client: `wrhseclient/src/api/`, `src/components/AssistantWidget/`, and
  `src/pages/Profile/` agent-key screens.
- Worker: a new package/repository with its own tests and setup guide; reuse
  the outbound client pattern where useful, but do not make the worker an
  inbound service.

## Out of scope for v1

- WRHSE-hosted model inference or provider API keys.
- WRHSE initiating MCP requests to a merchant machine.
- Arbitrary local tools, file access, wallet signing, or unrestricted
  automation. The worker's MCP access is bounded by the merchant's selected
  scopes and existing WRHSE controls.
- Replacing or changing the current deterministic merchant assistant.
