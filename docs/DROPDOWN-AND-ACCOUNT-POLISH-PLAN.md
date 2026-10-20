# Dropdown and account settings polish: implementation plan

Date: 2026-10-20. Scope: `wrhseclient` only, visual fixes. No API, route or data-contract changes
(hackathon freeze: bug fixes and polish that improve, nothing that breaks).

## Goals

1. Every dropdown in the client is laid out cleanly at mobile (375x812) and desktop widths,
   in light and dark: aligned text, no clipping, no overflow past the viewport, tap targets
   at least 40px on mobile.
2. The mobile language selector list has its text centred (it currently sits top left).
3. The account settings page (`/account/profile`, all tabs) has a refined layout on mobile
   and desktop.

## Work split (follows `docs/WORK-SEPARATION.md` module ownership)

| Stream                | Team module                                   | Owns                                                                                                                                                                       | Output                                                                                                                                  |
| --------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| A. Shell dropdowns    | Shell, theme and performance                  | `components/Navbar/*` (LanguageSelector, MobileMenuLanguage, MobileMenu, NavbarActionControls, Navbar.scss), `lib/muiTheme.js`, shared dropdown rules in `app.scss`        | Language selector centred on mobile; shared MUI Menu/Select/Popover look consistent; the only stream that edits shared dropdown styling |
| B. Merchant dropdowns | Merchant workspace                            | `pages/StoreSetup/*` selects and filters, `Profile/TeamWorkspaceLayout.tsx`, `Profile/TeamManagementTab.jsx` selects                                                       | All merchant-console dropdowns audited and fixed                                                                                        |
| C. Buyer dropdowns    | Discovery and catalog, Checkout (visual only) | `pages/Product/ProductSizeSelect.tsx`, `components/Cart/*` selects, `Donate/DonationLocationFields.jsx`, `StoreMap`, catalog filters, `StorePublicationPaymentContent.tsx` | All buyer-side dropdowns audited and fixed; no logic or payment-flow edits                                                              |
| D. Account settings   | Account, auth and profile                     | `pages/Profile/Profile.scss`, `ProfilePageContent.jsx`, `ProfilePanelsAccount.jsx`, `ProfileSkeleton.jsx`, `DeleteAccountDialog.tsx`, `WalletPanel.tsx` layout             | Refined layout for every profile tab at both widths                                                                                     |

Streams touch disjoint files. If B, C or D needs a change in a file owned by A (shared theme,
`app.scss`), they report it back instead of editing it.

## Method for every stream

1. Run the client dev server (`wrhseclient` preview config), open the page in the built-in browser
   in its own tab, and exercise each dropdown or tab at mobile (375x812) and desktop (1440x900),
   light and dark. Use a mock API where login is needed.
2. Record each defect (what, where, viewport) before fixing.
3. Fix with the smallest style change that follows existing tokens; use `var(--sat)` style
   safe-area variables, never `env(safe-area-inset-*)`.
4. Re-check after fixing and reset the viewport emulation to desktop at the end.
5. Run the affected vitest files, `npm run lint:styles` on touched SCSS, and `npm run check:i18n`
   if any copy changed. Do not commit; the coordinator runs the full suite and commits.

## Coordinator steps

1. Run full `npm run lint`, `typecheck`, `lint:styles`, `test`.
2. Commit only this work's hunks, push to main (no co-author trailer).
3. Update the stack docs and regenerate `CODEDOCS.md`; add a dated row to the hackathon record.
