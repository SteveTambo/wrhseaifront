# IVANA merchant KYC/KYB implementation plan

## Purpose and recommendation

Make merchant KYB the first setup task after IVANA account email confirmation.
Keep IVANA as the system of record for verification and sensitive evidence.
Do not add identity documents or compliance fields to WRHSE's public Store
profile. Release payment access only after the tenant reaches the approved
state required for its jurisdiction and risk level.

This is an implementation plan, not a legal determination. IVANA's non-custodial
flow does not by itself establish that IVANA is outside AML/KYB regulation.
Counsel must classify IVANA's actual activities and legal entities in each
market before the fields, provider, or enforcement deadline are finalized.

## Implementation snapshot

The product decisions for the first implementation are: use the 21 current
WRHSE-served country codes as the profile's selectable scope; defer a
verification-provider integration; and migrate existing merchants in stages
without an immediate legacy cutoff. These choices do not establish that IVANA
is legally permitted to onboard merchants in those countries.

The current code provides a provider-neutral business profile, manual review
states and audit events, a dashboard-first onboarding route, and initial
tenant payment-key issuance only after manual approval for new tenants.
Existing merchants are backfilled as legacy; KYB remains optional for them,
and they are not blocked from payment intents or initial API-key issuance,
regardless of the enforcement mode. IVANA returns only a minimal
verification status to WRHSE. No identity documents, beneficial-owner data,
automated verification, sanctions screening, or individual reviewer identity
system are implemented. The status `VERIFIED` is an operator-entered decision,
not evidence of an external verification result.

For the API contract, review procedure, enforcement configuration, and safe
migration/deployment steps, see
`C:\Projects\ivanaservertenant\MERCHANT-KYB.md`.

## What the repositories currently do

The repository map is in [LOCAL-REPOSITORIES.md](LOCAL-REPOSITORIES.md):

| Repository             | Location                                     | Role in this change                                                  |
| ---------------------- | -------------------------------------------- | -------------------------------------------------------------------- |
| WRHSE storefront       | `C:\merchantwrhse\wrhseclient`               | Merchant-facing payment setup and optional status/link display       |
| WRHSE API              | `C:\merchantwrhse\wrhseapi`                  | Stores the merchant's encrypted IVANA tenant key and calls IVANA     |
| IVANA payments server  | `C:\Projects\ivanaservertenant`              | Owns the IVANA tenant, payment authorization, and proposed KYB state |
| IVANA tenant dashboard | `C:\DASHBOARDIVANA\ivanaueyetenantdashboard` | Signup continuation, KYB wizard, case status, support actions        |

Before this implementation, IVANA signup collected a business name, email, and password. Email
confirmation provisions a tenant, dashboard credential, and tenant API key;
the dashboard then sends the user to `/apis` to reveal the key once. The
dashboard has no onboarding route guard. The tenant record has a display name,
slug, API-key hash, and account status, but no jurisdiction or KYB fields.
`TenantConfig` stores wallet and payout configuration, not business identity.

WRHSE has a useful UX precedent: its store setup first checks that the
merchant's IVANA key is saved, then asks for only store name, marketplace
areas, and delivery reach. Optional branding and other profile information
come later. See `src/pages/StoreSetup/StoreSetupLayout.tsx`,
`StoreSetupLayoutView.tsx`, and `WORK-SEPARATION.md`. KYB should follow the
same progressive pattern, but must not reuse the public store's shipping
country or city as the merchant's legal jurisdiction.

The IVANA service describes its Solana path as non-custodial: the buyer signs
and broadcasts the transaction and transfers settle directly to configured
recipients. The service also creates payment intents and directs payment
splits. Whether that activity is regulated is a legal classification question,
not something the UI or the word “non-custodial” can settle.

WRHSE's `lib/servedCountries.json` currently lists 21 countries. That is
marketplace buyer coverage, not proof that IVANA is licensed or may onboard
merchants in all those countries. Merchant eligibility must be decided
separately.

## Regulatory basis and scope

Kenya is especially relevant to validate, but the Kenya rules below are
conditional on counsel determining that the relevant IVANA entity or activity
falls within scope:

- The [Kenya Financial Reporting Centre (FRC) VASP guidance](https://www.frc.go.ke/compliance/sectors/virtual-asset-service-providers/)
  identifies VASPs as a reporting sector supervised by the Central Bank of
  Kenya and Capital Markets Authority, with FRC AML/CFT/CPF supervision. It
  lists FRC registration, risk assessment and ongoing monitoring, sanctions
  screening, and reporting responsibilities.
- FRC's [Customer Due Diligence guidance](https://www.frc.go.ke/compliance/obligations/customer-due-diligence/)
  says initial CDD is to be completed before providing a designated service;
  customer information and verification vary with customer type and risk.
  It calls for identifying people acting for another person, risk assessment,
  ongoing updates/monitoring, and enhanced due diligence in applicable
  high-risk cases.
- FRC's [Risk Assessment guidance](https://www.frc.go.ke/compliance/obligations/risk-assessment/)
  says the assessment should consider the business's services and technology,
  customer types, delivery channels, and countries/geographical locations.
- FRC's [Targeted Financial Sanctions guidance](https://www.frc.go.ke/compliance/obligations/targeted-financial-sanctions/)
  covers the customer, beneficial owners, persons represented, and persons
  acting for the customer, and requires ongoing screening where applicable.
- FRC's [AML/CTF Program guidance](https://www.frc.go.ke/compliance/obligations/aml-ctf-program/)
  requires a tailored, documented program, records, and periodic review for
  reporting institutions. Its [Reporting guidance](https://www.frc.go.ke/compliance/obligations/reporting/)
  describes suspicious-activity reporting timelines and annual compliance
  reporting for those institutions.

These sources do not decide whether IVANA is a VASP or reporting institution,
and they do not supply one universal field list for every merchant. Before
implementation, counsel should produce a market-by-market applicability
matrix for IVANA's legal entity, actual payment flow, supported merchant
countries, customer types, and any intermediary/provider roles. If Kenya is in
scope, confirm current POCAMLA/VASP legislation, supervisory/licensing
requirements, FRC registration, sanctions obligations, reporting, record
retention, and data-protection requirements with Kenyan counsel and the
relevant regulator. Repeat the analysis for every market in which merchants
will be accepted.

## Proposed information to collect

Use the table as a product-design baseline, not a statement that every field is
legally mandatory everywhere. Make the country-specific policy determine the
required fields and documents. Collect the minimum needed for the provider's
verification and IVANA's risk decision.

| Subject                   | Core onboarding data                                                                                                                                                                                                                         | Conditional / risk-based evidence                                                                                                                                                                                  |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Business                  | Customer type/legal form; legal name; trading name; country of registration; registration number and registry; date of formation; registered and operating address; website or online storefront; business activity/sector; countries served | Registry extract or certificate; proof of address where registry verification is insufficient; tax/VAT ID where relevant; ownership chart or constitutional documents where ownership cannot be reliably verified  |
| Authorized representative | Legal name; business role/authority; contact email; country of residence; the minimum identity attributes required by the applicable verification method                                                                                     | Date of birth, nationality, address evidence, government ID and liveness/selfie only when required by law, provider policy, or documented risk tier; authorization evidence if the person is not an owner/director |
| Owners and controllers    | Identify the natural-person beneficial owners and people exercising control using the applicable local definition; capture ownership/control basis and percentage where relevant; identify directors or equivalent managers as required      | Identity verification and proof of ownership/control for persons that the registry/provider cannot validate; source of wealth or funds only where required by applicable rules or elevated risk                    |
| Intended use              | Products/services sold; expected payment purpose, tokens/chains used, expected transaction count/value range, typical buyer locations, and anticipated settlement wallet(s)                                                                  | Supporting invoices/contracts, source-of-funds evidence, or enhanced review where the risk assessment calls for it                                                                                                 |
| Screening                 | Screen the business, authorized representative, applicable owners/controllers, and relevant related parties against sanctions; PEP screening and adverse media only as required by the approved policy/provider                              | Enhanced due diligence, senior approval, additional evidence, or exclusion when policy or law requires                                                                                                             |
| Settlement wallet         | IVANA already validates/screens configured wallets. Retain the wallet address and screening result/reference, not a private key or seed phrase                                                                                               | A signed wallet-control challenge may be considered if counsel and product need it; never ask for wallet secrets                                                                                                   |

Do not hard-code a “25% owner” threshold as a global rule. Thresholds,
fallback control-person rules, required directors, acceptable identity
documents, and whether PEP/adverse-media checks are required must come from the
jurisdiction policy and vendor configuration. For a sole proprietor, use the
individual's applicable business and identity flow rather than forcing a
company-registration step.

Prefer official registry checks and provider-hosted identity/document capture.
IVANA should store only the approved structured fields, provider case/person
references, decision/status, timestamps, policy version, and audit history
needed to operate and demonstrate the process. Do not store raw ID images in
the IVANA database or WRHSE Cloudinary bucket by default. If a legal or
provider requirement means IVANA must retain documents, treat that as a
separate privacy/security design with approved retention, deletion, access,
encryption, data-transfer, and incident-response controls.

## First-run merchant experience

1. **Confirm email and create the dashboard session.** Preserve the current
   email-confirmation and magic-link authentication. After confirmation,
   route to a new `/onboarding/business` wizard instead of `/apis`.
2. **Choose business type and jurisdiction.** Ask whether the merchant is an
   individual/sole proprietor or registered entity, and capture country of
   registration and principal operating country. Explain why the data is
   needed, who processes it, and provide the applicable privacy notice before
   submission.
3. **Collect the business profile.** Show only fields required by that
   business type and jurisdiction. Save a draft and support resume. Branch on
   local rules for registry, address, owner/control, and supporting-document
   checks.
4. **Verify the representative and ownership.** Launch the selected provider's
   hosted flow for identity documents/liveness where required. Capture
   beneficial-owner/control data and obtain the appropriate authorization for
   anyone acting for the business.
5. **Screen and submit.** Run configured sanctions/PEP checks and apply the
   documented risk policy. Clearly distinguish `needs information`,
   `under review`, `verified`, and `not approved`; never show a success state
   when provider verification is unavailable or incomplete.
6. **After submission.** Let the merchant see status, outstanding actions,
   support contact, and a reason/action summary safe to disclose. Provide
   access to non-payment dashboard pages as policy allows, but do not reveal or
   permit use of a payment API key until the tenant is eligible.
7. **After approval.** Let the merchant issue/reveal the tenant API key once,
   then configure wallets/mints and connect the key to WRHSE. This requires
   changing the current confirm-email contract, which issues the key before
   any KYB check. Keep an explicit password confirmation for any later key
   rotation as the existing dashboard does.

The wizard is the first required setup step, not a substitute for provider
review. If approval is asynchronous, users should land on a status page after
submission rather than repeatedly re-entering documents.

## IVANA-owned status, data flow, and enforcement

### Source of truth and persistence

- IVANA server owns the case and the final eligibility decision, keyed by
  `tenant.id`. Do not key authorization by submitted slug, email, WRHSE store
  country, or a browser-supplied tenant ID.
- Add an additive KYB case/subject model and explicit state history rather
  than putting PII in `TenantConfig`. Store provider IDs and verified field
  results only where needed. Keep provider webhook events idempotent and
  tenant-bound; verify signatures, timestamp/replay rules, and fetch final
  decisions server-to-server.
- Keep `Tenant.accountStatus` (active/suspended/closed) separate from
  compliance state. Suggested lifecycle: `NOT_STARTED`,
  `IN_PROGRESS`, `SUBMITTED`, `UNDER_REVIEW`, `NEEDS_INFORMATION`,
  `VERIFIED`, `REJECTED`, and `SUSPENDED`; represent legacy unverified
  accounts distinctly from approved ones.
- Record decision actor/source, reason category, provider/policy version,
  timestamps, recheck due date, and every status transition. Do not put
  document numbers, IDs, full provider payloads, or sensitive review notes in
  ordinary request logs.
- IVANA schema changes must use the repository's additive Prisma migration
  workflow. Do not use `prisma db push`: the server README explains that it
  can drop legacy tables that are not mapped by Prisma.

### API and payment gating

- Add dashboard-authenticated endpoints for starting/updating the case,
  obtaining a provider-hosted session, reading status, and completing
  follow-up requests. Add a server-to-server signed webhook endpoint for
  provider results. Scope every operation to `req.dashboardTenant.id`.
- Add a shared server-side eligibility check at the payment-intent creation
  boundary. A frontend route guard alone is not enforcement. Return a stable,
  documented `MERCHANT_VERIFICATION_REQUIRED` response for non-eligible
  tenants.
- Do not apply a blanket block in `tenantResolver`: IVANA must still support
  login, KYB submission/status, support, and permitted read-only access. Define
  explicitly which payment and money-moving actions require `VERIFIED`.
- Do not strand buyers whose payment has already started. Preserve retrieval,
  verification, finalization, settlement, and reconciliation of in-flight
  intents unless counsel-approved sanctions or legal policy requires a
  specific hold. Do not retroactively invalidate completed transactions.
- Do not confuse provider outage with approval. Pending/unknown cases cannot
  create new payment intents for enforced tenants; already verified cases keep
  their stored decision while provider availability recovers. Escalations and
  manual overrides need reason, operator identity, expiry/review, and audit.
- New signup should receive a dashboard credential for completing KYB, but
  should not receive a usable tenant API key before approval. After approval,
  issue one through a password-confirmed, one-time endpoint or a safely
  adapted existing key-rotation flow. Existing API keys are not recoverable
  from IVANA's one-way hash; do not attempt to retrieve or re-show them.

### WRHSE boundary

WRHSE's API currently stores the tenant API key encrypted and calls IVANA's
`/tenants/me?include=paymentSetup` to check wallet readiness. Keep all KYB PII
and documents in IVANA/provider systems. If WRHSE needs to guide merchants,
add only a minimal status/readiness value and IVANA dashboard URL to that
existing server-to-server response, then display it in
`src/pages/AccountPayments/`. Do not use the WRHSE key-binding endpoint as a
KYB decision point: IVANA must enforce payment eligibility directly.

Any optional response field must stay backward-compatible and be reflected in
`wrhseapi/docs/openapi.json`, generated types, and the storefront's API tests.
Follow the cross-repository sequencing in
[`WORK-SEPARATION.md`](WORK-SEPARATION.md). Store profile approval and IVANA
KYB are different decisions; do not make a WRHSE store public merely because
its IVANA tenant is verified.

## Backfill existing accounts

1. **Decide the policy first.** Counsel and the compliance owner approve which
   legal entities, countries, activities, and merchant cohorts are in scope;
   required checks; deadlines; and what must stop immediately. Do not infer a
   legal exemption from legacy status or non-custodial design. The current
   product decision is that existing accounts' KYB is optional and does not
   block their payments.
2. **Inventory safely.** Produce a tenant-level count and cohort report from
   IVANA's tenant/account links, configured country/business information where
   available, wallet/payment activity, and existing AML flags. Do not export
   API keys, passwords, wallet secrets, buyer PII, or document data for this
   report. Existing business names are not verified legal names.
3. **Add a non-destructive legacy state.** Mark existing tenants as
   `LEGACY_UNVERIFIED`/`NOT_STARTED`, never `VERIFIED`. Keep this separate
   from `accountStatus` and preserve all current tenant IDs, API-key hashes,
   dashboard credentials, configuration, orders, and settlement history.
4. **Notify and collect.** Invite existing merchants to submit the profile
   voluntarily; do not impose a deadline or imply that payment access depends
   on it. Provide a privacy notice and support route. Allow draft save/resume
   and manual support review.
5. **Observe before enforcement.** Reconcile tenant/case mappings and test the
   payment guard in staging. Legacy existing accounts remain exempt from
   payment and initial-key gates; any policy change requires a separate
   explicit decision and merchant communication.
6. **Enforce only for non-legacy tenants.** For new tenants subject to the
   approved policy, block new payment intents until verification is approved
   and show the reason/action. Preserve dashboard access and remediation
   flows. Apply any legally required hold separately with an audited
   decision. Keep monitoring and a rollback switch for the rollout gate.
7. **Operate ongoing reviews.** Re-screen as required, prompt for changes to
   ownership/directors/address, re-verify expired evidence, close stale cases
   under retention policy, and review provider/webhook failures and manual
   decisions.

Never infer approval from a previously configured wallet, past successful
payments, a WRHSE store approval, an existing API key, or an account display
name.

## Delivery sequence and acceptance checks

1. **Compliance decisions:** counsel maps services/jurisdictions, legal basis,
   required evidence, approval standards, reporting obligations, retention,
   and merchant/payment restrictions. Compliance owner signs the policy and
   provider requirements.
2. **Provider and privacy design:** compare vendors for business/UBO coverage
   in approved markets, hosted capture, screening, decision webhooks,
   auditability, data location/transfers, deletion/retention, security,
   support, and cost. Complete security, privacy, and vendor review before
   sending real merchant data.
3. **IVANA server:** additive schema/migrations; case APIs and provider
   integration; audited state machine; eligibility service; status/readiness
   response; exact enforcement and in-flight exceptions. Add migration,
   state-transition, webhook replay/tenant-isolation, unauthorized-access,
   no-PII-log, and payment-gating tests.
4. **IVANA dashboard:** onboarding route after email confirmation; localized,
   accessible draft/resume wizard; conditional fields; hosted verification;
   status/action page; support path; issuance of API key only after
   eligibility. Test new signup, reload/resume, declined/needs-info/pending,
   provider outage, and existing login routes.
5. **WRHSE integration (minimal):** optionally show IVANA verification status
   and link on `AccountPayments`; keep documents and decisioning out of
   WRHSE. Test old IVANA responses, missing key, invalid key, provider
   unavailable, and each status without exposing secrets.
6. **Rollout:** new signups first; existing accounts in observed and staged
   cohorts; publish merchant support material; monitor conversion, review
   time, false positives, webhook lag, denied-intent rates, and settlement
   continuity. Enable enforcement only after sign-off and tested recovery.

Release order and cross-repo contracts must follow
[`WORK-SEPARATION.md`](WORK-SEPARATION.md): IVANA database/API first, then
dependent dashboard and WRHSE UI/API changes. Keep each API response additive
until all deployed callers are compatible. The implementation snapshot above
describes the provider-neutral foundation; provider selection, country/legal
approval, and deployment remain outstanding. Existing-account KYB is optional
and does not block payment access; changing that policy requires a new
decision.

## Decisions required before production enforcement

- Which IVANA legal entity contracts with merchants, and in which jurisdictions
  will it onboard merchants and provide payment services?
- Does counsel classify the current IVANA flow as a VASP or another regulated
  reporting/payment activity in Kenya or any other supported country?
- Which legal entity owns AML/KYB operations, screening decisions, reporting,
  manual review, and escalation coverage?
- The first profile currently offers the 21 WRHSE country codes and the
  business types individual, sole proprietor, registered entity, nonprofit,
  and other. Which of these merchant types and jurisdictions are legally
  approved for onboarding?
- Which verification provider meets the approved country scope and
  privacy/security requirements? Which records may the provider retain, and
  what must IVANA retain? Provider integration remains deferred.
- What is the legal beneficial-owner/control threshold and fallback rule in
  each country? Which risk tiers require source-of-funds/wealth, liveness, or
  enhanced review?
- Existing-account KYB is optional and does not block payments or initial
  key issuance. Confirm with counsel whether any jurisdiction-specific legal
  requirement requires a separately approved exception.
- What are the applicable record-retention, deletion, data-transfer, privacy
  notice, and data-subject-rights requirements?

## Related codebase documents

- [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`CODE-SPEC.md`](CODE-SPEC.md):
  storefront structure and merchant workspace.
- [`WORK-SEPARATION.md`](WORK-SEPARATION.md): API ownership and coordinated
  cross-repository release order.
- [`WRHSE-WORKFLOWS.md`](WRHSE-WORKFLOWS.md): operational workflows.
- `C:\Projects\ivanaservertenant\README.md`: IVANA payment and authentication
  contracts, non-custodial flow, and migration constraints.
- `C:\DASHBOARDIVANA\ivanaueyetenantdashboard\README.md`: dashboard structure
  and tenant isolation.
