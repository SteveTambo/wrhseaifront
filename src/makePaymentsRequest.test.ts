import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAYMENT_REQUEST_TIMEOUT_MS } from "./lib/paymentRequestTimeout";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  attachRetry: vi.fn(),
  attachNormalizer: vi.fn(),
}));

vi.mock("axios", () => ({ default: { create: mocks.create } }));
vi.mock("./lib/httpRetry", () => ({
  attachIdempotentRetry: mocks.attachRetry,
}));
vi.mock("./lib/apiError", () => ({
  attachApiErrorNormalizer: mocks.attachNormalizer,
}));

describe("makePaymentsRequest", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.create.mockReturnValue({});
    // Stubbed explicitly, like the sibling clients' tests (see
    // createPaymentIntent.test.js, solanaCluster.test.js) do for their own
    // VITE_ vars. Without this the test's expectation only holds when
    // VITE_PAYMENTS_API_URL happens to already be "http://localhost:1338/api"
    // in whatever process runs it — true from the local, git-ignored `.env`,
    // but not guaranteed (and not true) in CI, where that file doesn't exist.
    vi.stubEnv("VITE_PAYMENTS_API_URL", "http://localhost:1338/api");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("creates the payments client with its bounded base configuration", async () => {
    const { makePaymentsRequest } = await import("./makePaymentsRequest");

    expect(makePaymentsRequest).toBe(mocks.create.mock.results[0].value);
    expect(mocks.create).toHaveBeenCalledWith({
      baseURL: "http://localhost:1338/api",
      timeout: PAYMENT_REQUEST_TIMEOUT_MS,
    });
    expect(mocks.attachRetry).toHaveBeenCalledWith(makePaymentsRequest);
    expect(mocks.attachNormalizer).toHaveBeenCalledWith(makePaymentsRequest);
  });
});
