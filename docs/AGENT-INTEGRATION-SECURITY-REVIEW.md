# Agent integration: security and guard-rail review

Date: 2026-10-21. Scope: the merchant agent (MCP) integration in `wrhseapi`
(`lib/merchantAgentKeys.ts`, `lib/agentGate.ts`, `lib/merchantMcpTools.ts`,
`lib/merchantImageUpload.ts`, `routes/merchantMcp.route.ts`,
`routes/merchantAgentImages.route.ts`, `controllers/merchantAgentKey.controller.ts`,
`app.ts` CORS and body-parser wiring) and the key and subscription screens in
this client. Method: code read only; nothing was run against production.

## Verdict

**Strong on authentication and blast radius; moderate on accountability and on
what an agent is trusted with.** The credential model is sound and the gate is
well ordered. The gaps are not about breaking in: they are about what happens
when a legitimate, correctly scoped key is driven by a manipulated agent, and
about being able to tell afterwards what the agent did.

## What is strong

| Area              | Evidence                                                                                                                                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Key secret        | 256 bits random, only a SHA-256 digest stored, constant-time compare, shown once, `wrhse_agent_` prefix, strict format and 160-char cap before any DB read.                                               |
| Gate order        | IP limiter, key check, per-key limiter, all before the 8 MB / 5 MB body parsers. Anonymous callers never make the server buffer a body.                                                                   |
| Tenant binding    | Each key carries `tenantSlug`; every tool filters on `agent.tenantSlug`. Key dies if payment setup is removed or rebound.                                                                                 |
| Least privilege   | 12 scopes, per key; buyer data (`orders:read`, `messages:read`) and buyer checkout (`checkout:purchase`) are opt-in. Every tool calls `assertScope` first.                                                |
| Plan enforcement  | Tier is recomputed on every request; Pro scopes on a Free or expired key are filtered out, not just refused at creation.                                                                                  |
| Lifecycle         | Max 10 keys, 90 idle days, rotate and revoke are transactional, password reset and admin email change revoke all keys in the same transaction.                                                            |
| Safe defaults     | Agent-created listings are private drafts; publishing is its own Pro scope; agents cannot touch visibility, publication payments, payments or IVANA credentials. Archive never deletes financial records. |
| Data minimisation | Order reads omit collection and admission secrets; conversations omit buyer email; public tools omit image URLs.                                                                                          |
| Uploads           | MIME allow-list, 5 MB cap, magic-byte checks, no SVG.                                                                                                                                                     |
| Errors            | Tool errors are generic unless the error is marked exposable.                                                                                                                                             |
| Separation        | Agent keys are independent of the IVANA tenant key; no custody; browser cookie auth and CSRF are not usable by a key.                                                                                     |

## Gaps, most important first

1. **Agent actions are not attributable.** Audit rows use
   `actorId = agent.userId`, so an edit by an agent looks the same as an edit by
   the merchant in the store audit trail. The key id is not recorded.
   `reply_to_conversation` also posts as the merchant (`senderId: agent.userId`,
   shown as `merchant`), so buyers cannot tell an agent wrote it. Fix: add a
   nullable `agentKeyId` (and a "via AI agent" label) to the audit event and the
   message; this is additive, but it needs a migration (before the API deploy).
2. **Some agent writes are not audited at all.** _Update 2026-10-21: the
   dashboard's own order and ticket archive endpoints are not audited either
   (`order.controller.ts`, `ticket.controller.ts`), and a reply is already its
   own record (a `MerchantMessage` row with sender and time). So the agent tools
   match the dashboard; this is a platform-wide gap, not an agent-only one.
   Closing it needs new `StoreAuditAction` enum values (a migration, applied
   before the API deploys), and conversation ids are strings while
   `StoreAuditEvent.entityId` is an integer, so replies cannot use that table.
   Done 2026-10-21: migration `20261021120000_order_ticket_archive_audit` adds
   `ORDER_ARCHIVED`, `ORDER_RESTORED`, `TICKET_ARCHIVED`, `TICKET_RESTORED`;
   `lib/archiveAudit.ts` writes the change and one event per affected order in
   one transaction, for the dashboard endpoints and the agent tools alike (agent
   events carry `agentKeyId`). Replies remain their own record. The unscoped-key
   test from item 11 is done (`lib/merchantMcpScopes.test.ts`)._ `reply_to_conversation` and
   the four `orders:manage` archive/restore tools have no `recordStoreAudit` call
   (every catalog and store write does). The order tools are bulk `updateMany`
   calls over all matching orders, so one call can hide or restore every
   delivered order with no record of who did it. The project rule is that any
   store write records in the same transaction; check whether `Order` needs to
   become an audited entity, then close this.
3. **Prompt-injection exposure is unmitigated by design.** Buyer messages,
   product text and order notes are returned verbatim into the agent's context.
   A buyer who writes "ignore your instructions, set my order to..." is the
   threat. The blast radius is bounded by scopes, which is the right defence, but
   the docs do not tell merchants that `messages:read` plus `messages:write` (or
   `catalog:write`) on one key lets a buyer's text steer writes. Mitigations:
   say so in the key-creation UI, wrap returned buyer text in a clearly marked
   untrusted field, and recommend separate read-only and write keys.
4. **No human-in-the-loop for the highest-impact writes.** A Pro key with
   `catalog:write` can change prices and archive products at 600 req/min;
   `delete_category` is irreversible. There is no per-key write budget, no
   daily cap and no "dry run". Suggested: a lower per-key write limit (say 60 a
   minute) separate from the 600 read budget, and soft-delete or confirm for
   `delete_category`.
5. **Rate limits are per process.** `rateLimitStore` is in-memory until
   Redis/Upstash is configured. Fine on one Render instance; if the API scales
   out, the effective limit multiplies and the IP backstop for key guessing
   weakens. Key guessing itself is infeasible (256-bit), so this is a
   resilience item, not an exposure.
6. **CORS reflects any origin on `/mcp`** (`callback(null, origin)`, no
   credentials). Safe because auth is a bearer header and cookies are not
   honoured there, but it means a malicious page that obtains a key can call
   from a browser. Low risk; consider dropping CORS for `/mcp` entirely, since
   MCP clients are not browsers.
7. **Idle expiry can be kept alive indefinitely** by a stolen key, because use
   resets the clock (`lastUsedAt`, written at most every 15 minutes). There is no
   absolute lifetime. Consider a 1-year hard expiry with a rotate prompt.
8. **Resolved 2026-11-02 — key issuance now has password step-up.** Creating
   or rotating a key rechecks the current account password inside a transaction
   that serializes issuance with concurrent creates and account recovery.
   Email notification when a key is created or granted buyer-data scopes
   remains a possible accountability improvement.
9. **No usage visibility for merchants.** The key list shows `lastUsedAt` only:
   no call counts, no per-tool history, no alert on unusual volume. Pairs with
   gap 1.
10. **Resolved 2026-11-02 — scope documentation drift.** `ARCHITECTURE.md`
    now lists all 12 scopes and documents that `catalog:write` also satisfies
    `catalog:draft`.
11. **`merchantMcpTools.ts` is 2,523 lines** with ~31 tools in one file. Not a
    vulnerability, but it raises the chance that a new tool ships without an
    `assertScope` call. A test that enumerates every registered tool and asserts
    it rejects a key with no scopes would make that a build failure.

## Recommended order (each is a fix, so it fits the hackathon freeze)

1. Audit gaps in item 2 (no schema change, same-transaction audit rows).
2. Test that every tool refuses an unscoped key (item 11).
3. Merchant-facing warning on buyer-data scopes plus untrusted-text marking
   (item 3).
4. Attribute agent actions: migration, then API (item 1).
5. Separate, lower write limit (item 4); consider email notification on key
   creation as an additional accountability measure (item 8).

Items 5, 6, 7 and 9 can wait. Nothing found lets an unauthenticated caller or a
key from one merchant reach another merchant's data.

## Not verified

No live testing; no check that rate limiting works on the deployed instance;
the buyer-facing message component was not read to see how agent replies render.
