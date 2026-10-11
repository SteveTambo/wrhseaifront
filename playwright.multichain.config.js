import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// Run npm run dev:multichain first. Payment/API calls use the actual local stack.
export default defineConfig({
  testDir: "./tests/multichain",
  // Outside the project: Vite's dev server watches the project folder and reloads the page
  // whenever Playwright writes a trace .html there, which wipes a checkout mid-test.
  outputDir: path.join(tmpdir(), "wrhse-test-results-multichain"),
  timeout: 120_000,
  expect: { timeout: 20_000 },
  workers: 1,
  reporter: "line",
  use: {
    baseURL: "http://localhost:5173",
    actionTimeout: 20_000,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
