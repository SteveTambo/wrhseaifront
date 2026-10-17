import { test, expect } from "@playwright/test";

// The merchant Tickets tab in a real browser, with API responses shaped
// exactly like wrhseapi's (no ticket codes in rows; history carries
// actorName). Guards the History panel and the status filters.

const USER = { id: "owner-1", username: "Bryvvn", email: "owner@example.com" };
const EVENT = { productId: 46, productTitle: "WRHSE Giveaway (Demo Tickets)" };
const rows = [
  {
    id: "cmt0000000000000000used01",
    ref: "used01",
    status: "REDEEMED",
    redeemedAt: "2026-09-16T16:49:07.862Z",
    customerName: "Ada",
  },
  {
    id: "cmt0000000000000000open01",
    ref: "open01",
    status: "VALID",
    redeemedAt: null,
    customerName: "Grace",
  },
].map((row) => ({
  ...row,
  tenantSlug: "shop",
  productId: EVENT.productId,
  productTitle: EVENT.productTitle,
  eventStage: "upcoming",
  eventDate: "2026-10-10T00:00:00.000Z",
  customerEmail: `${row.customerName.toLowerCase()}@example.com`,
}));

function json(route, body, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

test("history names who admitted a ticket, and Used/Unused filter the list", async ({
  page,
}) => {
  const ticketQueries = [];
  await page.route("http://127.0.0.1:1337/api/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (path.endsWith("/country")) return json(route, { country_code: "KE" });
    if (path.endsWith("/areas")) return json(route, { data: [] });
    if (path.endsWith("/auth/login"))
      return json(route, { message: "Code sent" });
    if (path.endsWith("/auth/verify-login") || path.endsWith("/account/me"))
      return json(route, USER);
    if (path.endsWith("/tenant-payment-config/my-key"))
      return json(route, { hasKey: true, tenantSlug: "shop" });
    if (path.endsWith("/stores/me/mine"))
      return json(route, {
        data: {
          id: 1,
          tenantSlug: "shop",
          name: "Shop",
          status: "APPROVED",
          isPublic: true,
        },
      });
    // Merchants read their own categories from /categories/mine; without any,
    // the store area shows the onboarding wizard instead of its tabs.
    if (path.endsWith("/categories") || path.endsWith("/categories/mine"))
      return json(route, { data: [{ id: 1, title: "Events" }] });
    if (path.endsWith("/tickets/events")) return json(route, { data: [EVENT] });
    if (path.endsWith("/tickets/admitters")) return json(route, { data: [] });
    if (/\/tickets\/[^/]+\/history$/.test(path)) {
      const id = decodeURIComponent(path.split("/").at(-2));
      if (id !== rows[0].id)
        return json(route, { message: "That code isn't valid." }, 404);
      return json(route, {
        data: [
          {
            id: "ev1",
            type: "REDEEMED",
            actorName: "Bryvvn",
            createdAt: "2026-09-16T16:49:07.862Z",
          },
        ],
      });
    }
    if (path.endsWith("/tickets")) {
      const status = url.searchParams.get("status");
      ticketQueries.push(status || "ALL");
      const data = status ? rows.filter((r) => r.status === status) : rows;
      return json(route, {
        data,
        page: 1,
        pageSize: 10,
        totalCount: data.length,
      });
    }
    return json(route, { data: [] });
  });

  await page.goto("/login");
  await page.getByLabel(/Username or email/).fill("Bryvvn");
  await page.locator('input[type="password"]').fill("password1");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByLabel(/6-digit code/).fill("123456");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/account\/payments/);
  await page.waitForFunction(() =>
    localStorage.getItem("persist:root")?.includes("owner-1"),
  );

  await page.goto("/account/store/tickets");
  await expect(page.getByText("Ref used01")).toBeVisible();
  await expect(page.getByText("Ref open01")).toBeVisible();

  // History of the used ticket names who admitted it.
  const usedRow = page.locator("tr", { hasText: "Ref used01" });
  await usedRow.getByRole("button", { name: "History" }).click();
  await expect(page.getByText(/Admitted — .* by Bryvvn/)).toBeVisible();
  // Only that ticket's history is open.
  await expect(page.getByRole("button", { name: "Hide history" })).toHaveCount(
    1,
  );

  // The Used tab narrows the list straight away.
  await page.getByRole("button", { name: "Used", exact: true }).click();
  await expect(page.getByText("Ref open01")).toHaveCount(0);
  await expect(page.getByText("Ref used01")).toBeVisible();
  await page.getByRole("button", { name: "Unused", exact: true }).click();
  await expect(page.getByText("Ref used01")).toHaveCount(0);
  await expect(page.getByText("Ref open01")).toBeVisible();
  expect(ticketQueries).toEqual(expect.arrayContaining(["REDEEMED", "VALID"]));
});
