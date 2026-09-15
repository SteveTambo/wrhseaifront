# Building the WRHSE APK

`capacitor.config.ts`, `AndroidManifest.xml` and `MainActivity.java` are
set up for a release build, the signing key exists, and its fingerprint is
both in `assetlinks.json` and live on the deployed site (step 2, now done).

The prerequisite that IS easy to miss is `.env.production` - see step 3.

## 1. The release keystore - already created

`android/keystore/wrhse-release.jks` exists (RSA 4096, alias `wrhse`,
valid to January 2054), and `android/keystore.properties` points Gradle at
it with the generated passwords. Both are gitignored.

**Back both files up somewhere durable, off this machine.** Android
identifies an app by its signing key. Lose the .jks or its password and
you can never ship an update to anyone who already installed WRHSE - the
only way forward is a new package name and a new listing, and every
existing install is stranded.

`app/build.gradle` deliberately signs **debug** builds with this same key
as well - see the comment there. That is what makes on-device Mobile
Wallet Adapter testing possible without a full release build every time.

Setting up a second machine means copying both files across, not running
`keytool` again - a new key is a different app.
`keystore.properties.example` is the template for the second half of that.

## 2. Publish the key's fingerprint at assetlinks.json

This step is not optional if wallet connect has to work. Mobile Wallet
Adapter asks the wallet app (Phantom, Solflare) to verify that the app
requesting authorization really is the one that owns
`https://www.wrhse.top/` - the `identityUri` declared in
`MwaPlugin.kt`. The wallet does that by fetching
`https://www.wrhse.top/.well-known/assetlinks.json` and checking
the installed APK's signing certificate against the fingerprints listed
there. A mismatch surfaces as the wallet's raw "authorization request
failed" error, with nothing to suggest the cause.

`public/.well-known/assetlinks.json` already carries this keystore's
fingerprint:

```
C4:89:8B:E1:EB:DC:E0:BF:67:92:8B:7C:69:05:FF:E0:22:59:44:64:A7:ED:C5:3B:DA:00:ED:0D:84:F6:B9:BA
```

**This is deployed and verified.** The wallet reads
`https://www.wrhse.top/.well-known/assetlinks.json` from the live site,
not the file in this repo; that URL serves the JSON (Cloudflare serves
static assets ahead of the SSR Worker, so it is never rendered as a page)
and the fingerprint it returns matches `wrhse-release.jks` exactly. Re-check with:

```bash
curl -s https://www.wrhse.top/.well-known/assetlinks.json
```

If that ever returns HTML instead of JSON, the static file has stopped
being served ahead of the SSR Worker and wallet connect will fail
on-device no matter how the APK is built.

The host in that URL and the `identityUri` in `MwaPlugin.kt` have to be
the same origin. If the site domain moves again, change both together.

To re-derive the fingerprint later:

```bash
keytool -list -v -keystore android/keystore/wrhse-release.jks -alias wrhse | grep SHA256
```

If you distribute through Google Play with Play App Signing, Play re-signs
the upload with its own key. The fingerprint that matters then is the one
Play shows under Release > Setup > App signing, not the local keystore's.
List both while you also distribute the APK directly.

## 3. Build

```bash
npm run cap:sync
```

```bash
cd android && ./gradlew assembleRelease
```

The APK lands at `android/app/build/outputs/apk/release/app-release.apk`.
For a Play upload use `./gradlew bundleRelease` instead, which produces an
`.aab` under `app/build/outputs/bundle/release/`.

`npm run cap:sync` runs the Vite build and copies `dist/` into the Android
project. Running Gradle without it ships whatever web assets were last
copied, which during development is rarely what you meant.

### The APK's config comes from `.env.production`, not `.env`

Vite inlines `import.meta.env.*` at build time, and `.env` is the LOCAL
dev config - localhost API, Solana devnet. `.env.production` (repo root)
overrides it for a production build and is what makes the APK point at
mainnet and the live API. Do not delete it, and do not assume `.env` is
harmless: without the override the APK fails three ways at once, none of
them with an obvious error.

- The API is unreachable. `AndroidManifest.xml` sets
  `usesCleartextTraffic="false"`, so plain `http://localhost` is blocked
  outright and the app can't even load a catalog.
- The navbar reads a USDC balance off the devnet mint, which a real
  wallet has no account for, so it shows nothing.
- `Cart.jsx` broadcasts to devnet a transaction meant for mainnet.
  `MwaPlugin.kt` authorizes on `Solana.Mainnet`, so the wallet and the
  web layer end up on different clusters and checkout cannot succeed.

To confirm a build picked the right config up, grep the output before
handing it to Gradle. The first command looks for the two values only
`.env` carries - the local API and the devnet USDC mint - and should
print nothing. The second looks for the mainnet USDC mint and should
list at least one file:

```bash
grep -l "localhost:1337\|4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU" dist/assets/*.js
```

```bash
grep -l "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" dist/assets/*.js
```

Don't grep for `api.devnet.solana.com`. `@solana/web3.js` ships a
built-in table of every cluster's public URL (behind `clusterApiUrl`),
so that string is in the Solana vendor chunk of every build, correct
ones included.

Note that a host's build env vars (Cloudflare Workers Builds, CI) take precedence over
`.env.production`, since Vite applies `process.env` last. That is why the
deployed site can differ from a local build even on the same commit.

## 4. Before each release

- Confirm `.env.production` is present and the grep above is silent.
- Bump `versionCode` (must increase on every release) and `versionName`
  in `android/app/build.gradle`.
- After building, copy the APK over `public/downloads/wrhse.apk` and
  deploy the site - that is the file the footer's download button serves.
- Confirm `webContentsDebuggingEnabled` is still `false` in
  `capacitor.config.ts`. It disables the Chrome DevTools remote inspector
  against the shipped app.

## Verifying edge-to-edge and MWA on a device

```bash
cd android && ./gradlew installDebug
```

Then, with the device connected:

- **Edge-to-edge**: the white navbar background should run all the way up
  behind the status bar, with the clock legible over it and the WRHSE
  wordmark clear of it. On a gesture-navigation device the footer and the
  product page's "Add to cart" bar should sit above the gesture pill, not
  under it. `SafeAreaPlugin.kt` is what supplies those insets.
- **Keyboard**: focusing an input on the checkout form should shrink the
  page rather than cover it; the focused field stays visible.
- **Back gesture**: closes the cart / mobile menu / checkout dialog before
  it navigates, and at the first history entry asks for a second press
  before exiting.
- **MWA**: "Connect Wallet" should open the OS wallet picker. Failures now
  surface as a toast rather than only in the console - "No Solana wallet
  app was found on this device" with a wallet installed means either the
  `<queries>` block in `AndroidManifest.xml` is missing or the live site's
  `assetlinks.json` doesn't match the APK's signing certificate (step 2).
