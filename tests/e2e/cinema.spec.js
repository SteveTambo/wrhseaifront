import { test, expect } from "@playwright/test";

const areas = [
  { id: 7, slug: "cinema", name: "Cinema" },
  { id: 3, slug: "food", name: "Food" },
  { id: 11, slug: "merchandise", name: "Merchandise" },
];
const cinema = {
  id: "screen-1",
  movieTitle: "Night at the Cinema",
  auditorium: "Screen 1",
  venueAddress: "Nairobi Cinema",
  timezone: "Africa/Nairobi",
  startsAt: "2030-01-01T16:30:00Z",
  endsAt: "2030-01-01T18:30:00Z",
  salesCloseAt: "2030-01-01T16:00:00Z",
  admissionOpensAt: "2030-01-01T16:00:00Z",
  admissionClosesAt: "2030-01-01T17:00:00Z",
  capacity: 50,
  held: 0,
  sold: 0,
};
const categories = [
  { id: 70, title: "Screenings", areaId: 7 },
  { id: 30, title: "Snacks", areaId: 3 },
];
const film = {
  id: 1,
  title: "Night at the Cinema · Screen 1",
  price: 10,
  quantity: 50,
  admissionKind: "CINEMA",
  cinemaScreening: cinema,
  categories: [categories[0]],
  tenantSlug: "cinema",
  acceptedPaymentMethods: ["USDC"],
};
const popcorn = {
  id: 2,
  title: "Cinema popcorn",
  price: 5,
  quantity: 50,
  categories: [categories[1]],
  tenantSlug: "cinema",
  acceptedPaymentMethods: ["USDC"],
};
const store = {
  id: 1,
  tenantSlug: "cinema",
  name: "Nairobi Cinema",
  areas,
  area: areas[0],
  isPublic: true,
  status: "APPROVED",
  shippingScope: "LOCAL",
  country: "KE",
};

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === "http://127.0.0.1:4173") return route.continue();
    return route.abort();
  });
  await page.route("**/api/**", (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (!path.startsWith("/api/")) return route.fallback();
    let body = { data: [] },
      status = 200;
    if (path.endsWith("/country")) body = { country_code: "KE" };
    else if (path.endsWith("/account/me")) {
      body = { message: "Unauthorized" };
      status = 401;
    } else if (path.endsWith("/areas")) body = { data: areas };
    else if (path.endsWith("/categories")) body = { data: categories };
    else if (path.endsWith("/stores/cinema")) body = { data: store };
    else if (path.endsWith("/stores")) body = { data: [store] };
    else if (path.endsWith("/products/1")) body = { data: film };
    else if (path.endsWith("/products/2")) body = { data: popcorn };
    else if (path.endsWith("/products"))
      body = {
        data: url.searchParams.get("areaSlug") === "food" ? [popcorn] : [film],
      };
    return route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
});

test("Cinema discovery and storefront separate screenings from concessions", async ({
  page,
}) => {
  await page.goto("/area/cinema");
  await expect(
    page.getByRole("heading", { name: "Cinema", exact: true }),
  ).toBeVisible();
  await page.goto("/store/cinema");
  await expect(
    page.getByRole("button", { name: "Movies & screenings" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: film.title })).toBeVisible();
  await page.getByRole("button", { name: "Snacks & drinks" }).click();
  await expect(
    page.getByRole("heading", { name: popcorn.title }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: film.title }),
  ).not.toBeVisible();
});

test("the mobile area heading and Powered by brand occupy separate rows", async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/area/merchandise");

  const heading = page.getByRole("heading", {
    level: 1,
    name: "Merchandise",
  });
  const brand = page.locator(".areaPoweredBy");
  await expect(heading).toBeVisible();
  await expect(brand).toBeVisible();
  await expect(heading).toHaveCSS("font-size", "28px");

  const headingBox = await heading.boundingBox();
  const brandBox = await brand.boundingBox();
  expect(headingBox).not.toBeNull();
  expect(brandBox).not.toBeNull();
  expect(brandBox.y).toBeGreaterThanOrEqual(
    headingBox.y + headingBox.height - 1,
  );
  expect(brandBox.x + brandBox.width).toBeLessThanOrEqual(393);
});

test("Cinema tickets and Food stay separate through navigation and reload", async ({
  page,
}) => {
  await page.goto("/product/1");
  await expect(
    page.getByText(
      "General admission. Snacks and drinks are purchased separately.",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: /Add to cart/ }).click();
  await page.goto("/product/2");
  await page.getByRole("button", { name: /Add to cart/ }).click();
  await page.reload();
  await page.getByRole("button", { name: /Cart \(1 items\)/ }).click();
  const cart = page.getByRole("dialog", { name: /Your cart/ });
  await expect(cart.getByText(popcorn.title)).toBeVisible();
  await expect(cart.getByText(film.title)).not.toBeVisible();
});

test("cinema ticket checkout collects contact details without delivery fields", async ({
  page,
}) => {
  await page.goto("/product/1");
  await page.getByRole("button", { name: /Add to cart/ }).click();
  await page.getByRole("button", { name: /Cart \(1 items\)/ }).click();
  await page.getByRole("button", { name: /Proceed to checkout/i }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Continue|Next/ })
    .click();
  await expect(
    page.getByText("Attendee Details", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel(/Full name/i)).toBeVisible();
  await expect(page.getByLabel(/Street Address/i)).not.toBeVisible();
  await expect(
    page.getByRole("combobox", { name: /Province/ }),
  ).not.toBeVisible();
});
