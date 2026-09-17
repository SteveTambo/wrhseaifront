import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from "vite-plugin-node-polyfills";
import { VitePWA } from "vite-plugin-pwa";
import {
  STORE_MANIFEST_CACHE_CONTROL,
  STORE_MANIFEST_CONTENT_TYPE,
  STORE_MANIFEST_PATH,
  buildStoreManifest,
} from "./src/lib/storeManifest.js";

// `npm run dev` serves straight from Vite, bypassing both server.js and
// worker/index.js — the two places the store manifest is actually
// implemented. Without this it is the one environment where pinning a
// store can't be tested at all.
function storeManifestDev() {
  return {
    name: "wrhse-store-manifest",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url, "http://localhost");
        if (url.pathname !== STORE_MANIFEST_PATH) return next();

        const manifest = buildStoreManifest(url.searchParams);
        if (!manifest) {
          res.statusCode = 404;
          res.setHeader("Content-Type", "text/plain; charset=utf-8");
          return res.end("Not Found");
        }
        res.setHeader("Content-Type", STORE_MANIFEST_CONTENT_TYPE);
        res.setHeader("Cache-Control", STORE_MANIFEST_CACHE_CONTROL);
        return res.end(JSON.stringify(manifest));
      });
    },
  };
}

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
export default defineConfig((configEnv) => {
  const isSsr = Boolean(configEnv.isSsrBuild || process.argv.includes("--ssr"));
  const env = loadEnv(configEnv.mode, process.cwd(), "");
  const usdcToHbxRate = env.VITE_USDC_TO_HBX_RATE || env.USDC_TO_HBX_RATE;
  return {
    define: {
      "import.meta.env.VITE_USDC_TO_HBX_RATE": JSON.stringify(
        usdcToHbxRate || "",
      ),
    },
    // react-router-dom's Node export resolves through `react-router/dom`,
    // while the static router lives in `react-router`; they carry separate
    // contexts in SSR. Point DOM imports at the core package for the server
    // bundle so Link/useLocation and StaticRouterProvider share one context.
    resolve: isSsr
      ? { alias: { "react-router-dom": "react-router" } }
      : undefined,
    plugins: [
      react(),
      storeManifestDev(),
      nodePolyfills({
        include: ["buffer", "process"],
      }),

      // The site had a manifest and icons but no service worker, so it was
      // never actually installable — a browser needs both.
      !isSsr &&
        VitePWA({
          registerType: "autoUpdate",
          manifest: false,
          injectManifest: undefined,
          injectRegister: null,
          workbox: {
            // Precache the hashed build assets, never HTML.
            //
            // Every static route has its own prerendered HTML (see
            // scripts/prerender.mjs) and the dynamic ones are server-rendered
            // by worker/index.js, so HTML has to come from the network to be
            // both fresh and route-correct. Precaching index.html and pairing
            // it with a navigateFallback — which is what this did — made the
            // service worker answer EVERY navigation with the home page's
            // cached HTML: /terms and /verify/:code hydrated their own client
            // code against Home's markup, and after a deploy every route kept
            // serving the previous build's HTML until the worker updated.
            globPatterns: ["**/*.{js,css}"],
            // Explicitly off, not merely omitted: vite-plugin-pwa fills in
            // `index.html` as its own default, and that route registers ahead
            // of the navigation entry in runtimeCaching below, so it would
            // still answer every navigation — and now that index.html is no
            // longer precached, createHandlerBoundToURL would have nothing to
            // resolve against.
            navigateFallback: null,
            globIgnores: [
              "**/deliveryLocationsData-*.js",
              "**/jsQR-*.js",
              "**/jspdf*",
              "**/html2canvas*",
              "**/downloads/**",
              // Error-reporting SDK: fetched on demand when a DSN is set, and
              // not worth pre-downloading for every visitor either way.
              "**/vendor-sentry*",
            ],
            runtimeCaching: [
              {
                // Replaces the navigateFallback above. Keeps the app usable
                // offline without pinning one page's HTML to every URL: each
                // navigation is cached under its own URL, and the network wins
                // whenever it is reachable, so a deploy is picked up on the
                // next load instead of persisting until the worker updates.
                urlPattern: ({ request }) => request.mode === "navigate",
                handler: "NetworkFirst",
                options: {
                  cacheName: "pages",
                  expiration: { maxEntries: 50 },
                  cacheableResponse: { statuses: [0, 200] },
                },
              },
              {
                urlPattern: ({ url }) => url.hostname === "res.cloudinary.com",
                handler: "CacheFirst",
                options: {
                  cacheName: "cloudinary-images",
                  expiration: {
                    maxEntries: 300,
                    maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
                  },
                  cacheableResponse: { statuses: [0, 200] },
                },
              },
              {
                urlPattern: ({ url }) => url.hostname === "flagcdn.com",
                handler: "CacheFirst",
                options: {
                  cacheName: "flag-icons",
                  expiration: {
                    maxEntries: 50,
                    maxAgeSeconds: 30 * 24 * 60 * 60,
                  },
                  cacheableResponse: { statuses: [0, 200] },
                },
              },
            ],
          },
          devOptions: {
            enabled: false,
          },
        }),
    ].filter(Boolean),
    build: {
      rollupOptions: {
        output: isSsr
          ? {}
          : {
              manualChunks: {
                "vendor-react": ["react", "react-dom", "react-router-dom"],
                "vendor-solana": ["@solana/web3.js", "@solana/spl-token"],
                "vendor-mui": ["@mui/material", "@mui/icons-material"],
                // Loaded only by lib/errorTracking.js's dynamic import, and
                // only when the build has a Sentry DSN.
                "vendor-sentry": ["@sentry/react"],
                "vendor-polyfills": [
                  "vite-plugin-node-polyfills/shims/buffer",
                  "vite-plugin-node-polyfills/shims/process",
                ],
              },
            },
      },
      chunkSizeWarningLimit: 1000,
    },

    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./src/test/setup.js"],
      // Only our own tests. Without this vitest walks node_modules and
      // tries to run the test files shipped inside dependencies.
      include: ["src/**/*.test.{js,jsx}"],
      // The ProductForm tests re-import the component in beforeEach after
      // vi.resetModules(), so every hook pays a cold module-graph load. On a
      // busy machine that overran vitest's 10s default and failed the hook.
      hookTimeout: 30_000,
      coverage: {
        provider: "v8",
        reporter: ["text", "text-summary", "html"],
        // A floor, not a target: this locks in the coverage the suite
        // already has (see src/lib and src/redux's *.test.js files) so a
        // future PR can't silently delete or hollow out tests. It is not
        // "80% is good code" — most components (pages/, most of
        // components/) have no tests at all yet, which is exactly the gap
        // `npm run test:coverage`'s HTML report is for. Raise these
        // numbers as coverage grows; never lower them to make a red build
        // pass.
        thresholds: {
          statements: 25,
          lines: 25,
          functions: 35,
          branches: 65,
        },
      },
    },
  };
});
