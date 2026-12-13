import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CreatePaymentIntentInput } from "./createPaymentIntent";
import { PAYMENT_REQUEST_TIMEOUT_MS } from "./lib/paymentRequestTimeout";

// The module builds its axios instance at import time, so the fake client has
// to exist before the import below — hence vi.hoisted.
const { post, create, interceptorUse } = vi.hoisted(() => {
  const post = vi.fn();
  const interceptorUse = vi.fn();
  return {
    post,
    interceptorUse,
    create: vi.fn(() => ({
      post,
      interceptors: { response: { use: interceptorUse } },
    })),
  };
});

vi.mock("axios", () => ({ default: { create } }));

import { createPaymentIntent } from "./createPaymentIntent";

const URL = "https://api.wrhse.top/api/webthree/create-payment-intent";
const ORDER: CreatePaymentIntentInput = {
  customer: { email: "b@example.com" },
  lineItems: [{ productId: 1 }],
  idempotencyKey: "k-1",
};

type IntentFixture = {
  intentId: string;
  breakdown?: Record<string, unknown>;
  [key: string]: unknown;
};

const ok = (overrides: Partial<IntentFixture> = {}): IntentFixture => ({
  intentId: "pi_123",
  breakdown: {
    netAmount: 10,
    vatAmount: 1.6,
    transactionFee: 0.4,
    total: 12,
    currency: "USDC",
    supplierAmounts: [{ supplierWallet: "So1...", amount: 10 }],
  },
  ...overrides,
});

const malformedResponses: Array<[string, unknown, RegExp]> = [
  ["a proxy's HTML error page", "<html>502</html>", /was not an object/],
  [
    "an error envelope served with 200",
    { error: { code: "NOPE" } },
    /intentId was missing/,
  ],
  ["a blank intentId", { intentId: "   " }, /intentId was missing/],
];

describe("createPaymentIntent", () => {
  beforeEach(() => {
    // Only `post` varies per test. Not clearAllMocks(): `create` and the
    // interceptor are called once at import, and clearing them would erase the
    // very record the timeout test below asserts on.
    post.mockReset();
    vi.stubEnv("VITE_CREATE_INTENT_URL", URL);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // Regression guard: this call used bare `axios.post`, with no timeout, while
  // both sibling clients set one. It is the first request checkout makes.
  it("posts through an instance with a bounded timeout, not bare axios", () => {
    expect(create).toHaveBeenCalledWith({
      timeout: PAYMENT_REQUEST_TIMEOUT_MS,
      withCredentials: true,
      idempotent: true,
    });
    expect(interceptorUse).toHaveBeenCalledTimes(2);
  });

  it("sends the order and returns the intent", async () => {
    post.mockResolvedValue({ data: ok() });

    await expect(createPaymentIntent(ORDER)).resolves.toEqual(ok());
    expect(post).toHaveBeenCalledWith(URL, {
      checkoutProtocol: 1,
      customer: ORDER.customer,
      lineItems: ORDER.lineItems,
      paymentMethod: "USDC",
      merchantReference: undefined,
      idempotencyKey: "k-1",
    });
  });

  // The API accepts shoe sizes in any display system (the cart keeps what the
  // buyer picked), so neither the request nor the echoed line items may be
  // limited to apparel sizes.
  it.each(["M", "EU 42", "UK 8", "US 8.5", "26.5 cm"])(
    "accepts the cart size %s on a line item",
    async (size) => {
      const lineItems = [{ productId: 1, size, quantity: 1 }];
      post.mockResolvedValue({ data: ok({ lineItems }) });

      await expect(
        createPaymentIntent({ ...ORDER, lineItems }),
      ).resolves.toMatchObject({ lineItems });
    },
  );

  it("explains itself when VITE_CREATE_INTENT_URL is not configured", async () => {
    vi.stubEnv("VITE_CREATE_INTENT_URL", "");

    await expect(createPaymentIntent(ORDER)).rejects.toThrow(
      /VITE_CREATE_INTENT_URL is not set/,
    );
    expect(post).not.toHaveBeenCalled();
  });

  // intentId is the bearer credential for every later call, so a blank one has
  // to fail here rather than three requests later as an opaque 404.
  it.each(malformedResponses)("rejects %s", async (_label, data, expected) => {
    post.mockResolvedValue({ data });

    await expect(createPaymentIntent(ORDER)).rejects.toThrow(expected);
  });

  // The donation branch sends a different line-item shape; requiring a
  // breakdown would fail it for a field nothing in this client reads.
  it("accepts an intent with no breakdown at all", async () => {
    post.mockResolvedValue({ data: { intentId: "pi_123" } });

    await expect(createPaymentIntent(ORDER)).resolves.toEqual({
      intentId: "pi_123",
    });
  });

  it("rejects a breakdown whose amounts are not finite numbers", async () => {
    post.mockResolvedValue({ data: ok({ breakdown: { total: "12.00" } }) });

    await expect(createPaymentIntent(ORDER)).rejects.toThrow(
      /breakdown\.total was not a finite number/,
    );
  });

  it("passes unknown fields straight through instead of stripping them", async () => {
    const withExtras = ok({
      expiresAt: "2026-01-01T00:00:00Z",
      tenantSlug: "habix-technoogies",
    });
    const breakdown = withExtras.breakdown;
    if (breakdown) {
      breakdown.settlementNote = "added by a later API version";
    }
    post.mockResolvedValue({ data: withExtras });

    const intent = await createPaymentIntent(ORDER);
    expect(intent.tenantSlug).toBe("habix-technoogies");
    expect(intent.breakdown?.settlementNote).toBe(
      "added by a later API version",
    );
  });
});
