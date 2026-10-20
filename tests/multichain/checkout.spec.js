import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { Contract, JsonRpcProvider } from "ethers";

const fixture = JSON.parse(
  readFileSync(
    new URL("../../.local/multichain/fixture.json", import.meta.url),
    "utf8",
  ),
);
const api = "http://localhost:1337/api";
const headers = { Origin: "http://localhost:5173" };

// Merchandise pays on the "Base" local chain and the ticket on the "Polygon" one,
// so a single merchant address is proven on both.
const BASE = { id: 31337, port: 8545, name: /^Base \(local test\)/ };
const POLYGON = { id: 31338, port: 8546, name: /^Polygon \(local test\)/ };

// Other networks are offered to a buyer whose connected wallet is Phantom, so the tests connect
// a stand-in Phantom (its Solana side only; the EVM side is the local test account).
async function connectPhantom(page, wallet = "phantom") {
  await page.addInitScript((id) => {
    const key = {
      toString: () => "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
    };
    const provider = {
      isPhantom: id === "phantom",
      isSolflare: id === "solflare",
      publicKey: key,
      connect: async () => ({ publicKey: key }),
      disconnect: async () => {},
      on() {},
      off() {},
      removeListener() {},
      signTransaction: async (t) => t,
    };
    if (id === "phantom") window.phantom = { solana: provider };
    else window.solflare = provider;
    localStorage.setItem("walletProviderId", id);
  }, wallet);
}

for (const ticket of [false, true]) {
  const chain = ticket ? POLYGON : BASE;
  test(`real USDC checkout on ${ticket ? "Polygon" : "Base"}: ${ticket ? "ticket admission" : "merchandise collection after a lost payment response"}`, async ({
    page,
    request,
  }) => {
    const product = fixture.products.find(
      (item) => Boolean(item.eventStage) === ticket,
    );
    let intent,
      order,
      broadcasts = 0;
    await page.route("**/api/country", (route) =>
      route.fulfill({ json: { country_code: "KE" } }),
    );
    // Exercise actual blockchain broadcast, then lose only the FIRST transfer's response to
    // the wallet. The engine must see that leg on chain, so the resumed payment sends only
    // the remaining transfers and never pays a leg twice.
    let lost = false;
    await page.route(`http://127.0.0.1:${chain.port}/`, async (route) => {
      const body = route.request().postDataJSON();
      if (body.method === "eth_sendTransaction") {
        const isPayment =
          intent &&
          body.params[0].to.toLowerCase() ===
            intent.tokenIdentifier.toLowerCase();
        if (isPayment) broadcasts++;
        if (isPayment && !ticket && !lost) {
          lost = true;
          await route.fetch();
          await route.abort("failed");
          return;
        }
      }
      await route.continue();
    });
    page.on("response", async (response) => {
      if (response.url().endsWith("/create-payment-intent") && response.ok())
        intent = await response.json();
      if (response.url().endsWith("/api/orders") && response.ok())
        order = await response.json();
    });
    await connectPhantom(page);
    await page.goto(`/product/${product.id}`);
    await page.getByRole("button", { name: /Add to cart/ }).click();
    await page.getByRole("button", { name: "Dismiss", exact: true }).click();
    await page.getByRole("button", { name: /Cart \(1 items\)/ }).click();
    await page.getByRole("button", { name: /Proceed to checkout/i }).click();
    const checkout = page.getByRole("dialog");
    await checkout.getByRole("combobox", { name: "Payment network" }).click();
    await page.getByRole("option", { name: chain.name }).click();
    await checkout
      .getByRole("button", {
        name: /^(Re)?connect (wallet|Local test account)$/i,
      })
      .click();
    await checkout.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByLabel(/Full name/i).fill("Local USDC Buyer");
    await page.getByLabel(/Email/i).fill("local-buyer@example.invalid");
    await page.getByLabel(/Phone/i).fill("0712345678");
    await page.getByLabel(/Province|State/i).click();
    await page
      .getByRole("option", { name: "Nairobi City", exact: true })
      .click();
    await page.getByLabel(/City/i).fill("Nairobi");
    await page.getByRole("option", { name: "Nairobi", exact: true }).click();
    await page.getByLabel(/Street address/i).fill("1 Local Test Street");
    await checkout.getByRole("checkbox").check();
    await checkout.getByRole("button", { name: /Pay & confirm/i }).click();
    if (!ticket) {
      await expect.poll(() => broadcasts).toBe(1);
      await page.reload();
      // Resume: the saved checkout is picked up, and only the unpaid legs are sent.
      await page.getByRole("button", { name: /Cart \(1 items\)/ }).click();
      await page.getByRole("button", { name: /Proceed to checkout/i }).click();
      await checkout
        .getByRole("button", {
          name: /^(Re)?[Cc]onnect (wallet|Local test account)$/,
        })
        .click();
      await checkout.getByRole("button", { name: "Next", exact: true }).click();
      await checkout.getByRole("checkbox").check();
      await checkout.getByRole("button", { name: /Pay & confirm/i }).click();
    }
    await expect(
      page.getByRole("heading", { name: "Payment Successful!" }),
    ).toBeVisible({ timeout: 60000 });
    // One broadcast per settlement transfer, none repeated.
    expect(broadcasts).toBe(intent.transfers.length);
    expect(intent.chain).toBe(`evm:${chain.id}`);
    expect(intent.breakdown.currency).toBe("USDC");
    await expect.poll(() => order).toBeTruthy();
    expect(
      await page.evaluate(() =>
        localStorage.getItem("wrhse.multichain.checkout"),
      ),
    ).toBeNull();
    const createBody = {
      checkoutToken: intent.checkoutToken,
      externalOrderId: intent.intentId,
      productIds: intent.catalogItems.map((item) => item.productId),
      items: intent.catalogItems,
      paymentMethod: "USDC",
    };
    const repeat = await request.post(`${api}/orders`, {
      data: createBody,
      headers,
    });
    expect(repeat.ok()).toBeTruthy();
    const sameOrder = await repeat.json();
    expect(sameOrder.data.id).toBe(order.data.id);
    await request.get(`${api}/local/session?json=true`);
    if (ticket) {
      expect(order.data.tickets).toHaveLength(1);
      const code = order.data.tickets[0].code;
      const scanId = randomUUID();
      const url = `${api}/tickets/${code}/redeem`;
      expect(
        (await request.post(url, { data: { scanId }, headers })).ok(),
      ).toBeTruthy();
      expect(
        (await request.post(url, { data: { scanId }, headers })).ok(),
      ).toBeTruthy();
      expect(
        (
          await request.post(url, { data: { scanId: randomUUID() }, headers })
        ).status(),
      ).toBe(409);
      const download = page.waitForEvent("download");
      await checkout
        .getByRole("button", { name: "Download ticket", exact: true })
        .click();
      expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
    } else {
      expect(order.data.collectionCode).toBeTruthy();
      const scanId = randomUUID(),
        url = `${api}/orders/collect/${order.data.collectionCode}`;
      expect(
        (await request.post(url, { data: { scanId }, headers })).ok(),
      ).toBeTruthy();
      expect(
        (await request.post(url, { data: { scanId }, headers })).ok(),
      ).toBeTruthy();
      expect(
        (
          await request.post(url, { data: { scanId: randomUUID() }, headers })
        ).status(),
      ).toBe(409);
    }
    await page.screenshot({ path: test.info().outputPath("checkout.png") });
  });
}

test("server settlement feed fulfills a paid ticket after the browser disappears", async ({
  request,
}) => {
  const provider = new JsonRpcProvider("http://127.0.0.1:8545", undefined, {
    cacheTimeout: -1,
  });
  try {
    const signer = await provider.getSigner(0);
    const product = fixture.products.find((item) => item.eventStage);
    const creation = await request.post(
      `${api}/webthree/create-payment-intent`,
      {
        headers,
        data: {
          checkoutProtocol: 1,
          idempotencyKey: randomUUID(),
          paymentChain: "evm:31337",
          paymentMethod: "USDC",
          walletAddress: await signer.getAddress(),
          lineItems: [{ productId: product.id, quantity: 1 }],
          customer: {
            name: "Disconnected Buyer",
            email: "recovery@example.invalid",
            phone: "0712345678",
            country: "KE",
            province: "30",
            city: "Nairobi",
            address: "1 Test Street",
          },
        },
      },
    );
    expect(creation.ok()).toBeTruthy();
    const intent = await creation.json();
    const fields = {
      checkoutToken: intent.checkoutToken,
      externalOrderId: intent.intentId,
      productIds: intent.catalogItems.map((item) => item.productId),
      paymentMethod: "USDC",
      items: intent.catalogItems,
    };
    const unpaid = await request.post(`${api}/orders`, {
      headers,
      data: fields,
    });
    expect(unpaid.status()).toBe(402);
    const token = new Contract(
      intent.tokenIdentifier,
      ["function transfer(address,uint256) returns(bool)"],
      signer,
    );
    for (const leg of intent.transfers)
      await (await token.transfer(leg.to, BigInt(leg.amountUnits))).wait();
    // No status, verify or order-create request follows payment. The event feed alone must fulfill it.
    await request.get(`${api}/local/session?json=true`);
    let recovered;
    await expect
      .poll(
        async () => {
          const listing = await request.get(`${api}/orders`, { headers });
          expect(listing.ok()).toBeTruthy();
          recovered = (await listing.json()).data.find(
            (order) => order.externalOrderId === intent.intentId,
          );
          return recovered?.paymentChain;
        },
        { timeout: 30000 },
      )
      .toBe("evm:31337");
    expect(recovered.paymentMethod).toBe("USDC");
    const retry = await request.post(`${api}/orders`, {
      headers,
      data: fields,
    });
    expect((await retry.json()).data.tickets).toHaveLength(1);
  } finally {
    provider.destroy();
  }
});

for (const [wallet, offered] of [
  ["phantom", true],
  ["solflare", false],
]) {
  test(`${wallet} buyers ${offered ? "can" : "cannot"} choose a payment network at checkout`, async ({
    page,
  }) => {
    const product = fixture.products.find((item) => !item.eventStage);
    await page.route("**/api/country", (route) =>
      route.fulfill({ json: { country_code: "KE" } }),
    );
    await connectPhantom(page, wallet);
    await page.goto(`/product/${product.id}`);
    await page.getByRole("button", { name: /Add to cart/ }).click();
    await page.getByRole("button", { name: "Dismiss", exact: true }).click();
    await page.getByRole("button", { name: /Cart \(1 items\)/ }).click();
    await page.getByRole("button", { name: /Proceed to checkout/i }).click();
    const checkout = page.getByRole("dialog");
    await expect(
      checkout.getByRole("button", { name: "Next", exact: true }),
    ).toBeVisible();
    await expect(
      checkout.getByRole("combobox", { name: "Payment network" }),
    ).toHaveCount(offered ? 1 : 0);
    if (offered) {
      // Solana stays the default, and an EVM network carries USDC only.
      await expect(
        checkout.getByText("Solana", { exact: true }).first(),
      ).toBeVisible();
      await checkout.getByRole("combobox", { name: "Payment network" }).click();
      await page.getByRole("option", { name: BASE.name }).click();
      await expect(checkout.getByText(/HBX/)).toHaveCount(0);
    }
  });
}
