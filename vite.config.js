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
export default defineConfig((configEnv) => {
  const isSsr = Boolean(configEnv.isSsrBuild || process.argv.includes("--ssr"));
  return {
    // react-router-dom's Node export resolves through `react-router/dom`,
    // while the static router lives in `react-router`; they carry separate
    // contexts in SSR. Point DOM imports at the core package for the server
    // bundle so Link/useLocation and StaticRouterProvider share one context.
    resolve: isSsr
      ? { alias: { "react-router-dom": "react-router" } }
      : undefined,
    plugins: [
      react(),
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
          navigateFallback: "/index.html",
          navigateFallbackDenylist: [/^\/api\//, /^\/downloads\//],
          globIgnores: [
            "**/deliveryLocationsData-*.js",
            "**/jsQR-*.js",
            "**/jspdf*",
            "**/html2canvas*",
            "**/downloads/**",
          ],
          runtimeCaching: [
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
  },
};
});

