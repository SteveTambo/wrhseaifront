import { test, expect } from "@playwright/test";
import { PublicKey, Transaction, Keypair } from "@solana/web3.js";
import { scan as scanAccessibility } from "./a11y";

const WALLET = "11111111111111111111111111111111";
const SIGNATURE =
  "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2";
const BLOCKHASH = Keypair.generate().publicKey.toBase58();

function buildUnsignedTransaction() {
  const tx = new Transaction({
    recentBlockhash: Keypair.generate().publicKey.toBase58(),
    feePayer: new PublicKey(WALLET),
  });
  return tx
    .serialize({ requireAllSignatures: false, verifySignatures: false })
    .toString("base64");
}

for (const { loseResponse, scan, paymentMethod } of [
  { loseResponse: false, scan: false, paymentMethod: "USDC" },
  { loseResponse: true, scan: false, paymentMethod: "USDC" },
  { loseResponse: false, scan: true, paymentMethod: "USDC" },
  { loseResponse: false, scan: true, paymentMethod: "HBX" },
]) {
  test(`browse → cart → ${scan ? `scan ${paymentMethod}${paymentMethod === "HBX" ? " after reload" : ""}` : "pay"}${loseResponse ? " with a lost broadcast response" : ""}`, async ({
    page,
  }) => {
    const unexpected = [];
    let recordedOrder = null;
    let sends = 0;
    let scanned = false;
    let intentRequest = null;
    let scanBuilds = 0;
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === "http://127.0.0.1:4173") return route.continue();
      // Fonts, analytics and remote images are irrelevant to this checkout.
      return route.abort();
    });
    await page.routeWebSocket(
      /^wss:\/\/solana-mainnet\.(?:g|streaming)\.alchemy\.com\//,
      (socket) => {
        socket.onMessage((message) => {
          const request = JSON.parse(String(message));
          socket.send(
            JSON.stringify({
              jsonrpc: "2.0",
              id: request.id,
              result: request.method === "signatureSubscribe" ? 1 : true,
            }),
          );
          if (request.method === "signatureSubscribe")
            socket.send(
              JSON.stringify({
                jsonrpc: "2.0",
                method: "signatureNotification",
                params: {
                  subscription: 1,
                  result: { context: { slot: 1 }, value: { err: null } },
                },
              }),
            );
        });
      },
    );
    if (!scan)
      await page.addInitScript((wallet) => {
        const provider = {
          isPhantom: true,
          publicKey: {
            toString: () => wallet,
            toBase58: () => wallet,
            toBuffer: () => new Uint8Array(32),
          },
          async connect() {
            return { publicKey: this.publicKey };
          },
          async signTransaction() {
            return {
              signature: new Uint8Array(64).fill(1),
              serialize: () => new Uint8Array([1, 2, 3]),
            };
          },
        };
        window.phantom = { solana: provider };
      }, WALLET);

    await page.route("**/delivery-locations/ke.json", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          states: [
            {
              isoCode: "30",
              name: "Nairobi County",
              cities: ["Nairobi"],
            },
          ],
        }),
      }),
    );

    await page.route("**/api/**", async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname;
      if (!path.startsWith("/api/")) return route.fallback();
      if (path.endsWith("/account/me"))
        return route.fulfill({ status: 401, json: { message: "Signed out" } });
      if (path.endsWith("/reviews"))
        return route.fulfill({ json: { data: [] } });
      if (
        path.includes("/assistant/") ||
        path.includes("/support/availability")
      )
        return route.fulfill({ json: { available: false, online: false } });
      if (path.endsWith("/orders") && route.request().method() === "POST") {
        recordedOrder = route.request().postDataJSON();
        return route.fulfill({
          json: { data: { id: "order-e2e", collectionCode: "TEST-COLLECT" } },
        });
      }

      if (path.endsWith("/country")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ country_code: "KE" }),
        });
      }

      // Product pages hold Add to cart until the areas list has loaded.
      if (path.endsWith("/areas")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: [] }),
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
            data: [
              {
                id: 7,
                title: "Smoke Test Pass",
                price: 5,
                quantity: 10,
                acceptedPaymentMethods: ["USDC", "HBX"],
              },
            ],
          }),
        });
      }

      if (path.endsWith("/products/7")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              id: 7,
              acceptedPaymentMethods: ["USDC", "HBX"],
              title: "Smoke Test Pass",
              description: "A purchasable E2E fixture.",
              price: 5,
              quantity: 10,
              tenantSlug: "acme",
              categories: [],
            },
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
        intentRequest = route.request().postDataJSON();
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            intentId: "intent-e2e",
            checkoutToken: "checkout-e2e",
            expiresAt: new Date(Date.now() + 900_000).toISOString(),
          }),
        });
      }

      if (path.includes("/payment-intents/")) {
        return route.fulfill({
          json: {
            intentId: "intent-e2e",
            status: scanned ? "completed" : "created",
            expiresAt: new Date(Date.now() + 900_000).toISOString(),
          },
        });
      }

      if (path.includes("/solana-pay/")) {
        scanBuilds += 1;
        expect(route.request().postDataJSON()).toEqual({ account: WALLET });
        scanned = true;
        return route.fulfill({
          json: {
            transaction: buildUnsignedTransaction(),
            message: `Pay with ${paymentMethod}`,
          },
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

      if (path.includes("/register-payment-attempt")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true }),
        });
      }

      if (path.includes("/verify-payment")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true }),
        });
      }

      unexpected.push(`${route.request().method()} ${path}`);
      return route.abort();
    });

    await page.route(
      "https://solana-mainnet.g.alchemy.com/**",
      async (route) => {
        const body = route.request().postDataJSON?.() || {};
        let result = null;
        if (body.method === "sendTransaction") {
          sends += 1;
          if (loseResponse) return route.abort("failed");
          result = SIGNATURE;
        }
        if (body.method === "getLatestBlockhash")
          result = {
            context: { slot: 1 },
            value: { blockhash: BLOCKHASH, lastValidBlockHeight: 100 },
          };
        if (body.method === "getBlockHeight") result = 1;
        if (body.method === "getSignaturesForAddress")
          result = scanned
            ? [
                {
                  signature: SIGNATURE,
                  slot: 1,
                  err: null,
                  memo: null,
                  blockTime: Math.floor(Date.now() / 1000),
                  confirmationStatus: "confirmed",
                },
              ]
            : [];
        if (body.method === "getTransaction")
          result = {
            slot: 1,
            blockTime: Math.floor(Date.now() / 1000),
            meta: {
              err: null,
              fee: 5000,
              preBalances: [100000],
              postBalances: [95000],
              innerInstructions: null,
              logMessages: [],
              preTokenBalances: [],
              postTokenBalances: [],
              rewards: [],
            },
            transaction: {
              signatures: [SIGNATURE],
              message: {
                accountKeys: [WALLET],
                header: {
                  numRequiredSignatures: 1,
                  numReadonlySignedAccounts: 0,
                  numReadonlyUnsignedAccounts: 0,
                },
                instructions: [],
                recentBlockhash: BLOCKHASH,
              },
            },
          };
        if (body.method === "getTokenAccountsByOwner")
          result = { context: { slot: 1 }, value: [] };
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
      },
    );

    await page.goto("/store/acme", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: "Acme Market" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Smoke Test Pass" }),
    ).toBeVisible();
    await scanAccessibility(page, "buyer store product list", {
      include: ".list",
    });

    await page.locator('a[href="/product/7"]').first().click();
    await expect(
      page.getByRole("button", { name: /Add to cart/ }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Add to cart/ }).click();
    await page.getByRole("button", { name: "Dismiss", exact: true }).click();

    const cartButton = page.getByRole("button", {
      name: /Cart \(1 items\)/,
    });
    await expect(cartButton).toBeVisible();
    await cartButton.click();
    if (!scan && !loseResponse) {
      await expect(
        page.getByRole("button", { name: "Close cart" }),
      ).toBeVisible();
      // Snapshots are Windows-specific; behavior assertions run everywhere.
      if (process.platform === "win32") {
        await expect(page).toHaveScreenshot("cart.png", {
          animations: "disabled",
          caret: "hide",
        });
      }
    }

    if (!scan) {
      await page.getByRole("button", { name: "Close cart" }).click();
      await page.getByRole("button", { name: "Connect Wallet" }).click();
      await expect(page.getByText("Phantom")).toBeVisible();
      await page.getByRole("button", { name: /Phantom/ }).click();
      await cartButton.click();
    }
    await page.getByRole("button", { name: /Proceed to checkout/i }).click();
    const checkout = page.getByRole("dialog");
    if (scan) {
      await expect(
        checkout.getByRole("radio", { name: "Scan QR code" }),
      ).toBeChecked();
      if (paymentMethod === "HBX") {
        await checkout.getByRole("combobox", { name: "Pay with" }).click();
        await page.getByRole("option", { name: "$HBX", exact: true }).click();
      }
    }
    await scanAccessibility(page, "checkout payment method", {
      include: ".paymentDialogPaper",
    });
    await checkout.getByRole("button", { name: /Continue|Next/ }).click();

    await expect(page.getByLabel(/Full name/i)).toBeVisible();
    await scanAccessibility(page, "checkout details", {
      include: ".paymentDialogPaper",
    });
    await page.getByLabel(/Full name/i).fill("E2E Buyer");
    const email = page.getByLabel(/Email/i);
    await email.fill(
      !scan && !loseResponse ? "not-an-email" : "e2e@example.com",
    );
    await page.getByLabel(/Phone/i).fill("0712345678");

    await page.getByLabel(/Province|State/i).click();
    await page.getByRole("option", { name: "Nairobi County" }).click();
    await page.getByLabel(/City/i).fill("Nairobi");
    await page.getByRole("option", { name: "Nairobi", exact: true }).click();
    await page.getByLabel(/Street address/i).fill("1 Test Street");
    await page.getByRole("checkbox").check();

    if (!scan && !loseResponse) {
      await checkout.getByRole("button", { name: /Pay & confirm/i }).click();
      await expect(email).toHaveAttribute("aria-invalid", "true");
      await expect(checkout.getByRole("alert")).toBeVisible();
      await scanAccessibility(page, "checkout validation error", {
        include: ".paymentDialogPaper",
      });
      expect(intentRequest).toBeNull();
      await email.fill("e2e@example.com");
    }

    await expect(
      checkout.getByRole("button", {
        name: scan ? /Show payment QR/i : /Pay & confirm/i,
      }),
    ).toBeEnabled();
    await checkout
      .getByRole("button", {
        name: scan ? /Show payment QR/i : /Pay & confirm/i,
      })
      .click();
    if (scan) {
      await expect(checkout.getByRole("img", { name: /QR/ })).toBeVisible();
      await page.screenshot({ path: `test-results/scan-${paymentMethod}.png` });
      expect(intentRequest.walletAddress).toBeUndefined();
      expect(intentRequest.paymentMethod).toBe(paymentMethod);
      if (paymentMethod === "HBX") {
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.getByRole("button", { name: /Cart \(1 items\)/ }).click();
        await expect(page.getByRole("img", { name: /QR/ })).toBeVisible();
      }
      await page.evaluate(
        async ({ account, method }) => {
          const response = await fetch(
            `http://127.0.0.1:1338/api/webthree/solana-pay/intent-e2e?method=${method}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ account }),
            },
          );
          if (!response.ok) throw new Error("Phone payment build failed");
        },
        { account: WALLET, method: paymentMethod },
      );
    }

    await expect(
      page.getByRole("heading", { name: "Payment Successful!" }),
    ).toBeVisible({
      timeout: 30_000,
    });
    await expect
      .poll(() => recordedOrder)
      .toMatchObject({
        checkoutToken: "checkout-e2e",
        txSignature: SIGNATURE,
        externalOrderId: scan ? "intent-e2e" : "order-e2e",
      });
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Close", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Cart (0 items)" }),
    ).toBeVisible();
    expect(sends).toBe(scan ? 0 : 1);
    expect(scanBuilds).toBe(scan ? 1 : 0);
    expect(unexpected).toEqual([]);
  });
}
