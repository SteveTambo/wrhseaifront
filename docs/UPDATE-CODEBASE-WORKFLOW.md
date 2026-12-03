# Update codebase documentation workflow

Use this workflow when refreshing WRHSE's codebase description or
`CODEDOCS.md`. It covers the storefront, API, admin panel, IVANA payments
server, and both public checkout SDKs.

## 1. Establish scope and preserve work

Check repository instructions and `git status --short` in every repository
that may be inspected or edited:

- `C:\merchantwrhse\wrhseclient`
- `C:\merchantwrhse\wrhseapi`
- `C:\merchantwrhse\wrhseadmin`
- `C:\Projects\ivanaservertenant`
- `C:\Projects\ivana-checkout-sdk`
- `C:\Projects\ivana-evm-checkout-sdk`
- The IVANA tenant dashboard when its current configuration UI is relevant.

Do not revert, stage, commit, or overwrite pre-existing changes. Do not read
`.env` files or print secret values. Use source, tests, checked-in example
configuration, and documentation as evidence; label example settings as
examples rather than deployed runtime values.

## 2. Compare docs with implementation

Read `wrhseclient/docs/` first, then the current API, IVANA, admin and SDK
documentation. Inspect recent commits for context, but verify each proposed
claim against current implementation and tests. For payment setup, wallet
readiness, checkout, rewards, or settlement, inspect the relevant code across
the client, API and IVANA repositories.

Record only material gaps:

- Distinguish current buyer-facing paths from compatibility or recovery code.
- Separate checkout spending, reward claims, tenant loyalty accruals and
  configured example values.
- Describe what user interfaces actually expose, not only what an API or
  agent tool can do.
- Preserve dated historical claims and mark them as historical when updating
  the current-state timeline.
- State deployment, runtime, legal or production limits only when supported
  by evidence; do not infer them from a successful build or test.

## 3. Edit source documents

Update the authoritative repository documents, not `CODEDOCS.md` directly.
Keep changes focused and preserve existing user edits. Update the relevant
architecture/specification, operations, repository guide, or hackathon
disclosure where a verified gap exists. Avoid adding secrets or claiming
example configuration is active in production.

The generator is
`wrhseclient/scripts/build-codedocs.mjs`. Add a source document there only when
the stack reference should include it, and support a repository-specific
environment-variable override for nonstandard checkout locations.

## 4. Generate and validate

From `C:\merchantwrhse\wrhseclient`, run:

```powershell
npm run codedocs
```

Inspect the generated `CODEDOCS.md` diff to ensure it includes the intended
source changes and no unrelated content. Run `git diff --check` in each
changed repository. Documentation-only changes do not require application
tests; when implementation changes are included, run the smallest relevant
test, typecheck, lint, or build command for those changes.

## 5. Report without publishing

Summarize which source documents and generated references changed, what
validation ran, and any verified product or deployment gaps. Do not commit,
push, deploy, publish an APK, or alter runtime configuration unless separately
requested.
