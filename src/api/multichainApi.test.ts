import { beforeEach, describe, expect, it, vi } from "vitest";
import { config } from "../config";
import { PAYMENT_REQUEST_TIMEOUT_MS } from "../lib/paymentRequestTimeout";

const mocks = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock("./httpClient", () => ({
  http: { post: mocks.post },
}));

import { getEvmCheckoutStatus } from "./multichainApi";

describe("getEvmCheckoutStatus", () => {
  beforeEach(() => {
    mocks.post.mockReset();
    mocks.post.mockResolvedValue({
      data: {
        intentId: "evm:5042002:test",
        chain: "evm:5042002",
        status: "pending",
        success: false,
        safeToReplace: false,
        signature: null,
        walletAddress: "0x1111111111111111111111111111111111111111",
      },
    });
  });

  it("uses the public API base for the checkout-status request", async () => {
    await getEvmCheckoutStatus({
      checkoutToken: "checkout-token",
      catalogItems: [],
    } as never);

    expect(mocks.post).toHaveBeenCalledWith(
      "/webthree/evm/status",
      {
        checkoutToken: "checkout-token",
        items: [],
      },
      {
        baseURL: config.publicApiUrl,
        timeout: PAYMENT_REQUEST_TIMEOUT_MS,
        idempotent: true,
      },
    );
  });
});
