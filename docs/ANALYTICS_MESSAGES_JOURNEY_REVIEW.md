# Analytics and messages journey review

Reviewed 2026-10-04. Findings AM1–AM16 are implemented across the client and API. The code and database schema changed; the new API migration has not yet been applied or deployed. Docker remains stopped.

Scope: owner analytics access, periods, comparisons, country scope, historical sale items and marketplace areas, top products, payments, donations, ticket performance, CSV export, public/private storefront messaging entry points, authenticated buyer and merchant inboxes, username composition, thread creation, reading, sending, retrying, switching, pagination, deletion, notifications, account/store lifecycle and participant authorization. Client: `C:/merchantwrhse/wrhseclient`. API: `C:/merchantwrhse/wrhseapi`. No payment-server change is proposed by this review.

## Findings, ordered by impact

### AM1 — Unsent drafts follow the user into a different recipient's thread (P1)

The composer has one shared `draft` state. Selecting another conversation changes `selected` without clearing or saving the draft against its originating thread. Pressing Send posts that text to the new recipient.

Reproduced: type a private draft in A, open B, press Send. The API mock receives B's ID with A's draft.

Source: [selection](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Messages.jsx:261), [send](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Messages.jsx:323).

Fix: keep drafts per conversation, or clear them with explicit recipient context when switching.

### AM2 — Delayed operations update the wrong selected thread (P2)

Thread-selection responses have no request/version guard. The initial-load cancellation flag is checked before, but not after, awaited thread creation/detail calls. A slow earlier selection can replace a newer selection. Sending captures the correct original ID for the request, but its success updater appends the response to whichever conversation is selected at completion and clears the shared composer.

Reproduced separately: slow A selection overrides a later B selection; an A send resolves after opening B and appears in B's displayed history. The latter send was stored in A by the API, so this is a display/state corruption issue rather than a server recipient bypass.

Source: [initial loading](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Messages.jsx:146), [selection](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Messages.jsx:261), [send completion](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Messages.jsx:330).

Fix: guard all async completion paths with account and conversation identity; keep message/draft updates bound to the original thread.

### AM3 — Conversation creation can silently lose an initial message (P1)

The API accepts `text` in a create request, but returns an existing conversation before writing it. New thread creation and its first message are separate writes. If the message fails, the empty thread remains; retry hits the existing-thread branch and silently loses the original text. Concurrent thread-creation recovery also returns a thread without processing initial text.

Two handler reproductions passed: existing thread + initial text performs no message write; a failed first-message write leaves an empty thread and its retry returns HTTP 200 with no message. The current UI starts empty threads, so the initial-text loss affects this supported API flow and clients using it.

Source: [existing/create/initial text](C:/merchantwrhse/wrhseapi/controllers/merchantMessage.controller.ts:236), [race recovery](C:/merchantwrhse/wrhseapi/controllers/merchantMessage.controller.ts:273).

Fix: define explicit initial-message semantics, use a stable request ID and make creation plus message insertion atomic. Handle existing and raced threads consistently.

### AM4 — Incoming replies never refresh in an open inbox (P2)

Messages fetches only on initial load, page/query changes and manual thread selection. There is no polling, subscription or refresh control. The sidebar's ten-minute refresh only updates badges; it does not update the thread.

Reproduced: advance two minutes after preparing a new server reply. Thread fetch remains at one call and the reply never appears.

Source: [load dependencies](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Messages.jsx:146), [sidebar refresh](C:/merchantwrhse/wrhseclient/src/components/MerchantSidebar/MerchantSidebar.jsx:123).

Fix: add a visibility-aware refresh or subscription with safe merging, cancellation and bounded incremental history.

### AM5 — Retrying after a lost send response can duplicate messages (P2)

`sendMerchantMessage` creates a new UUID on every call. The UI preserves the draft on failure but its manual retry gets a different key, bypassing the API's deduplication.

Reproduced: reject a response as lost after acceptance, retry the same thread/text, and observe two different `clientId` values.

Source: [client send wrapper](C:/merchantwrhse/wrhseclient/src/api/merchantMessageApi.js:34).

Fix: allocate the ID when creating the pending send; retain it through retries until success or deliberate cancellation.

### AM6 — Deduplication is not bound to sender or payload (P2)

Both retry lookups use only conversation ID + client ID. The unique index has the same scope. Reusing another participant's client ID returns their message as a successful response to the current participant; reusing a key with changed text also silently returns the older payload. Client IDs are available in thread detail responses.

Reproduced: an owner's send receives HTTP 200 containing a buyer-authored message and the owner's text is not inserted. This does not let a nonparticipant access the conversation.

Source: [retry lookup](C:/merchantwrhse/wrhseapi/controllers/merchantMessage.controller.ts:352), [collision recovery](C:/merchantwrhse/wrhseapi/controllers/merchantMessage.controller.ts:377), [unique index](C:/merchantwrhse/wrhseapi/prisma/schema.prisma:1088).

Fix: scope keys to sender, verify text identity and return a conflict for a mismatched replay; migrate the unique constraint accordingly.

### AM7 — Username composition can select an ambiguous account (P2)

Messaging still uses case-insensitive `findFirst`. Profile updates permit case variants under the case-sensitive username unique constraint, so two matches can exist and the first is selected without a conflict. The immutable/ambiguity-safe team helper is not used here.

Handler probe confirms the first case-insensitive match is accepted. The collision prerequisite is established from the profile update and schema paths; no real account was renamed for this review.

Source: [message target lookup](C:/merchantwrhse/wrhseapi/controllers/merchantMessage.controller.ts:149), [profile updates](C:/merchantwrhse/wrhseapi/controllers/account.controller.ts:299), [team lookup helper](C:/merchantwrhse/wrhseapi/lib/teamAccess.ts:22).

Fix: reject multiple matches, return the resolved recipient identity, and normalize username changes consistently with registration.

### AM8 — Thread creation leaves inbox counts and pages stale (P2)

Compose and deep-link creation prepend a row without updating `totalCount`, page or authoritative list data. Opening an existing off-page thread can likewise insert it into the current page. Sending updates a preview without restoring updated-time ordering. Deleting a row on a nonempty page also leaves an underfilled page until reload.

Reproduced: starting the eleventh thread produces eleven rows while the count remains ten and no Next page control appears.

Source: [deep-link prepend](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Messages.jsx:182), [compose](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Messages.jsx:282), [deletion](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Messages.jsx:233), [send preview](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Messages.jsx:334).

Fix: refresh paginated metadata after mutation, clamp pages and preserve server ordering rather than mixing selected-thread state into page contents.

### AM9 — Failed deep links are marked handled before they succeed (P2)

`handledRequestRef` is set before awaited creation/opening. A transient failure leaves the request marked handled, and subsequent page changes skip it. For a buyer arriving from a storefront, the Messages page supplies no explicit retry control for starting that failed thread.

Source-traced: [request marked handled](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Messages.jsx:163), [error path](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Messages.jsx:214).

Fix: mark a request handled only after success; retain pending intent and expose Retry.

### AM10 — Message badges treat unopened threads as seen and outgoing activity as unread (P2)

Opening the inbox or clicking its navigation marks a single account-wide timestamp as seen, including threads on other pages that were never opened. Badge counting compares all updated timestamps against it, without distinguishing the latest sender. Only the first fifty conversations are inspected, so the count is also capped by one result page. Seen state is local to each browser/device.

Source-traced: [inbox mark seen](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Messages.jsx:148), [badge counting](C:/merchantwrhse/wrhseclient/src/components/MerchantSidebar/MerchantSidebar.jsx:113), [local timestamp](C:/merchantwrhse/wrhseclient/src/lib/merchantNotifications.js:8).

Fix: track per-participant read position per conversation and count incoming unread activity on the server. Mark it read after the thread successfully loads.

### AM11 — Normal messaging shares an overly restrictive IP budget (P2)

Conversation creation/open-by-store and deletion both use `supportStartLimiter`: five requests per hour, default IP key, with no exemption for existing threads. Merchants and buyers on the same office or carrier connection share this budget, and deleting a thread consumes a slot needed to contact another merchant.

Source-traced: [create/delete routes](C:/merchantwrhse/wrhseapi/routes/merchantMessage.route.ts:27), [limiter](C:/merchantwrhse/wrhseapi/lib/rateLimit.ts:110).

Fix: use dedicated authenticated-user limits, separate deletion from initiation and treat an existing-thread lookup separately from creating a new recipient relationship.

### AM12 — Thread history grows without bounds and is loaded again for every send (P2)

Thread details return all messages. The same detail helper is called merely to authorize a send, loading every text/client ID before inserting one message. Create-existing and race recovery also return the complete history. These operations get progressively more expensive as a legitimate conversation grows.

Handler probe confirms sending requests the full message relation with no limit. No load test or production volume measurement was performed.

Source: [detail helper](C:/merchantwrhse/wrhseapi/controllers/merchantMessage.controller.ts:44), [send authorization](C:/merchantwrhse/wrhseapi/controllers/merchantMessage.controller.ts:339).

Fix: separate a lightweight participant check from cursor-paginated history; use deterministic createdAt/ID ordering and incremental refresh.

### AM13 — Analytics can export old results under a new scope (P2)

Changing days/scope retains `data`. Export is enabled whenever data exists and takes scope/days from the current controls rather than the fetched result. While a new request runs, or after it fails, the dashboard and CSV use the old figures with new metadata. The existing active flag correctly prevents an older request response from winning; it does not solve this mismatch.

Reproduced: load ALL with $123 sales, select Local, fail its request. Local remains active, $123 remains displayed and Export stays enabled.

Source: [data loading](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Analytics.jsx:221), [export](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Analytics.jsx:321).

Fix: bind result data to its successful query key and metadata. Disable export during a mismatch/failure or clearly retain the prior selection and label.

### AM14 — Refunded purchases remain ordinary sales without adjustment (P2)

Analytics does not inspect `oversoldResolution` or expose refund/net metrics. An order marked REFUNDED still contributes to sales, units, product/area performance, payment mix and average order value. The UI also labels every purchase count as completed orders even though collection status is not filtered. Historical gross sales can legitimately be retained, but the present UI does not disclose that meaning or distinguish returned money.

Reproduced: a marked-refunded $25 purchase contributes $25 to summary and payment sales. No refund operation was performed.

Source: [analytics selection](C:/merchantwrhse/wrhseapi/controllers/analytics.controller.ts:67), [refund state](C:/merchantwrhse/wrhseapi/controllers/order.controller.ts:511), [completed-order label](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Analytics.jsx:498).

Fix: define and label gross sales, refund adjustments and net sales explicitly; distinguish paid orders from fulfilled orders. Keep payment/refund execution separate from reporting.

## Additional gaps

- **AM15 (P3): current-range queries have no end boundary.** Future-dated purchase/donation/ticket rows are included in totals while the daily timeline ends today. A controlled future-row probe returned $10 total sales and $0 timeline sales. Add an exclusive end-of-day boundary consistently. [Query](C:/merchantwrhse/wrhseapi/controllers/analytics.controller.ts:71).
- **AM16 (P3): store logo avatars never receive their image from this API.** Messages supports `store.logoUrl`, and existing tests supply it, but every conversation store select and list projection omits it. Real responses therefore use fallback initials. [Store projection](C:/merchantwrhse/wrhseapi/controllers/merchantMessage.controller.ts:14), [avatar](C:/merchantwrhse/wrhseclient/src/pages/StoreSetup/Messages.jsx:27).

## Verified boundaries and intended behavior

- Analytics derives the merchant tenant from the authenticated account's registered payment configuration. Client-supplied team/store query values cannot select another merchant's analytics.
- Conversation list, read, send and delete paths require the logged-in buyer or current store owner. The outsider probe confirms read/send/delete return 404 without mutation. Team membership does not grant private inbox access.
- New-message text is trimmed and capped at 2,000 characters. UI rendering uses text nodes. Self/own-store conversation creation is rejected.
- Conversation identity is unique per store/buyer; message insertion and conversation timestamp update share a transaction. Ordinary same-key retries are recognized by the server, subject to AM5/AM6.
- Delete deliberately removes the thread for both participants and cascades messages; the confirmation says this explicitly. This is intended behavior, not a newly identified bug.
- Sale area snapshots preserve newer historical category/area attribution after catalog changes; current-product lookup is only used for legacy items. Archived orders remain part of analytics intentionally, because archiving does not undo a sale.
- Donations intentionally remain store-wide under Local/Global; the server comments document this. Country filtering and ticket performance use different inputs, so the interface should make the scope boundary clearer. Legacy purchase rows with null deliveryCountry require an explicit Unknown-location bucket if Local + Global are expected to reconcile to ALL.

## Validation and limits

- Eight controlled API review probes and one existing messaging test passed (9 total).
- Seven client review probes and twelve existing Messages/Analytics tests passed (19 total).
- Review probes assert the observed faulty behavior; they are evidence, not permanent correctness tests. Copies are saved in `C:/Users/JacklineTambo/AppData/Local/Temp/wrhse-analytics-messages-review-probes` for conversion during implementation.
- Source-only findings are explicitly marked. No real messages were sent, accounts renamed, orders refunded or production rows changed. Docker stayed stopped; no database or load test ran for this review.
- Temporary probe files were removed from both repositories after verification; reproduction copies remain in the system temporary directory.

## Implementation status

- Analytics fetch results now stay bound to their date/scope selection; failed requests disable export and offer retry. CSV text cells beginning with spreadsheet formula markers are escaped. API ranges stop at the end of today, Global includes legacy unknown-country purchases, and fully refunded orders are reported separately and excluded from net sales, item performance and payment mix. The display labels net sales and paid orders.
- Inbox creation updates server pagination data. Thread selection and send completions are bound to their original conversation. Drafts stay with their conversation; failed sends keep a stable client request ID for retries.
- Thread reads now poll for newer replies while visible and support fetching older history in bounded pages. A server-side per-conversation read marker powers unread badges across devices and includes threads beyond the current page.
- API message creation and retries use stable, sender-scoped idempotency keys and reject reused keys with different text. Username lookup rejects case-insensitive ambiguity; profile changes normalize usernames. Send authorization loads only the participant record, not full message history.
- Store logo URLs now appear in conversation summaries. Start/delete rate limits are keyed by authenticated user, and delete has its own higher limit.
- New migration `20261004130000_merchant_message_delivery_analytics` backfills message retry keys, tightens their uniqueness to sender/conversation, and creates per-user read markers. Apply this migration before deploying the API.
- Prisma schema validation, Prisma client generation, API type checking, client type checking, focused ESLint and diff whitespace checks passed. Tests were not run during this implementation.
