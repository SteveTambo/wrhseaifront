import { test, expect } from "@playwright/test";

const site = new URL(process.env.WRHSE_STAGING_SITE_URL);
const api = new URL(process.env.WRHSE_STAGING_API_URL);
const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

test("staging storefront renders and reaches its configured API", async ({
  page,
  request,
}) => {
  const blockedWrites = [];
  const runtimeErrors = [];

  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === api.origin && !safeMethods.has(request.method())) {
      blockedWrites.push(`${request.method()} ${url.pathname}`);
      await route.abort();
      return;
    }
    await route.continue();
  });
  page.on("pageerror", (error) => runtimeErrors.push(error.message));

  const health = await request.get(new URL("/health", api.origin).href);
  expect(health.status(), "staging API liveness endpoint").toBe(200);
  expect((await health.text()).trim()).toBe("ok");

  const areasResponse = page.waitForResponse(
    (response) => {
      const url = new URL(response.url());
      return (
        url.origin === api.origin &&
        url.pathname.replace(/\/+$/, "").endsWith("/areas") &&
        response.request().method() === "GET"
      );
    },
    { timeout: 20_000 },
  );

  await page.goto(site.href, { waitUntil: "domcontentloaded" });
  await expect(page.locator(".home")).toBeVisible();

  const areas = await areasResponse;
  expect(areas.status(), "storefront API area request").toBe(200);
  expect(new URL(areas.url()).origin).toBe(api.origin);
  expect(blockedWrites).toEqual([]);
  expect(runtimeErrors).toEqual([]);
});
