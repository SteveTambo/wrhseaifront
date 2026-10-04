# My Teams fixes — 2026-10-04

Implemented the nine findings in [the journey review](./MY_TEAMS_JOURNEY_REVIEW.md) across the client and `C:/merchantwrhse/wrhseapi`.

| Finding | Implemented behavior                                                                                                                                                                                                                                                                                                                                   |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T1      | Removing a member deletes their assignments atomically. A composite database foreign key cascades assignment removal and prevents orphan assignments. Reads, scans and order collection require active membership.                                                                                                                                     |
| T2      | `/account/team` provides assigned products, tickets and order collection without requiring staff to configure their own merchant payments. An explicit, authorized store context scopes lists; physical orders require assignments for every physical sale line. Owner catalog, payment, archive and resolution operations retain owner authorization. |
| T3      | Verification challenges bind the immutable target account ID. Renaming or reusing a username cannot redirect membership. Ambiguous case-insensitive names return a conflict instead of selecting an arbitrary account.                                                                                                                                 |
| T4      | Undo resolves the ticket's store and checks current owner or assigned-member authorization. Audit events remain intact.                                                                                                                                                                                                                                |
| T5      | Code consumption and membership creation share a serializable transaction, with bounded retries for serialization conflicts. Failed email cleanup matches the exact challenge; insertion failures roll back code consumption. Successful membership submissions support safe retries.                                                                  |
| T6      | Only the current page/filter request can update team rows, counts, errors and loading state.                                                                                                                                                                                                                                                           |
| T7      | Removal updates the count, clamps the page and refreshes authoritative data. Conflicting controls are disabled while removal runs.                                                                                                                                                                                                                     |
| T8      | Admitter filters derive from authorized historical admissions, including former members and a safe label for deleted accounts.                                                                                                                                                                                                                         |
| T9      | Repeating a successful product share returns HTTP 200 with its existing assignment. Concurrent sharing cannot restore a removed member's access.                                                                                                                                                                                                       |

## Migration

`20261004100000_team_access_lifecycle` was applied to the configured WRHSE PostgreSQL database; Prisma reports all 61 migrations applied. It adds the immutable challenge target, invalidates old pending team codes, removes legacy orphan assignments and adds the membership foreign key. Owners with a pending old code must request a fresh code.

## Validation

- API suite: 472 tests passed; standard and checkout type checks passed.
- Disposable PostgreSQL database: all migrations replayed. Team lifecycle checks passed for immutable identity, transaction retry behavior, assignment constraints, historical access, shared scan undo, mixed-order authorization and five concurrent share/removal races.
- Existing PostgreSQL checks: order collection (13), ticket lifecycle (10), and checkout security passed.
- Client regression coverage covers delayed requests, page clamping, merchant onboarding boundaries, staff without a payment key, QR ticket context, revoked assignments and owner-only controls.
- Full client coverage suite: 753 tests across 114 files passed. Client type checking, ESLint, style checks, type-suppression checks, bundle budget and security-header checks passed.
- Chromium browser checks: both assigned-workspace journeys passed, covering staff without payment setup and recovery from a revoked store selection. Read-only archived filters remain available; owner archive mutations are hidden.
- Production client/SSR build passed. API requests during sitemap generation and prerendering timed out, so the build generated the static sitemap and 13 static HTML routes.

Docker Desktop and the disposable PostgreSQL container were stopped after database validation at the user's request.

The payment server at `C:/Projects/ivanaservertenant` does not require changes for these fixes. Deployment is separate from this implementation.
