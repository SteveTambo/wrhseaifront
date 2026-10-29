import { defineConfig, devices } from "@playwright/test";

const siteUrl = process.env.WRHSE_STAGING_SITE_URL;
const apiUrl = process.env.WRHSE_STAGING_API_URL;

if (!siteUrl || !apiUrl) {
  throw new Error(
    "Set WRHSE_STAGING_SITE_URL and WRHSE_STAGING_API_URL to run the staging smoke check.",
  );
}

const site = new URL(siteUrl);
const api = new URL(apiUrl);
if (site.protocol !== "https:" || api.protocol !== "https:") {
  throw new Error("Staging site and API URLs must use HTTPS.");
}

export default defineConfig({
  testDir: "./tests/staging",
  timeout: 45_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: "line",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: site.href,
    serviceWorkers: "block",
    trace: "retain-on-failure",
  },
});
