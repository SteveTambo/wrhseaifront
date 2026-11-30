import { test, expect } from "@playwright/test";
import { scan as scanAccessibility } from "./a11y";

const areas = [
  { id: 1, slug: "events", name: "Events" },
  { id: 2, slug: "fashion", name: "Fashion" },
];
const store = {
  id: 1,
  tenantSlug: "shop",
  name: "Test Shop",
  status: "APPROVED",
  isPublic: false,
  shippingScope: "GLOBAL",
  shareToken: "private-token",
  areas,
};

async function signIn(page) {
  await page.route("http://127.0.0.1:1337/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    let body = { data: [] };
    if (path.endsWith("/country")) body = { country_code: "KE" };
    else if (path.endsWith("/areas")) body = { data: areas };
    else if (path.endsWith("/auth/login")) body = { message: "Code sent" };
    else if (
      path.endsWith("/auth/verify-login") ||
      path.endsWith("/account/me")
    )
      body = { id: "owner-1", username: "Owner", email: "owner@example.com" };
    else if (path.endsWith("/tenant-payment-config/my-key"))
      body = { hasKey: true, tenantSlug: "shop" };
    else if (path.endsWith("/stores/me/mine")) body = { data: store };
    // Merchants read their own categories from /categories/mine; without any,
    // the store editor shows the onboarding wizard instead of its tabs.
    else if (path.endsWith("/categories") || path.endsWith("/categories/mine"))
      body = {
        data: [
          {
            id: 1,
            title:
              "A deliberately long category title that must wrap on a narrow phone",
            areaId: 1,
          },
        ],
      };
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.goto("/login");
  await page.getByLabel(/Username or email/).fill("Owner");
  await page.locator('input[type="password"]').fill("password1");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.getByLabel(/6-digit code/).fill("123456");
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page).toHaveURL(/\/account\/payments/);
  await page.waitForFunction(() =>
    localStorage.getItem("persist:root")?.includes("owner-1"),
  );
}

async function fitsViewport(locator, width) {
  for (const element of await locator.all()) {
    const box = await element.boundingBox();
    if (box) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
    }
  }
}

for (const width of [320, 375, 1280, 1440]) {
  test(`store editors preserve visible tabs, brand accents and usable controls at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await signIn(page);
    await page.goto("/account/store/profile");
    await expect(page).toHaveURL(/\/account\/store\/profile$/);
    const details = page.getByRole("tabpanel", { name: "Store details" });
    // The first lazy merchant-route transform and data load can take longer on
    // a cold Vite server, so wait for the actual editor panel to render.
    await expect(details).toBeVisible({ timeout: 20_000 });
    if (width === 375) {
      await scanAccessibility(page, "merchant store details", {
        include: ".storeProfileEditor",
      });
    }
    // Snapshots are Windows-specific; behavior assertions run everywhere.
    if (width === 1280 && process.platform === "win32") {
      await expect(page).toHaveScreenshot("store-editor.png", {
        animations: "disabled",
        caret: "hide",
      });
    }
    await page.getByLabel(/Store name/).fill("Draft name");
    const save = page.getByRole("button", { name: "Save changes" });
    await expect(save).toHaveCSS("background-color", "rgb(217, 45, 45)");
    // Desktop mouse layouts intentionally use a 70% rem scale; touch layouts
    // keep the 16px root and therefore still require a physical 44px target.
    const rootScale = await page.evaluate(
      () =>
        parseFloat(getComputedStyle(document.documentElement).fontSize) / 16,
    );
    expect((await save.boundingBox()).height).toBeGreaterThanOrEqual(
      44 * rootScale,
    );
    await expect(
      page.getByRole("button", { name: "Copy", exact: true }),
    ).toBeVisible();
    await fitsViewport(
      page.locator(
        ".storeProfileEditor .storeProfileCard, .storeProfileShareActions button",
      ),
      width,
    );
    await page.getByRole("button", { name: "QR code", exact: true }).click();
    const qrDialog = page.getByRole("dialog", {
      name: "Private store QR code",
    });
    await expect(
      qrDialog.getByRole("img", {
        name: "QR code for your private store link",
      }),
    ).toBeVisible();
    await qrDialog
      .getByRole("button", { name: "Close", exact: true })
      .last()
      .click();
    await expect(qrDialog).toHaveCount(0);
    await page.getByRole("tab", { name: "Areas", exact: true }).click();
    await expect(
      page.getByRole("tab", { name: "Areas", exact: true }),
    ).toHaveAttribute("aria-selected", "true");
    await expect(details).toHaveCount(0);
    await expect(page.getByRole("tabpanel", { name: "Areas" })).toBeVisible();
    await expect(
      page.getByRole("combobox", { name: "Shipping", exact: true }),
    ).toHaveCount(0);
    await fitsViewport(
      page.locator(".storeProfileAreas .storeProfileCard"),
      width,
    );
    await page.getByRole("tab", { name: "Store details" }).click();
    await expect(page.getByLabel(/Store name/)).toHaveValue("Draft name");
    await page.goto("/account/store/categories");
    await expect(
      page.getByRole("heading", { name: "Events", exact: true }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole("heading", { name: "Add a category", exact: true }),
    ).toBeVisible({ timeout: 20_000 });
    if (width === 375) {
      await scanAccessibility(page, "merchant category editor", {
        include: ".storeCategoryEditor",
      });
    }
    await fitsViewport(
      page.locator(
        ".storeCategoryEditor .storeCategoryComposer, .storeCategoryEditor li, .storeCategoryEditor input, .storeCategoryEditor select",
      ),
      width,
    );
    const collection = await page
      .locator(".storeCategoryCollection")
      .first()
      .boundingBox();
    const composer = await page
      .locator(".storeCategoryComposer")
      .first()
      .boundingBox();
    if (width < 800)
      expect(composer.y).toBeGreaterThanOrEqual(
        collection.y + collection.height,
      );
    else expect(composer.x).toBeGreaterThan(collection.x);
    for (const badge of await page.locator(".storeEditorGraphic").all())
      await expect(badge).toHaveAttribute("aria-hidden", "true");

    await page.goto("/account/store/products/new");
    await expect(
      page.getByRole("heading", { name: /add product/i }),
    ).toBeVisible({ timeout: 20_000 });
    if (width === 375) {
      await scanAccessibility(page, "merchant product editor", {
        include: ".productFormPage",
      });
    }
  });
}
