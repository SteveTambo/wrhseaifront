# Account, authentication, contact, footer and assistant journey review

Reviewed: 2026-10-04. Status: fixes applied and verified.

## Scope and evidence

Traced the WRHSE client, WRHSE API and the IVANA reward preflight/payout integration. Journeys include account loading and updates, password changes, account deletion, email-change requests, wallet rewards, signup and confirmation, login and verification, password recovery, contact submission and retries, footer navigation and installation, public and merchant assistant questions, ticket scanning, live-support start/send/poll/end/resume, and account/session transitions.

Priority: P1 = high impact, P2 = functional or correctness defect, P3 = lower impact recovery gap. Findings below are supported by code paths; examples explicitly marked as reproduced were exercised locally with synthetic data or mocks. No production account, database, contact submission, email, reward transfer or support conversation was changed.

Existing focused checks passed: 79 client tests in nine files and 47 API tests in seven files. These tests do not cover all findings below. Additional temporary, in-memory reproductions confirmed username-validation inconsistency, bcrypt truncation, inventory undercounting, incorrect delivery date filtering, unsold-ticket interpretation, rolling-period rewriting, chained follow-up loss and StrictMode action feedback. No new test files were added.

## Findings

### F01 — P1: Security changes leave older authentication challenges usable

API: `controllers/account.controller.ts:353`, `controllers/auth.controller.ts:640`, `controllers/adminAccount.controller.ts:94`.

Password changes increment `tokenVersion` but leave existing login OTPs, password-reset links and team-member OTPs intact. Password reset consumes its own reset token but leaves login/team OTPs intact. Admin email change clears login OTPs but leaves a reset link previously emailed to the old address and a team OTP sent there intact. Those challenges are not bound to the security version. A login OTP issued before a reset can subsequently mint a session at the new version; an old reset link can overwrite a newly chosen password or recover the account after its email moves.

Fix: invalidate outstanding security challenges in the same transaction as password/email changes, and bind challenge issue/consumption to the relevant account security state. Preserve the caller's replacement session only for an authenticated password change.

### F02 — P1: Account deletion does not recheck the security state at deletion

API: `controllers/account.controller.ts:386`, `controllers/account.controller.ts:436`.

Deletion reads the password and checks it before a separate transaction. The eventual user delete matches only the user ID. A password reset/change that completes while bcrypt or other pre-delete work is pending does not stop the older request from deleting the account, store and saved payments configuration using the now-obsolete password/session.

Fix: lock or conditionally consume the validated password/version inside the deletion transaction before deleting dependent records. Roll back the entire deletion if security state changed.

### F03 — P2: Signup deletes fresh pending accounts, not just stale ones

API: `controllers/auth.controller.ts:94`, `controllers/auth.controller.ts:122`.

`clearStaleUnverifiedConflict` filters only on unverified status and matching username OR email. It has no expiry/age condition. A second signup with the same username but a different email immediately deletes a fresh account whose owner is entering a valid confirmation code. Signup resends also delete/recreate the pending user and rotate its ID rather than issuing a challenge for the same pending signup.

Fix: reclaim genuinely expired pending identities, preserve live pending signups and use a dedicated resend operation bound to the pending signup. Handle concurrent confirmation/resend without deleting an unrelated pending account.

### F04 — P2: Account username edits bypass signup's username rules

API: `lib/schemas.ts:149`, `controllers/account.controller.ts:299`.

Signup enforces 3–30 characters and letters/numbers/underscore/period. Account updates enforce only the minimum. Reproduced: `other@example.com` is rejected by signup but accepted by account updates. Spaces, punctuation and oversized usernames can also be stored. Email-shaped usernames create ambiguity in login's username-OR-email lookup, and usernames outside the team/assistant parser vocabulary become difficult to address.

Fix: share one normalized username schema between signup, availability and account updates; handle any existing legacy values deliberately.

### F05 — P2: Password creation accepts values bcrypt cannot distinguish

API: `lib/schemas.ts:24`, `lib/schemas.ts:72`, `lib/schemas.ts:103`.

Signup, reset and password change enforce a minimum but no bcrypt byte limit. Reproduced: a hash of 72 ASCII `a` characters followed by `X` also accepts the same prefix followed by `Y`. UTF-8 multibyte passwords reach this limit with fewer characters. The UI presents these as different passwords although authentication ignores their differing tail.

Fix: consistently enforce bcrypt's 72-byte limit, with an accurate message, or adopt a deliberate hashing approach that preserves the full password. Do not silently truncate.

### F06 — P2: Failed OTP delivery is reported as successful delivery

API: `controllers/auth.controller.ts:139`, `controllers/auth.controller.ts:264`.

Signup/login save a replacement code, catch the email sender's error, then still return success saying to check the inbox. During an email outage the user enters a code step with no obtainable code; resend can invalidate the last delivered code while also reporting success. Team-member OTP delivery already has explicit failure handling, demonstrating the missing behavior in these flows.

Fix: return a recoverable delivery failure for signup/login and avoid claiming a code was sent. Guard challenge cleanup by its hash so a failed older send cannot clear a newer challenge. Keep password-recovery responses appropriately generic.

### F07 — P2: OTP consumption omits expiry and attempt guards at write time

API: `controllers/auth.controller.ts:379`, `controllers/auth.controller.ts:494`.

Confirmation/login check expiry and attempts on the initial read, but the consuming write matches only ID and OTP hash. A code can expire while the request is pending. A final wrong-guess increment can also reach the attempt limit before its cleanup runs, while a correct request still consumes the hash. The team-member consuming write correctly includes expiry and attempt conditions.

Fix: include live expiry, remaining attempt budget and applicable verification/security state in the atomic consuming write.

### F08 — P2: Verification resends and changing credentials can race each other

Client: `src/pages/Login/Login.jsx:42`, `src/pages/Login/Login.jsx:90`, `src/pages/Signup/Signup.jsx:105`, `src/pages/Signup/Signup.jsx:135`.

Resend has no in-flight guard or busy state and remains usable during verification. Multiple resends can rotate codes out of order, and verification can compete with a replacement code. Credential fields also remain editable during the initial request: the login challenge may be sent for the submitted account while the verification step reads the subsequently edited identifier. Signup's frozen `submittedEmail` can differ from the current form used on resend. Signup provides no way back to correct an email typo after submission. Late verification can still dispatch a login after the user returns to the credentials step.

Fix: bind the code step to a submitted credential snapshot, serialize send/resend/verify, invalidate abandoned operations, and provide an explicit correction path. Replace the signup `#` resend link with a non-navigation control.

### F09 — P2: Account action feedback breaks under development StrictMode

Client: `src/hooks/useAsyncAction.js:52`, `src/main.jsx`.

The mounted ref is initialized true and set false by effect cleanup, but effect setup never sets it true again. React development StrictMode's setup/cleanup/setup sequence leaves it false. Reproduced with the actual hook inside StrictMode: a successful action returns but `success` remains null and `loading` never updates. Profile save, password change and account deletion use this hook. The effect replay issue affects development; production builds do not perform that replay.

Fix: restore the mounted ref in effect setup and keep callbacks/results scoped to the current component/action lifecycle.

### F10 — P2: Password reset leaves a stale signed-in client account

Client: `src/pages/ResetPassword/ResetPassword.jsx:40`.

The API invalidates existing sessions after reset. The page navigates to login without clearing persisted Redux credentials. Until another authenticated request rejects, the navbar and protected-route state can still present the invalidated account as signed in. Opening a recovery link while already signed in exposes this transition.

Fix: clear local authentication/cache state after successful reset and retain the success notice for the login page. Ensure the server-side cookie behavior matches the transition.

### F11 — P2: Reward claim can continue for a wallet the UI has disconnected

Client: `src/pages/Profile/WalletPanel.jsx:146`, `src/pages/Profile/WalletPanel.jsx:217`, `src/pages/Profile/WalletPanel.jsx:232`.

Disconnect remains enabled while a claim is awaiting preflight or ATA creation. The wallet-change effect resets progress, but the running handler retains its original address and proceeds to `claimRewards` without checking the current wallet. The displayed recipient can change or disappear while payout still targets the original wallet. IVANA validates the submitted address/ATA; it cannot detect that the client has changed its displayed wallet.

Fix: bind claim progress and recipient to an immutable claim attempt, lock conflicting wallet controls, and verify wallet identity before starting irreversible signing/payout work. Clearly preserve/recover a payout already submitted.

### F12 — P1: Assistant conversation and pending replies survive account transitions

Client: `src/components/AssistantWidget/AssistantWidget.jsx:89`, `src/components/AssistantWidget/AssistantWidget.jsx:93`, `src/components/AssistantWidget/AssistantWidget.jsx:134`.

The global widget stays mounted across routes. It never clears merchant replies, draft, errors or live-support state on logout/account change. Its merchant lookup depends on a boolean authentication flag, so a direct account A-to-B switch does not rerun it. An in-flight merchant response also has no account/generation check before appending. Store/order/ticket data already shown for A can remain visible after logout or appear after B signs in. This is a client disclosure; the merchant endpoint itself remains tenant scoped.

Fix: scope sensitive conversation/support state to the initiating account, reset it on identity transitions, and reject stale responses. Apply explicit ownership rules when resuming a stored support chat.

### F13 — P2: Assistant merchant mode becomes stale during onboarding

Client: `src/components/AssistantWidget/AssistantWidget.jsx:118`, `src/components/AssistantWidget/AssistantWidget.jsx:399`; `src/api/assistantApi.js`.

The widget checks `hasKey` only when authentication toggles. Saving a payments key while already logged in does not refresh it, so a new merchant stays in buyer mode until reload/relogin. Removing or changing the key can leave the reverse state. API comments promise a no-tenant 403 fallback to the public assistant, but `sendText` only displays the error; no fallback exists. Account/team workspace changes likewise are not represented in assistant mode.

Fix: refresh mode from account-scoped onboarding state/invalidation and implement a narrow no-tenant fallback. Do not treat session-expiry or unrelated authorization failures as public fallback.

### F14 — P2: Sending a live-support message can skip unseen support replies

Client: `src/components/AssistantWidget/AssistantWidget.jsx:161`, `src/components/AssistantWidget/AssistantWidget.jsx:334`.

`applySupportMessages` advances the polling cursor to the maximum ID of every applied message, including the send response. If the last poll saw ID 10, an agent posted ID 11 and the visitor's send returns ID 12, the cursor moves directly to 12. Subsequent polls request IDs greater than 12, so reply 11 is never loaded. This also affects a long history returned in capped pages.

Fix: advance the read cursor only from ordered polling/history responses. Merge send acknowledgements without moving past unseen messages; scope merge/cursor updates to the current chat.

### F15 — P2: The widget strips conversation turns required for follow-ups

Client: `src/components/AssistantWidget/AssistantWidget.jsx:391`. API: `lib/assistantConversation.ts:44`, `lib/assistantConversation.ts:52`.

The widget sends only buyer/user messages. The server's `which products?` follow-up requires the preceding assistant reply about pending collections, so the real widget cannot trigger it. Chained date follow-ups also fail because the resolver examines only the latest user turn: reproduced `how many orders today` → `yesterday` → `this month` leaves the last question unresolved.

Fix: send a bounded context containing both roles within the API limits, and preserve a structured or resolved metric intent across chained follow-ups. Truncate long replies safely rather than violating the 500-character context limit.

### F16 — P2: Failed assistant requests discard the editable question

Client: `src/components/AssistantWidget/AssistantWidget.jsx:395`, `src/components/AssistantWidget/AssistantWidget.jsx:412`.

Sending clears the draft before the request. Failure displays an error but does not restore the question or provide a retry action. The question remains as a bubble, requiring retyping/copying; retrying manually also adds duplicate context. The support-send branch restores the draft, while assistant-send does not.

Fix: keep a retryable pending question or restore the draft on failure without duplicating completed conversation turns. Ignore stale failures after switching account/mode.

### F17 — P2: Today's assistant metrics omit archived activity and load entire history

Client: `src/api/assistantApi.js:43`, `src/api/assistantApi.js:71`, `src/api/assistantApi.js:93`. API: `controllers/order.controller.ts:452`, `controllers/ticket.controller.ts:120`, `lib/archiveFilter.ts`.

The client counts today's delivered/redeemed records using list endpoints with their default unarchived filter. Clearing today's rows makes the reported activity disappear even though collection/admission happened. `fetchAllPages` also starts all remaining historical pages simultaneously with no concurrency/size bound. A large store can hit rate limits and download its whole delivered/redeemed history to answer a single count.

Fix: calculate these metrics on the server using delivery/redemption timestamps and include archived records. Avoid full-history client pagination for aggregates.

### F18 — P2: Assistant period queries use inconsistent or wrong date semantics

API: `lib/merchantAssistant.ts:298`, `lib/merchantAssistant.ts:695`. Client: `src/api/assistantApi.js:29`.

Reproduced: `how many delivered orders yesterday` filters `createdAt`, rather than `deliveredAt`. The today's client shortcut hides this for some exact phrases but yesterday/follow-ups still use the backend path. `last 7 days` and `past week` are rewritten to the current calendar week; `past month` is rewritten to the current calendar month. Client windows use the device timezone, while server windows use the server runtime timezone, so today/yesterday counts can differ around midnight.

Fix: choose the event timestamp by metric, implement rolling and calendar periods separately, and use one explicit timezone across assistant/analytics. Do not silently answer an unsupported period with all-time data.

### F19 — P2: Inventory overview reports a partial sum as the complete stock total

API: `lib/merchantAssistant.ts:350`, `lib/merchantAssistant.ts:357`, `lib/merchantAssistant.ts:371`.

Only 50 products are read, while a separate count includes the whole catalog. The displayed recorded-unit total is summed from the first 50 and presented as the store total. Reproduced with 60 one-unit products: the reply says `60 products and 50 recorded units`. Matching-stock queries also search only the newest 2,000 indexed products, without disclosing that older products are omitted.

Fix: compute the complete aggregate separately from the capped display list and avoid definitive missing/total claims from a truncated index.

### F20 — P2: Unsold-ticket questions count already purchased unused tickets

API: `lib/merchantAssistant.ts:644`.

`unsold`, `left` and `available` are mapped to existing tickets with status VALID. These are issued tickets whose admission has not been redeemed, not the remaining ticket inventory available to buy. Reproduced: asking how many unsold tickets produces an unused-ticket count. Capacity can be zero while many purchased tickets remain VALID.

Fix: distinguish sales inventory/capacity from issued-ticket admission status and route each wording to the corresponding source of truth.

### F21 — P2: Financial/performance answers disagree with analytics and requested scope

API: `lib/merchantAssistant.ts:294`, `lib/merchantAssistant.ts:431`, `lib/merchantAssistant.ts:496`, `lib/merchantAssistant.ts:603`. Compare `controllers/analytics.controller.ts:185`.

Product/area ranking ignores time words, so `best product this month` returns an all-time result. Ranking/revenue queries retain orders marked `oversoldResolution=REFUNDED`, while analytics excludes them from net sales. Generic order/revenue aggregation also mixes purchase and donation rows. Finally, `profit` is rewritten to `revenue` even though no cost or profit calculation exists.

Fix: share validated metric definitions and filters with analytics, distinguish gross/net sales and donations, honor period/scope, and explain when profit cannot be calculated.

### F22 — P2: Public assistant search ignores the buyer's shipping country

API: `controllers/assistant.controller.ts:57`, `lib/productSearch.ts`. Compare client `src/components/SearchPanel/SearchPanel.jsx`.

Navbar search supplies `buyerCountry` so LOCAL stores outside the buyer's country are filtered out. Public assistant requests provide no country and call `searchCatalog(message)` with no country, explicitly searching every approved store. It can recommend a local-only item that the same buyer cannot discover/receive through the normal search journey.

Fix: carry a validated country context into public assistant catalog searches and keep visibility/shipping eligibility consistent with marketplace search.

### F23 — P2: Built-in assistant guidance advertises unsupported checkout/mobile paths

API: `lib/defaultKnowledge.ts:37`, `lib/defaultKnowledge.ts:159`. Client: `src/components/Cart/Cart.jsx:51`.

The built-in payment answer advertises USDT, but active cart/category checkout choices are USDC/HBX. The mobile answer only instructs users to open the site inside Phantom/Solflare, omitting the native Android product and installed-wallet path. These are built-in fallback/seed facts; stored knowledge rows can override them, so this review does not claim the currently deployed knowledge table contains the same text.

Fix: align built-in and seeded knowledge with current checkout capabilities and native/browser journeys; review deployed overrides when rolling out the fix.

### F24 — P2: Contact submission can erase edits made during the request

Client: `src/pages/Contact/Contact.jsx:44`, `src/pages/Contact/Contact.jsx:73`.

Only the submit button is disabled while sending. Inputs remain editable. When the earlier submission succeeds, the handler replaces the form with success and resets all fields, discarding newer text the visitor entered while waiting. `noValidate` also removes browser email validation, while local validation checks only nonempty fields; malformed email reaches the API instead of being caught at the field.

Fix: lock the submitted form or preserve a separately edited draft, clear only the acknowledged snapshot, and add accessible email validation. Keep existing retry idempotency for the same submitted payload.

### F25 — P2: Assistant opening/closing lacks keyboard focus management

Client: `src/components/AssistantWidget/AssistantPanel.jsx:41`.

The custom panel declares a dialog but does not move focus into it, handle Escape, or restore focus to the launcher. Opening via keyboard leaves focus on the launcher instead of the question field; closing can strand focus in removed content. A modal focus trap is needed only if the panel is intended to block background interaction; currently it behaves as a nonmodal panel.

Fix: define modal/nonmodal behavior explicitly, move and restore focus appropriately, and support Escape without disrupting an active scanner/dialog.

### F26 — P3: Footer install prompt rejection has no recovery handling

Client: `src/lib/installApp.js:145`, `src/components/InstallApp/InstallApp.jsx:31`.

`event.prompt()` is invoked without awaiting its promise, and the caller has no catch around prompt/user-choice failures. A browser rejection can become an unhandled promise and leave the visitor with no message or alternate installation path. Ordinary accepted/dismissed/unavailable results are handled.

Fix: await/catch the prompt and choice, provide a fallback instruction, and guard concurrent taps. Separately, the APK link appears during the platform-unknown first render (`Footer.jsx:45`) before disappearing on iOS; defer platform-specific content to avoid that flash.

## Paths that were traced without finding a direct break

- Footer Contact, Terms, Privacy and EULA links match registered routes. The Android download path exists in `public/downloads/wrhse.apk`, and native builds deliberately strip that download from the native bundle.
- Contact stores the request before attempting its notification email. Its client reuses an idempotency key for an unchanged retry, and the API handles duplicate-key races. Notification failure therefore does not itself lose the saved message.
- Public assistant catalog queries use approved/public tenant slugs. Merchant assistant database lookups constrain `tenantSlug`; this review found no cross-tenant server query in those handlers.
- Support uses a high-entropy visitor token stored as a hash, checks it before visitor reads/writes, bounds history pages, and deletes conversation messages when a chat ends. The cursor issue in F14 is a client completeness problem.
- Account APIs use the verified account ID rather than a user-supplied target ID. Account email editing is refused; the request journeys through Contact to the admin operation. Password changes reissue the caller's cookie at the incremented session version.
- Reward preflight checks SOL and HBX ATA readiness through IVANA before payout reservation. The wallet-transition issue in F11 remains at the client boundary.

## Limits and follow-up

Implemented the fixes described above across the WRHSE client and API, including authentication challenge invalidation, race-safe account deletion, resend and form-state handling, assistant identity/context and metric corrections, support polling, wallet claim guards, contact validation, accessible panel behavior and install recovery. Verification passed: client coverage (752 tests across 114 files), API tests (472), client/API typechecks, client lint, style lint, type-suppression check and `git diff --check`. This does not validate live email delivery, production knowledge overrides, browser installation behavior or the deployed APK. Docker stayed stopped. No migration, commit, push or deployment was performed during this pass.

Remaining follow-up is limited to validating live email delivery, production knowledge overrides, browser installation behavior and the deployed APK, plus adding coverage for security transitions and message-cursor cases not exercised by the current suite.
