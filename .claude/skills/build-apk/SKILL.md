---
name: build-apk
description: Sync the WRHSE Capacitor web app, build and verify its signed Android release APK, and update the downloadable APK when requested.
---

# Build the WRHSE Android APK

Use this skill for release APK builds of this repository's Capacitor Android
app. Read `android/RELEASE.md` before changing release configuration; it records
the app identity, signing certificate, production environment requirements and
device verification notes.

## Release workflow

1. Check the current `versionCode` and `versionName` in
   `android/app/build.gradle`. For a new distributed APK, increment the code
   and update the version name before building so Android accepts it as an
   upgrade.
2. Confirm `.env.production`, `android/keystore.properties`, and the configured
   release keystore exist. Never print or commit keystore passwords or the
   keystore file.
3. Run `npm run cap:sync` from the repository root. This builds the production
   web assets and syncs them into Android. Do not run Gradle against stale
   Capacitor assets.
4. Check the generated `dist/assets` for accidental local API configuration;
   `localhost:1337` should not appear. Confirm the expected Solana mainnet USDC
   mint is present, as described in `android/RELEASE.md`.
5. Build the signed release APK from PowerShell:

   ```powershell
   Push-Location android
   try { .\gradlew.bat clean assembleRelease }
   finally { Pop-Location }
   ```

6. Confirm `android/app/build/outputs/apk/release/app-release.apk` exists and
   Gradle completed successfully. Only after the build succeeds, copy it to
   `public/downloads/wrhse.apk` when the user requests the downloadable APK be
   updated.
7. Commit and push only when requested. The project uses `main` for direct
   releases; do not create or push a feature branch unless the user asks.

Keep `android/keystore.properties`, `android/keystore/wrhse-release.jks`, and
other signing secrets out of Git. Do not deploy the website unless requested.

If Gradle fails before task evaluation with `Unable to establish loopback
connection`, leave the existing downloadable APK untouched. Record the JVM and
Gradle versions and ask for a normal desktop shell or Android Studio build
environment; do not reset Windows networking or alter firewall settings as a
build workaround.
