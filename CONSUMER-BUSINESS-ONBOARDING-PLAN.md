# Consumer and Business Onboarding Implementation Plan

## Goal

After signup and email confirmation, ask each new account whether it is being
set up primarily to **shop as a consumer** or **sell as a business**. Send
consumers directly to My Profile without showing the merchant setup wizard,
merchant navigation, or analytics dashboards. Keep the existing merchant
setup path for business accounts.

Consumers retain access to the account settings and account tools, except for
Advertising settings. The existing profile has Account, Team, Wallet,
Advertising, and Subscriptions tabs; only Advertising is excluded by this
request. Confirm the precise intended scope of “account settings” during
design, while preserving this default.

## Current flow and ownership

- Signup registration and email verification live in `src/pages/Signup/`.
- Authenticated routes are defined in `src/routesConfig.tsx`.
- `/account/store` uses `StoreSetupLayout` and `StoreSetupGates`; a new merchant
  without a store is shown the existing first-store profile wizard in
  `StoreSetupLayoutView`.
- `/account/profile` currently exposes Account, Team, Wallet, Advertising, and
  Subscriptions tabs through `Profile.tsx` and `ProfilePageContent.tsx`.
- The API `User` model currently has admin/staff flags but no consumer/business
  onboarding choice. Durable classification therefore needs a coordinated
  API change, rather than client-only storage.

## Product and data decisions

1. Treat consumer/business as an onboarding persona or account mode, not as a
   replacement for admin/staff permissions or existing team membership.
2. Persist the choice server-side and return it in the authenticated user
   payload, so it survives devices, cookies, and profile restoration.
3. Allow a consumer to start selling later through an explicit “Start selling”
   entry point. Do not require a second account or erase their consumer data.
4. Preserve existing merchants: accounts with an existing store must continue
   to enter the merchant workspace. Define and review a safe migration default
   for existing accounts without a store before rollout.
5. A consumer choice hides business UI and blocks inappropriate UI routes; it
   is not a substitute for API authorization. The API remains authoritative for
   store creation, team assignments, advertising, analytics, and other writes.

## Milestones

### 1. Define the account mode contract

- Choose persisted field name and values, for example `accountMode` with
  `CONSUMER` and `BUSINESS`.
- Define whether selection is saved at signup, after email confirmation, or
  through an authenticated onboarding endpoint. Prefer an authenticated,
  idempotent choice step after email confirmation and login, before the
  first-store wizard.
- Specify behavior for existing merchants, team members, admins/staff, and a
  consumer who later chooses “Start selling.”
- Add the field to API validation, auth/session response types, API docs and
  generated client types as needed. Make the database migration backward
  compatible.

**Exit:** client and API agree on the value, persistence point, migration
default, and later consumer-to-business transition.

### 2. Add the persona choice before merchant setup

- Add an accessible, localized choice screen with “I’m here to shop” and “I’m
  here to sell” choices and short explanations of what each unlocks.
- Place it after successful email verification/authentication and before
  redirecting a new account to `/account/store`.
- Save the selection with the API and handle loading, retry, expired session,
  and duplicate submission states.
- Route consumers to `/account/profile`; route businesses to the existing
  `/account/store` first-store wizard.
- Restore the pending choice after refresh so the user does not lose progress.

**Exit:** a new consumer lands on My Profile; a new business lands on existing
store setup; neither path is misrouted after refresh or login.

### 3. Apply account-mode navigation and route behavior

- Hide merchant-facing navigation, workspace dashboards, analytics, and
  merchant setup prompts for consumer accounts.
- Keep consumer access to the profile tabs and account routes, except hide the
  Advertising tab and reject `?tab=advertising` by returning to a permitted
  profile tab.
- Keep Team, Wallet, and Subscriptions available as requested, subject to
  existing API permissions and data eligibility.
- Guard direct entry to `/account/store/*`, `/account/store/docs`, and any
  business-only workspace route. Show a clear consumer-friendly “Start
  selling” action where appropriate.
- Preserve existing business, staff, admin, and team-member flows; do not infer
  the persona from whether the sidebar happens to be visible.

**Exit:** consumer routes and navigation never render merchant dashboards,
while permitted account settings remain directly reachable.

### 4. Coordinate API persistence and authorization

- Add the account-mode field and migration in `wrhseapi`; include it in signup
  completion or the authenticated onboarding-choice operation and in current
  user/session responses.
- Decide whether business-only API routes need an explicit account-mode check.
  Keep role checks and ownership checks intact; never rely on hidden client
  links as authorization.
- Verify consumers cannot create or mutate merchant resources through direct
  API requests unless they intentionally transition to Business.
- Ensure admins/staff and existing store/team accounts retain their established
  access.

**Exit:** API tests prove the stored mode and route policy; the client consumes
the authenticated API value and does not use local storage as authority.

### 5. Localization, accessibility, and migration rollout

- Add translations for English, Swahili, French, German, and Brazilian
  Portuguese.
- Test keyboard use, screen-reader labels, small-screen layout, loading/error
  states, and translated choice copy.
- Roll out additively: deploy API support and backward-compatible responses
  first, then client routing and choice UI. Monitor unset-mode legacy accounts
  and preserve their current merchant behavior until their state is resolved.

**Exit:** no supported account is stranded by a missing mode or older client;
the new choice and routes work across supported locales and viewports.

## Verification plan

- Signup → email verification → login → Consumer → My Profile.
- Signup → email verification → login → Business → existing store setup wizard.
- Refresh, logout/login, and cross-device session restore preserve the choice.
- Existing merchant, team member, admin, and staff account navigation remains
  correct.
- Consumer profile exposes Account, Team, Wallet, and Subscriptions; it hides
  Advertising and rejects direct Advertising-tab query access.
- Consumer cannot access merchant setup, analytics, merchant docs, or
  business-only writes through a direct URL or API call.
- Consumer can explicitly transition to Business later without losing
  wishlist, wallet, orders, or profile data.
- API migration, auth response, route authorization, client unit/component
  tests, typecheck, lint, and production build pass.

## Out of scope

- Replacing the existing store setup wizard or changing merchant capabilities.
- Treating Consumer/Business choice as admin, staff, or team-member permission.
- Removing account settings other than Advertising for consumers.
- Changing checkout, payment assets, or store eligibility rules.
