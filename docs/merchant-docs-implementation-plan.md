# Merchant workspace Documents implementation plan

## Goal

Add a merchant-facing **Docs** destination below **Messages** in the workspace sidebar. It opens a **Documents** page in the existing workspace content panel and explains the merchant workflows using the illustrated, step-by-step presentation established by the What is WRHSE and What is IVANA pages.

## Information architecture

Use two URL-backed levels of navigation so the guides follow the real workspace UI:

1. **Area tabs:** Products, Orders, Tickets, Categories, Store Profile, My Team, Analytics, Messages, Account, Wallet, and Advertising.
2. **Topic tabs:** mirror actual subtabs where they exist. Products has Products, Shared with me, Products I shared, and Archived. Orders has Active and Archived, with All, Placed, Delivered, and Oversold covered as filters within the appropriate guide. Tickets has Active and Archived, with All, Unused, and Used explained. Store Profile has Store details and Areas. Advertising has Add submission, Submitted, Accepted, and Rejected. Account/Profile has Account, My Team, Wallet, and Advertising. Areas without page subtabs get a single Overview guide.

Keep the selected area and topic in the URL so guides can be linked directly and browser back/forward restores the selection. On narrow screens, tabs scroll horizontally without obscuring the guide title.

## Page and navigation work

- Add Docs directly after Messages in `MerchantSidebar`, with a matching icon, active state, and route prefetch behavior.
- Add a protected `/account/store/docs` route and a Documents page styled consistently with the Products panel.
- Make static Docs available to authenticated merchants before store onboarding is complete. `StoreSetupLayout` currently gates its child routes; bypass the catalog-setup gate for Docs while preserving authentication and all current gates on operational store routes.
- Keep documentation content local and static; no API or database changes are needed.

## Guide content and visuals

Each guide should cover purpose, prerequisites, the workflow in order, what happens after each action, permissions or irreversible actions, and common recovery steps. Include a direct link to the relevant workspace action when useful.

Create reusable Documents components for the page shell, area/topic tabs, workflow steps, callouts, and illustrated sequences. Reuse the visual grammar and suitable artwork from What is WRHSE and What is IVANA without coupling the workspace page to those large marketing-page components. Add merchant-specific illustrations for workflows that lack relevant existing art. Every workflow must remain understandable from its text alone, include meaningful alternative text, and respect reduced-motion preferences.

Validate workflow copy against current screens, route behavior, CODEDOCS, and the relevant API behavior before publishing it. Keep volatile values such as fees or limits sourced from current configuration or clearly identify them as changeable.

## Delivery sequence

1. **Navigation and shell:** sidebar entry, protected route, onboarding-gate exception for Docs, responsive Documents panel, and URL-backed area/topic selection.
2. **Core operations guides:** Products, Orders, Tickets, Categories, Store Profile, and Messages.
3. **Merchant account guides:** My Team, Analytics, Account, Wallet, and Advertising, with workflow illustrations and links into the relevant screens.
4. **Polish and verification:** content audit, keyboard and screen-reader behavior, responsive and reduced-motion review, tests, and final visual check.

## Acceptance and checks

- Docs is directly below Messages and highlights correctly in expanded, collapsed, desktop, and mobile navigation.
- Signed-in merchants can open Docs with incomplete store setup; operational store routes remain subject to existing setup requirements.
- Area/topic selection works by direct URL, updates browser history, and falls back safely for unknown values.
- Tabs follow accessible tab semantics and keyboard interaction; illustrations have text equivalents and reduced-motion support.
- Tests cover routing/access, selected tabs and browser history, content IDs and links, and sidebar navigation. Run the relevant unit, lint, typecheck, and build checks, then review the page at desktop and mobile sizes.
