import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  // Keep browser + Vite startup within the capacity of small CI hosts.
  workers: 2,
  reporter: "line",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "npm run build:client -- --mode e2e --outDir dist/e2e && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --outDir dist/e2e",
    // Serve the built client so Chromium tests exercise the production bundle
    // instead of racing Vite's cold, per-module transforms.
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    // The smoke test intercepts every API/payment request. Supplying a
    // complete, local configuration makes it hermetic: CI needs neither
    // deployment secrets nor a reachable live backend to exercise checkout.
    env: {
      VITE_API_URL: "http://127.0.0.1:1337/api",
      VITE_CREATE_INTENT_URL:
        "http://127.0.0.1:1337/api/webthree/create-payment-intent",
      VITE_PAYMENTS_API_URL: "http://127.0.0.1:1338/api",
      VITE_SOLANA_CLUSTER: "mainnet",
      VITE_SOLANA_RPC: "https://solana-mainnet.g.alchemy.com/v2/e2e",
      VITE_USDC_MINT_ADDRESS: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
      VITE_HBX_MINT_ADDRESS: "HUYpjVt3CLaLzU7vonS4mRCP3RQ312c6SigjdESHpaJP",
      VITE_EVM_CHECKOUT: "false",
      VITE_SENTRY_DSN: "",
      VITE_PUBLIC_SITE_URL: "http://127.0.0.1:4173",
      VITE_CLOUDINARY_CLOUD_NAME: "e2e",
      VITE_CLOUDINARY_UPLOAD_PRESET: "e2e",
    },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
