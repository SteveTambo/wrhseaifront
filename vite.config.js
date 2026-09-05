import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from "vite-plugin-node-polyfills";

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
        },
      },
    },
    // The entry chunk is legitimately large for an app that bundles a
    // Solana client; the split above is the mitigation, and the warning
    // would otherwise fire on every build with nothing left to act on.
    chunkSizeWarningLimit: 900,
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
