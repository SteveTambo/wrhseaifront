import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from "vite-plugin-node-polyfills";
import { VitePWA } from "vite-plugin-pwa";

// No top-level `define: { global: "globalThis" }` here — that's what was
// silently corrupting UploadWidget.jsx's Cloudinary script URL. Vite's
// `define` substitution isn't scoped to identifier references; it also
// matches the bare word "global" inside plain string literals, so
// "https://upload-widget.cloudinary.com/global/all.js" was being rewritten
// to ".../globalThis/all.js" at build time — a real request, but to a URL
// that never existed, 404ing every time. vite-plugin-node-polyfills below
// already polyfills `global` (defaults: globals.global = true) via
// @rollup/plugin-inject, which only rewrites actual `global` identifier
// references, not string contents — the same effect, without the bug.
export default defineConfig({
  plugins: [
    react(),
    nodePolyfills({
      include: ["buffer", "process"],
    }),

    // The site had a manifest and icons but no service worker, so it was
    // never actually installable — a browser needs both.
    VitePWA({
      registerType: "autoUpdate",

      // public/site.webmanifest is hand-written and already linked from
      // index.html. Letting the plugin emit its own would leave two
      // manifests competing, so it only generates the service worker.
      manifest: false,
      injectManifest: undefined,

      // Registration is done by hand in main.jsx so it can be skipped on
      // the native build — see there for why.
      injectRegister: null,

      workbox: {
        // A stale document asking for a chunk that no longer exists is the
        // failure lib/lazyRoute.jsx already recovers from with a single
        // guarded reload, which is what makes autoUpdate safe here.
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//],

        // Precache the shell, NOT the deliberately-lazy heavyweights.
        // deliveryLocationsData is ~900KB and only checkout's delivery step
        // needs it; jsQR only loads for merchants scanning on a browser
        // without BarcodeDetector; jspdf only when a receipt or ticket is
        // downloaded. Precaching those would re-download for every visitor
        // exactly what splitting them out was meant to avoid.
        globIgnores: [
          "**/deliveryLocationsData-*.js",
          "**/jsQR-*.js",
          "**/jspdf*",
          "**/html2canvas*",
        ],
      },

      devOptions: {
        // Off in dev. A service worker caching a dev server's output is a
        // reliable way to spend an hour debugging a change that did apply.
        enabled: false,
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        // Split the three heavyweights out of the entry chunk. In the APK
        // these files are on local disk, so this isn't about download time
        // -- it's about what the WebView has to parse and evaluate before
        // the first paint on a cold start. @solana/web3.js and MUI together
        // are the bulk of the bundle and neither is needed to render the
        // home page, so keeping them in separate chunks lets the browser
        // schedule that work independently of the app shell.
        manualChunks: {
          "vendor-react": ["react", "react-dom", "react-router-dom"],
          "vendor-solana": ["@solana/web3.js", "@solana/spl-token"],
          "vendor-mui": ["@mui/material", "@mui/icons-material"],
          // vite-plugin-node-polyfills' Buffer shim (main.jsx sets
          // globalThis.Buffer from it unconditionally at startup) is also
          // pulled in by @solana/web3.js/@solana/spl-token internally.
          // Without an entry of its own, Rollup resolved that ONE shared
          // shim into the vendor-solana chunk below it — so the entry's
          // own eager Buffer setup silently carried the entire Solana
          // library along with it as a static import, undoing every
          // dynamic-import deferral of @solana/web3.js elsewhere (Cart,
          // Navbar's getUsdcBalance, mwaBridge's connect/signTransaction).
          // Listed first so it's matched before "vendor-solana" gets a
          // chance to claim it. (An earlier attempt at this used the
          // function form of manualChunks instead of this array form —
          // reverted, it triggered a "Cannot access ... before
          // initialization" TDZ error in the MUI chunk. The array form's
          // built-in handling of shared-module chunk boundaries is what
          // the function form gives up by taking full manual control.)
          "vendor-polyfills": [
            "vite-plugin-node-polyfills/shims/buffer",
            "vite-plugin-node-polyfills/shims/process",
          ],
        },
      },
    },
    // The entry chunk is legitimately large for an app that bundles a
    // Solana client; the split above is the mitigation, and the warning
    // would otherwise fire on every build with nothing left to act on.
    //
    // Raised past 900 for one chunk only: deliveryLocationsData.json, the
    // states/cities for the 21 markets WRHSE delivers to (~900KB raw,
    // ~317KB gzipped). It is deliberately NOT in the entry chunk — it is
    // dynamically imported when a buyer opens the cart, and most sessions
    // never pay for it (see src/lib/deliveryLocations.js for why it is
    // split from the country-name file). Left at 900 this warned on every
    // build about a chunk that is already doing the thing the warning
    // recommends, which is how real warnings get ignored.
    chunkSizeWarningLimit: 1000,
  },

  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.js"],
    // Only our own tests. Without this vitest walks node_modules and
    // tries to run the test files shipped inside dependencies.
    include: ["src/**/*.test.{js,jsx}"],
  },
});
