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
  await page.route("**/api/contact", (route) => {
    attempts += 1;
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
  await expect(page.getByText("Successfully joined our mailing list!")).toBeVisible();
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
    return json(route, { jsonrpc: "2.0", id: body.id ?? 1, result: { context: { slot: 1 }, value: [] } });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Connect Wallet" }).click();
  await page.getByRole("button", { name: /Phantom/ }).click();
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("walletAddress")))
    .toBe(WALLET);

  const persisted = await page.evaluate(() =>
    Object.entries(localStorage).filter(([, value]) => String(value).includes("7xKXtg2CW87d97")),
  );
  expect(persisted).toEqual([]);
});
