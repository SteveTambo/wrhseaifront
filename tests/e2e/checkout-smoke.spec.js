import { test, expect } from "@playwright/test";
import { PublicKey, Transaction, Keypair } from "@solana/web3.js";

const WALLET = "11111111111111111111111111111111";

function buildUnsignedTransaction() {
  const tx = new Transaction({
    recentBlockhash: Keypair.generate().publicKey.toBase58(),
    feePayer: new PublicKey(WALLET),
  });
  return tx
    .serialize({ requireAllSignatures: false, verifySignatures: false })
    .toString("base64");
}

test("browse → cart → pay smoke", async ({ page }) => {
  await page.addInitScript((wallet) => {
    const provider = {
      isPhantom: true,
      publicKey: { toString: () => wallet },
      async connect() {
        return { publicKey: { toString: () => wallet } };
      },
      async signTransaction() {
        return { serialize: () => new Uint8Array([1, 2, 3]) };
      },
    };
    window.phantom = { solana: provider };
  }, WALLET);

  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;

    if (path.endsWith("/country")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ country_code: "KE" }),
      });
    }

    if (path.includes("/stores/acme")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            id: "store-1",
            tenantSlug: "acme",
            name: "Acme Market",
            description: "Smoke-test store",
          },
        }),
      });
    }

    if (path.endsWith("/products")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [{ id: 7, title: "Smoke Test Pass", price: 5, quantity: 10 }],
        }),
      });
    }

    if (path.endsWith("/categories") || path.endsWith("/sub-categories")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [] }),
      });
    }

    if (path.includes("/create-payment-intent")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ intentId: "intent-e2e" }),
      });
    }

    if (path.includes("/check-aml-eligibility")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ eligible: true }),
      });
    }

    if (path.includes("/build-payment-transaction")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          orderId: "order-e2e",
          transaction: buildUnsignedTransaction(),
        }),
      });
    }

    if (path.includes("/verify-payment")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true }),
      });
    }

    return route.continue();
  });

  await page.route("https://api.devnet.solana.com/**", async (route) => {
    const body = route.request().postDataJSON?.() || {};
    let result = null;
    if (body.method === "sendTransaction") result = "e2e-signature";
    if (body.method === "getSignatureStatuses") {
      result = {
        context: { slot: 1 },
        value: [
          {
            confirmationStatus: "confirmed",
            confirmations: 1,
            err: null,
          },
        ],
      };
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ jsonrpc: "2.0", id: body.id ?? 1, result }),
    });
  });

  await page.goto("/store/acme");
  await expect(page.getByRole("heading", { name: "Acme Market" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Smoke Test Pass" })).toBeVisible();

  await page
    .getByRole("heading", { name: "Smoke Test Pass" })
    .click();
  await expect(
    page.getByRole("button", { name: /Add to cart/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Add to cart/ }).click();

  const cartButton = page.getByRole("button", {
    name: /Cart \(1 items\)/,
  });
  await expect(cartButton).toBeVisible();
  await cartButton.click();

  await page.getByRole("button", { name: "Connect Wallet" }).click();
  await expect(page.getByText("Phantom")).toBeVisible();
  await page.getByRole("button", { name: /Phantom/ }).click();

  await page.getByRole("button", { name: /Continue|Next/ }).click();

  await expect(page.getByLabelText(/Full name/i)).toBeVisible();
  await page.getByLabelText(/Full name/i).fill("E2E Buyer");
  await page.getByLabelText(/Email/i).fill("e2e@example.com");
  await page.getByLabelText(/Phone/i).fill("0712345678");

  const province = page.getByLabelText(/Province|State/i);
  await province.selectOption({ index: 1 });
  const city = page.getByLabelText(/City/i);
  await city.selectOption({ index: 1 });
  await page.getByLabelText(/Street address/i).fill("1 Test Street");
  await page.getByRole("checkbox").check();

  await expect(page.getByRole("button", { name: /Pay & confirm/i })).toBeEnabled();
  await page.getByRole("button", { name: /Pay & confirm/i }).click();

  await expect(page.getByText(/Payment/i).last()).toBeVisible({ timeout: 30_000 });
});
