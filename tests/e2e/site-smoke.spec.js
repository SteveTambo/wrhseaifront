import { test, expect } from "@playwright/test";

// Hermetic like checkout-smoke: every API call is intercepted, so these need
// no backend. They cover the parts of the site a visitor meets first.

const WALLET = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";

function json(route, body, status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === "http://127.0.0.1:4173") return route.continue();
    if (
      ["http://127.0.0.1:1337", "http://127.0.0.1:1338"].includes(url.origin) &&
      url.pathname.startsWith("/api/")
    )
      return json(route, { data: [] });
    return route.abort();
  });
});

// The handlers every page needs so nothing waits on a dead backend.
async function stubCommonApi(page) {
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/country")) return json(route, { country_code: "KE" });
    if (path.endsWith("/areas")) return json(route, { data: [] });
    if (path.endsWith("/account/me") || path.endsWith("/auth/me"))
      return json(route, { message: "Unauthorized" }, 401);
    return route.fallback();
  });
}

test("home page matches its visual baseline", async ({ page }) => {
  await stubCommonApi(page);
  await page.goto("/");
  await expect(page.locator(".home")).toBeVisible();
  // Snapshots are Windows-specific; behavior assertions run everywhere.
  if (process.platform === "win32") {
    await expect(page).toHaveScreenshot("home.png", {
      animations: "disabled",
      caret: "hide",
    });
  }
});

test("the language selector switches the storefront to Brazilian Portuguese", async ({
  page,
}) => {
  await stubCommonApi(page);
  await page.goto("/");
  const selector = page.locator('select[aria-label="Choose language"]:visible');
  await selector.selectOption("pt-BR");
  await expect(page.getByRole("button", { name: "Comprar" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("wrhse-language")))
    .toBe("pt-BR");
  await page.reload();
  await expect(page.getByRole("button", { name: "Comprar" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("combobox", { name: "Selecionar idioma" }),
  ).toBeVisible();
});

test("the assistant finds products from natural wording and links to them", async ({
  page,
}) => {
  await stubCommonApi(page);
  let asked = null;
  await page.route("**/api/assistant/ask", (route) => {
    asked = route.request().postDataJSON();
    return json(route, {
      reply: "Here's what we found:\n• Red Bandana — $12",
      products: [{ id: 10, title: "Red Bandana", price: "12" }],
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Open assistant" }).click();
  const panel = page.getByRole("dialog", { name: "WRHSE assistant" });
  await panel.getByLabel("Your question").fill("I am looking for bandanas");
  await panel.getByRole("button", { name: "Send" }).click();

  // The conversation is a live region, so replies are announced.
  const log = panel.getByRole("log", { name: "Conversation" });
  await expect(log).toHaveAttribute("aria-live", "polite");
  const link = log.getByRole("link", { name: /Red Bandana/ });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "/product/10");
  expect(asked.message).toBe("I am looking for bandanas");
});

test("a signed-out visitor is sent to /login from a protected page", async ({
  page,
}) => {
  await stubCommonApi(page);
  await page.goto("/account/store");
  await expect(page).toHaveURL(/\/login/);
});

test("the mailing-list form reports the real result", async ({ page }) => {
  await stubCommonApi(page);
  let attempts = 0;
  await page.route("**/api/newsletter", (route) => {
    attempts += 1;
    expect(route.request().postDataJSON()).toMatchObject({
      email: "fan@example.com",
      source: "mailing-list-form",
      consent: true,
    });
    return attempts === 1
      ? json(route, { message: "Enter a valid email address" }, 400)
      : json(route, { message: "Thanks" });
  });

  await page.goto("/");
  const email = page.getByPlaceholder("Enter your e-mail...");
  await email.fill("fan@example.com");
  await page.getByRole("button", { name: "JOIN US" }).click();
  await expect(page.getByText("Enter a valid email address")).toBeVisible();
  await expect(page.getByText("Successfully joined")).toHaveCount(0);

  await page.getByRole("button", { name: "JOIN US" }).click();
  await expect(
    page.getByText("Successfully joined our mailing list!"),
  ).toBeVisible();
  expect(attempts).toBe(2);
});

test("the wallet address is kept for the tab only, never in localStorage", async ({
  page,
}) => {
  await stubCommonApi(page);
  await page.addInitScript((wallet) => {
    window.phantom = {
      solana: {
        isPhantom: true,
        publicKey: { toString: () => wallet },
        async connect() {
          return { publicKey: { toString: () => wallet } };
        },
        async disconnect() {},
        on() {},
        off() {},
      },
    };
  }, WALLET);
  // The balance lookup is not what is under test.
  await page.route("https://solana-mainnet.g.alchemy.com/**", (route) => {
    const body = route.request().postDataJSON?.() || {};
    return json(route, {
      jsonrpc: "2.0",
      id: body.id ?? 1,
      result: { context: { slot: 1 }, value: [] },
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Connect Wallet" }).click();
  await expect(page.getByRole("button", { name: /Phantom/ })).toBeVisible();
  if (process.platform === "win32") {
    await expect(page).toHaveScreenshot("wallet-picker.png", {
      animations: "disabled",
      caret: "hide",
    });
  }
  await page.getByRole("button", { name: /Phantom/ }).click();
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("walletAddress")))
    .toBe(WALLET);

  const persisted = await page.evaluate(() =>
    Object.entries(localStorage).filter(([, value]) =>
      String(value).includes("7xKXtg2CW87d97"),
    ),
  );
  expect(persisted).toEqual([]);
});

test("a signed-in merchant stays signed in across a reload", async ({
  page,
}) => {
  const user = { id: "u1", username: "merchant", email: "m@example.com" };
  // The API host only: "**/api/**" would also catch Vite's /src/api/*.ts.
  await page.route("http://127.0.0.1:1337/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/country")) return json(route, { country_code: "KE" });
    if (path.endsWith("/areas")) return json(route, { data: [] });
    if (path.endsWith("/auth/login"))
      return json(route, { message: "Code sent" });
    if (path.endsWith("/auth/verify-login")) return json(route, user);
    if (path.endsWith("/account/me")) return json(route, user);
    return json(route, { data: [] });
  });

  // Sign in through the real form, so whatever the app itself persists is
  // what the reload sees (seeding storage by hand would bypass the bug).
  await page.goto("/login");
  await page.getByLabel(/Username or email/).fill("merchant");
  await page.locator('input[type="password"]').fill("password1");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByLabel(/6-digit code/).fill("123456");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page).toHaveURL(/\/account\/payments/);

  await page.reload();
  // A redirect to /login happens after hydration, so wait for it to settle.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1000);
  await expect(page).toHaveURL(/\/account\/payments/);
});
