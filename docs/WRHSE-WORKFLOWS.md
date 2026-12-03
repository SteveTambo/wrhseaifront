# WRHSE workflows

This document gathers the saved WRHSE engineering, release, operations, and
buyer workflows. Follow repository-specific instructions and preserve
pre-existing changes in every workflow.

## 1. Refreshing WRHSE codebase documentation

Use the detailed [codebase documentation workflow](./UPDATE-CODEBASE-WORKFLOW.md)
when refreshing `CODEDOCS.md` or stack documentation.

1. Define the repositories in scope and inspect their instructions and
   `git status --short`. Do not overwrite, stage, or commit unrelated changes.
2. Never read or print `.env` secrets. Treat example configuration as examples,
   not proof of deployed settings.
3. Verify material documentation claims against current code and tests. For
   payment setup, wallet readiness, checkout, rewards, or settlement, inspect
   the client, API, and IVANA implementation together.
4. Edit authoritative source documents, not generated `CODEDOCS.md`. Preserve
   dated history and distinguish buyer-facing behavior from compatibility
   paths.
5. Run `npm run codedocs` from `wrhseclient` and inspect the generated diff.
   Run `git diff --check` in each changed repository. Run focused code
   validation when implementation code also changed.
6. Report verified gaps and validation. Commit, push, deploy, or publish only
   when separately requested.

## 2. Releasing Buyer MCP package versions

Apply this workflow to both `wrhse-buyer-mcp` and `wrhse-arc-buyer-mcp`.

1. Review the current published packages before selecting a release version.
   Query npm for each package's current `dist-tags` and complete published
   `versions` list. Inspect the latest published package metadata and release
   history to establish which updates users can currently install. Do not
   infer publication from local manifests, a successful pack, or a previous
   release note.
2. Compare each package's `package.json` and `package-lock.json` with the
   verified published state and release history. Use a patch bump for fixes
   and a minor bump for additive features. Confirm the selected version is
   not already published.
3. Update package metadata and lockfiles with `npm version` without creating
   an unintended Git tag.
4. Update all pinned install commands and version copy in the package
   READMEs, frontend instructions, localized messages, tests, and maintained
   current-version documentation. Search all three repositories for stale
   package-version references.
5. Run both MCP test/build suites, frontend instruction tests, frontend
   typecheck and translation validation. Run `npm pack --dry-run` for each
   package; this verifies packaging without publishing.
6. Publish only when explicitly requested. When commit/push is requested,
   commit the two MCP releases and storefront instructions separately; stage
   only task-related changes and preserve existing dirty work.

## 3. Building and releasing the WRHSE Android APK

Follow the detailed [Android release guide](../android/RELEASE.md) for signing,
Digital Asset Links, config checks, and device verification.

1. Inspect the worktree and confirm the intended storefront changes are
   complete. Keep `android/keystore/wrhse-release.jks` and
   `android/keystore.properties` private, gitignored, and backed up securely.
   Never display or commit signing passwords. Reuse the existing signing key;
   generating a new key breaks upgrades for existing installs.
2. If this release is meant to upgrade installed apps, increment
   `versionCode` and update `versionName` in `android/app/build.gradle`.
   Keep non-upgrade test builds at the current app-store version.
3. Confirm `.env.production` is present without printing its values. Build and
   sync the production web assets, then make the signed release APK:

   ```powershell
   npm run cap:sync
   Push-Location android
   .\gradlew.bat assembleRelease
   Pop-Location
   ```

   The APK is
   `android/app/build/outputs/apk/release/app-release.apk`. For Google Play,
   build an `.aab` with `.\gradlew.bat bundleRelease` instead.

4. Before distribution, verify the bundled assets contain no local API URL and
   use the expected configured Solana devnet USDC mint. Confirm the
   `assetlinks.json` served from the live site still matches the APK signing
   certificate, and that its origin matches the Android MWA identity URI.
5. Install and test on a device with
   `.\gradlew.bat installDebug` from `android/`; follow the detailed guide's
   edge-to-edge, keyboard, back-navigation, and Mobile Wallet Adapter checks.
6. When the APK passes, copy it to `public/downloads/wrhse.apk` and deploy the
   storefront. Verify the live download serves the intended build. Do not
   deploy or publish unless requested.

## 4. Production deployment, migrations, and rollback

Follow the [WRHSE operations runbook](https://github.com/SteveTambo/wrhseaiback/blob/main/docs/OPERATIONS.md)
for service-specific deploy triggers and gates, migration ordering, live
deploy verification, rollback, and database recovery. In particular, a push
to the storefront does not itself deploy it; the current manual deploy path
is described in the runbook. Apply API migrations before deploying code that
requires them, and do not roll back across schema or encryption changes
without checking compatibility.

## 5. Staging smoke and CI

The [staging smoke guide](./STAGING-SMOKE.md) and its
[manually dispatched GitHub Action](../.github/workflows/staging-smoke.yml)
check the deployed storefront and API with read-only requests. Configure the
two staging repository variables described in the guide, then dispatch after
a staging deploy. CI checks are not a production-deploy confirmation.

The other automated checks are maintained by their owning repositories:

- [Storefront CI](../.github/workflows/ci.yml) and [API CI](https://github.com/SteveTambo/wrhseaiback/blob/main/.github/workflows/ci.yml)
  run code, test, and build gates.
- [Admin CI](https://github.com/SteveTambo/bigbwrhse/blob/main/.github/workflows/ci.yml)
  runs the merchant admin typecheck, tests, and build.
- Payment-stack changes may also require [IVANA server CI](https://github.com/SteveTambo/ivanaservertenant/blob/main/.github/workflows/ci.yml),
  its [scheduled dependency audit](https://github.com/SteveTambo/ivanaservertenant/blob/main/.github/workflows/dependency-audit.yml),
  and [checkout SDK tests/package checks](https://github.com/SteveTambo/ivana-checkout-sdk/blob/main/.github/workflows/test.yml).
  These are IVANA-owned workflows, not WRHSE deployments.

The IVANA dependency-audit workflow's `REVIEW_BY` date is
`2026-11-02`; review its accepted advisories and update that date only after
the audit is actually reassessed.

## 6. Multichain rollout reference

The [multichain rollout and database-safety document](./MULTICHAIN-ROLLOUT.md)
records migration rehearsal, safe deploy order, feature gates, and rollback
considerations for its Arc checkout work. It contains release-specific
assumptions; verify them against current code and the operations runbook before
using it for a new rollout.

## 7. Buyer checkout workflow

The package guides contain the detailed user workflow:
[Solana Buyer MCP](https://github.com/SteveTambo/wrhsebuyermcp#readme) and
[Arc Buyer MCP](https://github.com/SteveTambo/wrhsearcbuyermcp#readme). In brief: inspect public
products and analytics, manage alerts while the local MCP is running, group
wishlist products by canonical store, prepare separate quotes, collect any
required size or seat choices, and require explicit buyer approval before
payment. Never pay again when a result is pending; recover the same intent.

## 8. Low-complexity post-quantum hardening

The detailed plan is in
[POST-QUANTUM-HARDENING-PLAN.md](./POST-QUANTUM-HARDENING-PLAN.md). Keep this
work on WRHSE-controlled transport and key management; do not alter payment
contracts or external-chain signing.

1. Inventory TLS termination points and key-exchange/certificate algorithms,
   stored payment-key custody, backup encryption, access controls, rotation,
   and recovery. Do not expose secret values. Make no runtime changes during
   inventory.
2. Verify the existing AES-256-GCM protection, key separation, nonce handling,
   access policies, and encrypted backups. Retain the current data format if it
   meets requirements; use existing key-management controls for any confirmed
   gap rather than adding custom cryptography or a second encryption layer.
3. If the hosting provider supports managed TLS 1.3 hybrid key exchange,
   pilot it alongside compatible existing groups. Avoid application variables
   and custom TLS code. Test browser, API, Buyer MCP, and testnet checkout
   compatibility; retain fallback and a rollback path.
4. Confirm payment requests, database formats, and transaction signing are
   unchanged. Record that classical certificate signatures may remain even
   when hybrid key exchange is negotiated.

Defer application-level post-quantum key wrapping and ML-DSA verification
paths. Arc and Solana determine which transaction signatures they accept;
WRHSE cannot independently make their on-chain signatures post-quantum.
