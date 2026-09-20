import { beforeEach, describe, expect, it, vi } from "vitest";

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
  });

  it("creates the payments client with its bounded base configuration", async () => {
    const { makePaymentsRequest } = await import("./makePaymentsRequest");

    expect(makePaymentsRequest).toBe(mocks.create.mock.results[0].value);
    expect(mocks.create).toHaveBeenCalledWith({
      baseURL: "http://localhost:1338/api",
      timeout: 20000,
    });
    expect(mocks.attachRetry).toHaveBeenCalledWith(
      makePaymentsRequest,
    );
    expect(mocks.attachNormalizer).toHaveBeenCalledWith(
      makePaymentsRequest,
    );
  });
});