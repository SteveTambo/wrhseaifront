import os from "node:os";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from "vite-plugin-node-polyfills";
import { VitePWA } from "vite-plugin-pwa";
import pxtorem from "postcss-pxtorem";
import shrinkFontSizes from "./scripts/postcss-shrink-font-sizes.mjs";
import {
  STORE_MANIFEST_CACHE_CONTROL,
  STORE_MANIFEST_CONTENT_TYPE,
  STORE_MANIFEST_PATH,
  buildStoreManifest,
} from "./src/lib/storeManifest.js";
import {
  ARC_PAYMENT_CONTRACT,
  ARC_QUOTE_AUTHORIZER,
  ARC_ESCROW_CONTRACT,
  ARC_ESCROW_QUOTE_AUTHORIZER,
  WALLETCONNECT_PROJECT_ID,
} from "./scripts/public-build-config.mjs";
import { loadProductionEnv } from "./scripts/production-env.mjs";

const wishlistMockPort = process.env.WRHSE_WISHLIST_MOCK_PORT || "4178";
const statusMockPort = process.env.WRHSE_STATUS_MOCK_PORT || "4180";

function buyerAgentMockApi() {
  return {
    name: "wrhse-buyer-agent-mock-api",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url || "/", "http://localhost");
        if (req.method === "GET" && url.pathname === "/api/country") {
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          res.statusCode = 200;
          res.end(JSON.stringify({ country_code: "KE" }));
          return;
        }

        if (req.method === "GET" && url.pathname === "/api/products") {
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          res.statusCode = 200;
          res.end(
            JSON.stringify({
              data:
                url.searchParams.get("type") === "featured" &&
                url.searchParams.has("buyerCountry")
                  ? []
                  : [
                      {
                        id: 1,
                        title: "Handwoven Everyday Tote",
                        price: 18,
                        img: "/img/hero-1-800.webp",
                        tenantSlug: "nia-studio",
                        acceptedPaymentMethods: ["USDC"],
                      },
                      {
                        id: 2,
                        title: "Studio Linen Overshirt",
                        price: 42,
                        img: "/img/hero-2-800.webp",
                        tenantSlug: "moyo-atelier",
                        acceptedPaymentMethods: ["USDC"],
                      },
                      {
                        id: 3,
                        title: "Botanical Body Ritual",
                        price: 24,
                        img: "/img/hero-3-800.webp",
                        tenantSlug: "kivu-beauty",
                        acceptedPaymentMethods: ["USDC"],
                      },
                      {
                        id: 4,
                        title: "Small-Batch Roasted Coffee",
                        price: 16,
                        img: "/img/hero-4-800.webp",
                        tenantSlug: "soko-roasters",
                        acceptedPaymentMethods: ["USDC"],
                      },
                      {
                        id: 5,
                        title: "Sculpted Gold Hoops",
                        price: 28,
                        img: "/img/hero-5-800.webp",
                        tenantSlug: "zuri-jewels",
                        acceptedPaymentMethods: ["USDC"],
                      },
                      {
                        id: 6,
                        title: "Limited Edition Art Print",
                        price: 20,
                        img: "/img/hero-1-800.webp",
                        tenantSlug: "nuru-works",
                        acceptedPaymentMethods: ["USDC"],
                      },
                    ],
            }),
          );
          return;
        }

        if (!url.pathname.startsWith("/api/buyer-agent-keys")) return next();

        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        const send = (status, body) => {
          res.statusCode = status;
          res.end(body === undefined ? "" : JSON.stringify(body));
        };

        if (
          req.method === "GET" &&
          url.pathname === "/api/buyer-agent-keys/subscription"
        ) {
          send(200, {
            data: {
              tier: "FREE",
              proUntil: null,
              pendingIntentId: null,
              monthlyPriceUsdc: 5,
              periodDays: 30,
            },
          });
          return;
        }

        if (req.method === "GET" && url.pathname === "/api/buyer-agent-keys") {
          send(200, {
            data: [
              {
                id: "buyer-agent-preview-1",
                name: "Everyday shopping assistant",
                kind: "BUYER",
                keyPrefix: "wrhse_agent_buyer",
                scopes: ["checkout:purchase", "wishlist:read"],
                createdAt: "2026-11-12T10:00:00.000Z",
                lastUsedAt: "2026-12-11T18:20:00.000Z",
                revokedAt: null,
              },
              {
                id: "buyer-agent-preview-2",
                name: "Price watch",
                kind: "BUYER",
                keyPrefix: "wrhse_agent_buyer",
                scopes: ["wishlist:read", "wishlist:track"],
                createdAt: "2026-11-03T10:00:00.000Z",
                lastUsedAt: "2026-12-10T14:15:00.000Z",
                revokedAt: null,
              },
            ],
          });
          return;
        }

        if (req.method === "POST" && url.pathname === "/api/buyer-agent-keys") {
          send(201, {
            data: {
              id: "buyer-agent-preview-created",
              name: "Preview agent",
              kind: "BUYER",
              keyPrefix: "wrhse_agent_buyer",
              scopes: ["checkout:purchase"],
              createdAt: new Date().toISOString(),
              lastUsedAt: null,
              revokedAt: null,
              key: "wrhse_agent_buyer_preview_secret",
            },
          });
          return;
        }

        if (
          req.method === "DELETE" ||
          (req.method === "POST" && url.pathname.endsWith("/rotate"))
        ) {
          send(req.method === "DELETE" ? 204 : 201, undefined);
          return;
        }

        send(404, { error: { message: "Mock endpoint not found." } });
      });
    },
  };
}

// `npm run dev` bypasses server.js and the Worker, so serve store
// manifests here too.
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

// No `define: { global: "globalThis" }`: define also rewrites the word
// inside strings, which broke the Cloudinary widget URL (/global/all.js).
// vite-plugin-node-polyfills already provides `global` safely.
export default defineConfig((configEnv) => {
  const isSsr = Boolean(configEnv.isSsrBuild || process.argv.includes("--ssr"));
  const viteEnv = loadEnv(configEnv.mode, process.cwd(), "");
  const env = configEnv.mode === "production" ? loadProductionEnv() : viteEnv;
  const productionDefaultKeys = new Set([
    "VITE_RELEASE",
    "VITE_USDC_TO_HBX_RATE",
    "VITE_WALLETCONNECT_PROJECT_ID",
    "VITE_ARC_CHECKOUT",
    "VITE_ARC_PAYMENT_CONTRACT",
    "VITE_ARC_QUOTE_AUTHORIZER",
    "VITE_ARC_ESCROW_CONTRACT",
    "VITE_ARC_ESCROW_QUOTE_AUTHORIZER",
  ]);
  const productionEnvDefines =
    configEnv.mode === "production"
      ? Object.fromEntries(
          [...new Set([...Object.keys(viteEnv), ...Object.keys(env)])]
            .filter(
              (key) =>
                key.startsWith("VITE_") && !productionDefaultKeys.has(key),
            )
            .map((key) => [
              `import.meta.env.${key}`,
              JSON.stringify(env[key] ?? ""),
            ]),
        )
      : {};
  const usdcToHbxRate = env.VITE_USDC_TO_HBX_RATE || env.USDC_TO_HBX_RATE;
  let release = env.VITE_RELEASE || process.env.GITHUB_SHA || "";
  if (!release) {
    try {
      release = execFileSync("git", ["rev-parse", "HEAD"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
    } catch {
      /* Source archives can supply VITE_RELEASE explicitly. */
    }
  }
  return {
    server: {
      proxy: {
        "/api/mock/areas": {
          target: `http://127.0.0.1:${statusMockPort}`,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/mock/, ""),
        },
        "/api/mock/wishlist": {
          target: `http://127.0.0.1:${wishlistMockPort}`,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/mock/, ""),
        },
        "/api/mock/status": {
          target: `http://127.0.0.1:${statusMockPort}`,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/mock/, ""),
        },
      },
    },
    css: {
      // Every px in our stylesheets becomes rem, so the whole UI scales with
      // the root font size: app.scss sets it to 70% on desktop, where 100%
      // read as oversized. 1px hairlines stay crisp; media queries keep px.
      postcss: {
        plugins: [
          // Every font size 1px smaller than written; see the plugin.
          shrinkFontSizes({ byPx: 1 }),
          pxtorem({
            rootValue: 16,
            propList: ["*"],
            minPixelValue: 2,
            mediaQuery: false,
            // The root font size itself must stay in px.
            selectorBlackList: [/^html$/],
            exclude: /node_modules/i,
          }),
        ],
      },
      preprocessorOptions: {
        scss: {
          api: "modern",
        },
      },
    },
    define: {
      ...productionEnvDefines,
      "import.meta.env.VITE_RELEASE": JSON.stringify(release),
      "import.meta.env.VITE_USDC_TO_HBX_RATE": JSON.stringify(
        usdcToHbxRate || "",
      ),
      "import.meta.env.VITE_WALLETCONNECT_PROJECT_ID": JSON.stringify(
        env.VITE_WALLETCONNECT_PROJECT_ID ||
          (configEnv.mode === "production" ? WALLETCONNECT_PROJECT_ID : ""),
      ),
      "import.meta.env.VITE_ARC_CHECKOUT": JSON.stringify(
        env.VITE_ARC_CHECKOUT ||
          (configEnv.mode === "production" ? "true" : ""),
      ),
      "import.meta.env.VITE_ARC_PAYMENT_CONTRACT": JSON.stringify(
        env.VITE_ARC_PAYMENT_CONTRACT ||
          (configEnv.mode === "production" ? ARC_PAYMENT_CONTRACT : ""),
      ),
      "import.meta.env.VITE_ARC_QUOTE_AUTHORIZER": JSON.stringify(
        env.VITE_ARC_QUOTE_AUTHORIZER ||
          (configEnv.mode === "production" ? ARC_QUOTE_AUTHORIZER : ""),
      ),
      "import.meta.env.VITE_ARC_ESCROW_CONTRACT": JSON.stringify(
        env.VITE_ARC_ESCROW_CONTRACT ||
          (configEnv.mode === "production" ? ARC_ESCROW_CONTRACT : ""),
      ),
      "import.meta.env.VITE_ARC_ESCROW_QUOTE_AUTHORIZER": JSON.stringify(
        env.VITE_ARC_ESCROW_QUOTE_AUTHORIZER ||
          (configEnv.mode === "production" ? ARC_ESCROW_QUOTE_AUTHORIZER : ""),
      ),
    },
    // react-router-dom and react-router have separate contexts in SSR. Point
    // DOM imports at the core package so Link and StaticRouterProvider share
    // one.
    resolve: isSsr
      ? { alias: { "react-router-dom": "react-router" } }
      : undefined,
    plugins: [
      buyerAgentMockApi(),
      react(),
      storeManifestDev(),
      nodePolyfills({
        include: ["buffer", "process"],
      }),

      // Service worker, needed for the site to be installable.
      !isSsr &&
        VitePWA({
          registerType: "autoUpdate",
          manifest: false,
          injectManifest: undefined,
          injectRegister: null,
          workbox: {
            // Precache hashed assets only, never HTML. Static routes are prerendered
            // and dynamic ones rendered by the Worker, so HTML must come from the
            // network. Precaching index.html served the home page for every route.
            globPatterns: ["**/*.{js,css}"],
            // Explicitly off: the plugin defaults to index.html, which would answer
            // every navigation.
            navigateFallback: null,
            globIgnores: [
              "**/jsQR-*.js",
              "**/jspdf*",
              "**/html2canvas*",
              // jsPDF's optional helpers (canvg, DOMPurify), loaded only when a
              // PDF is built.
              "**/index.es-*.js",
              "**/purify.es-*.js",
              // Solana libraries (~112 KB gzipped), needed only to pay or claim
              // rewards. Precaching them made every new visitor, and every
              // returning one after a deploy, download them in the background.
              "**/vendor-solana*",
              "**/downloads/**",
              // Error-reporting SDK: fetched on demand when a DSN is set, and
              // not worth pre-downloading for every visitor either way.
              "**/vendor-sentry*",
              // Sign-in and merchant-console routes. Most visitors only shop,
              // and precaching these competed with the first page for
              // bandwidth. They are cached when first opened instead (the
              // "lazy-assets" rule below). Capacitor's web shims are the same:
              // inert in a browser.
              "**/Login-*",
              "**/Signup-*",
              "**/ForgotPassword-*",
              "**/ResetPassword-*",
              "**/AccountPayments-*",
              "**/Profile-*",
              "**/TeamWorkspaceLayout-*",
              "**/StoreSetup*",
              "**/StoreSessionContext-*",
              "**/StoreProfileForm-*",
              "**/ProductForm-*",
              "**/ProductsList-*",
              "**/OrdersList-*",
              "**/TicketsList-*",
              "**/CategoriesManager-*",
              "**/Analytics-*",
              "**/Messages-*",
              "**/ListPager-*",
              "**/UploadWidget-*",
              "**/ImageField-*",
              "**/UnsavedChangesGuard-*",
              "**/merchantMessageApi-*",
              "**/merchantNotifications-*",
              "**/orderNotifications-*",
              "**/storeTicketApi-*",
              "**/web-*.js",
            ],
            runtimeCaching: [
              {
                // Network-first per URL, so the app works offline without pinning one
                // page's HTML to every route, and deploys show up on the next load.
                urlPattern: ({ request }) => request.mode === "navigate",
                handler: "NetworkFirst",
                options: {
                  cacheName: "pages",
                  expiration: { maxEntries: 50 },
                  cacheableResponse: { statuses: [0, 200] },
                },
              },
              {
                // Hashed build files left out of the precache above. The name
                // changes with the content, so a cached copy is never stale.
                // Only real 200s are kept, so a chunk removed by a newer
                // deploy is not remembered as a failure.
                urlPattern: ({ url, sameOrigin }) =>
                  sameOrigin &&
                  url.pathname.startsWith("/assets/") &&
                  /\.(?:js|css)$/.test(url.pathname),
                handler: "CacheFirst",
                options: {
                  cacheName: "lazy-assets",
                  expiration: {
                    maxEntries: 80,
                    maxAgeSeconds: 30 * 24 * 60 * 60,
                  },
                  cacheableResponse: { statuses: [200] },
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
                // Same-origin flags (public/flags). Only real 200s are cached:
                // the old flagcdn rule also kept opaque responses, so one
                // failed load could be served for 30 days.
                urlPattern: ({ url, sameOrigin }) =>
                  sameOrigin && url.pathname.startsWith("/flags/"),
                handler: "CacheFirst",
                options: {
                  cacheName: "flags",
                  expiration: {
                    maxEntries: 20,
                    maxAgeSeconds: 30 * 24 * 60 * 60,
                  },
                  cacheableResponse: { statuses: [200] },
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
      target: ["es2020", "chrome80", "safari14", "firefox78", "edge88"],
      minify: "terser",
      // Opt in for private Sentry upload; normal deployments contain no source maps.
      sourcemap: env.VITE_SENTRY_SOURCEMAPS === "true" ? "hidden" : false,
      // scripts/copy-ssr-template.mjs turns it into dist/route-head.json (each
      // page's CSS links, so server-rendered pages paint styled) and deletes it.
      manifest: !isSsr,
      rollupOptions: {
        output: isSsr
          ? {}
          : {
              manualChunks: {
                "vendor-react": ["react", "react-dom", "react-router-dom"],
                "vendor-i18n": ["i18next", "react-i18next"],
                "vendor-solana": ["@solana/web3.js", "@solana/spl-token"],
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
      // Vitest 5 clears mock call history before every test; these tests
      // assert on calls made at import time, so keep the previous behaviour.
      clearMocks: false,
      // Deploy runs tests before build. Resolve generated SSR imports to
      // fixtures only in tests, including on clean checkouts without dist/.
      alias: [
        { find: "react-router-dom", replacement: "react-router" },
        {
          find: /^(?:\.\.?\/)+dist\/server\/entry-server\.js$/,
          replacement: fileURLToPath(
            new URL("./src/test/fixtures/ssr-entry.ts", import.meta.url),
          ),
        },
        {
          find: /^(?:\.\.?\/)+dist\/route-head\.json$/,
          replacement: fileURLToPath(
            new URL("./src/test/fixtures/route-head.json", import.meta.url),
          ),
        },
        {
          find: /^(?:\.\.?\/)+dist\/ssr-template\.html$/,
          replacement: fileURLToPath(
            new URL("./src/test/fixtures/ssr-template.ts", import.meta.url),
          ),
        },
      ],
      environment: "jsdom",
      globals: true,
      setupFiles: ["./src/test/setup.ts"],
      // Only our own tests. Without this vitest walks node_modules and
      // tries to run the test files shipped inside dependencies.
      include: [
        "src/**/*.test.{js,jsx,ts,tsx}",
        "server.test.js",
        "worker/**/*.test.js",
      ],
      // The ProductForm tests re-import the component in beforeEach after
      // vi.resetModules(), so every hook pays a cold module-graph load. On a
      // busy machine that overran vitest's 10s default and failed the hook.
      hookTimeout: 30_000,
      // A few component assertions wait on that same cold graph. Keep the
      // individual test timeout aligned with the hook timeout so coverage
      // runs do not fail before the coverage gate is evaluated.
      testTimeout: 30_000,
      // The test alias above keeps react-router-dom's CommonJS wrapper out of
      // vmThreads, while preserving isolation between component suites.
      pool: "vmThreads",
      // CI hosts are small; locally use the cores there are, leaving two free.
      maxWorkers: process.env.CI
        ? 2
        : Math.max(2, Math.min(6, os.cpus().length - 2)),
      minWorkers: 1,
      coverage: {
        provider: "v8",
        reporter: ["text", "text-summary", "html"],
        // Only measure app code. Otherwise android/, scripts/ and other untested
        // files dilute the coverage figures.
        include: ["src/**/*.{js,jsx,ts,tsx}", "server.js", "worker/index.js"],
        exclude: [
          "src/**/*.typecheck.ts",
          "src/test/**",
          "src/**/*.test.{js,jsx,ts,tsx}",
        ],
        // Floors a few points below current coverage, so tests can't be removed
        // quietly. Raise them over time; don't lower one to pass a build.
        //
        // The global numbers cover everything in `include`. The glob entries set a
        // higher bar for tested directories, so a drop there isn't hidden by the
        // untested static JSX elsewhere.
        //
        // Rebased when moving to Vitest 5, which counts v8 coverage differently:
        // the same 944 tests measured 88.9% lines, 82.0% branches and 78.6%
        // functions on Vitest 2, and 81.9%, 73.4% and 77.8% on 5 (src/lib branches
        // 81.8%, StoreSetup lines 75.4%). The floors below follow the new measurement, not less testing.
        thresholds: {
          statements: 77,
          lines: 78,
          branches: 70,
          functions: 76,
          // Well-tested helpers; the highest bar.
          "src/lib/**": {
            statements: 87,
            branches: 78,
            functions: 82,
            lines: 89,
          },
          // Refactored UI areas; prevent coverage regressions as these files
          // continue to be extracted into smaller components and hooks.
          "src/components/Cart/**": {
            statements: 73,
            branches: 67,
            functions: 71,
            lines: 74,
          },
          "src/components/Navbar/**": {
            statements: 79,
            branches: 69,
            functions: 77,
            lines: 81,
          },
          // Fee checkout presentation is shared across store publication and
          // advertising so its wallet/scan/error states stay covered together.
          "src/components/FeePaymentDialog/**": {
            statements: 90,
            branches: 80,
            functions: 90,
            lines: 90,
          },
          // The reducers. Small, fully exercised; keep them that way.
          "src/redux/**": {
            statements: 98,
            branches: 91,
            functions: 98,
            lines: 98,
          },
          // Code that moves money or decides who is signed in. A regression
          // here costs more than anywhere else, so these get their own bars
          // instead of sharing the repo-wide floor. Measured as one group each.
          "src/hooks/{usePaymentFlow,useFeeScan,usePendingPaymentRecovery,useEvmPaymentFlow}.*":
            { statements: 79, branches: 74, functions: 81, lines: 80 },
          // Checkout's extracted modules remain part of the same money-path
          // gate instead of falling out of coverage when the hook was split.
          "src/{hooks/payment,lib/checkout}/**": {
            statements: 84,
            branches: 76,
            functions: 94,
            lines: 86,
          },
          "src/lib/{signSendConfirm,pendingPayment,paymentError,sessionExpiry,paidPublicationFee,checkoutCreation,checkoutScan,recoverPendingPayment,verifyPaymentWithRetry,money,orderTotals}.*":
            { statements: 87, branches: 81, functions: 90, lines: 91 },
          "src/{components/StorePublicationPaymentDialog/StorePublicationPaymentDialog,pages/Profile/Advertising/AdvertisingPaymentDialog}.tsx":
            { statements: 80, branches: 78, functions: 85, lines: 83 },
          "src/{pages/Login/Login,pages/Signup/Signup,pages/AccountPayments/AccountPayments,api/authApi,api/accountApi,api/httpClient}.*":
            { statements: 78, branches: 77, functions: 80, lines: 81 },
          "src/walletProviders.ts": {
            statements: 90,
            branches: 83,
            functions: 90,
            lines: 94,
          },
          // Wallet connection and the Android bridge. Their tests did not load
          // before the uuid override, so these are first measured floors.
          "src/hooks/{useWalletConnection,useWalletConnectionBalances,useWalletConnectionEffects,walletConnectionGeneration}.ts":
            {
              statements: 70,
              branches: 48,
              functions: 86,
              lines: 73,
            },
          "src/lib/mwaBridge.ts": {
            statements: 95,
            branches: 90,
            functions: 95,
            lines: 95,
          },
          // The merchant flows that do have component tests.
          "src/pages/StoreSetup/**": {
            statements: 70,
            branches: 65,
            functions: 70,
            lines: 72,
          },
          // Merchant flow helpers are a focused subset of the broader page
          // group above; these are their measured Vitest 5 floors minus 3.
          "src/pages/StoreSetup/{use*,productSubmit*,storeProfileActions}.*": {
            statements: 62,
            branches: 58,
            functions: 64,
            lines: 64,
          },
        },
      },
    },
  };
});
