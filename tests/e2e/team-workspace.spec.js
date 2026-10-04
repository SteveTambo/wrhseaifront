import { test, expect } from "@playwright/test";

async function signInStaff(page) {
  await page.route("**/*", (route) => {
    const origin = new URL(route.request().url()).origin;
    return origin === "http://127.0.0.1:4173"
      ? route.continue()
      : route.abort();
  });
  await page.route("http://127.0.0.1:1337/api/**", (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    let body = { data: [] };
    if (path.endsWith("/country")) body = { country_code: "KE" };
    else if (path.endsWith("/auth/login")) body = { message: "Code sent" };
    else if (
      path.endsWith("/auth/verify-login") ||
      path.endsWith("/account/me")
    )
      body = { id: "staff", username: "Staff", email: "staff@example.test" };
    else if (path.endsWith("/tenant-payment-config/my-key"))
      body = { hasKey: false };
    else if (path.endsWith("/account/team/workspaces"))
      body = {
        data: [
          {
            tenantSlug: "assigned-shop",
            name: "Assigned Shop",
            isOwner: false,
            products: [
              {
                id: 7,
                title: "Shared concert",
                tenantSlug: "assigned-shop",
                eventStage: "LIVE",
              },
            ],
          },
        ],
      };
    else if (path.endsWith("/orders") || path.endsWith("/tickets")) {
      expect(url.searchParams.get("teamTenantSlug")).toBe("assigned-shop");
      body = { data: [], totalCount: 0, page: 1, pageSize: 20 };
    }
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await page.getByLabel(/Username or email/).fill("Staff");
  await page.locator('input[type="password"]').fill("password1");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.getByLabel(/6-digit code/).fill("123456");
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page).toHaveURL(/\/account\/payments/);
}

test("staff without payment setup can open assigned products and collection", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await signInStaff(page);
  await page.goto("/account/team");
  await expect(
    page.getByText("Shared concert", { exact: false }),
  ).toBeVisible();
  await expect(page.getByLabel("Store", { exact: true })).toHaveValue(
    "assigned-shop",
  );
  await page.getByRole("link", { name: "Orders", exact: true }).click();
  await expect(page.getByLabel("Collect an order")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Clear delivered|Restore all archived/ }),
  ).toHaveCount(0);
});

test("a revoked store selection does not open a scanner for another store", async ({
  page,
}) => {
  await signInStaff(page);
  await page.goto("/account/team/orders?store=revoked-shop");
  await expect(
    page.getByText(/You no longer have access to the selected store/),
  ).toBeVisible();
  await expect(page.getByLabel("Collect an order")).toHaveCount(0);
  await page.getByLabel("Store", { exact: true }).selectOption("assigned-shop");
  await expect(page.getByLabel("Collect an order")).toBeVisible();
});
