import { beforeEach, describe, expect, it, vi } from "vitest";

const { fetchMyOrders, fetchMyTickets } = vi.hoisted(() => ({
  fetchMyOrders: vi.fn(),
  fetchMyTickets: vi.fn(),
}));

vi.mock("./storeApi", () => ({ fetchMyOrders, fetchMyTickets }));
vi.mock("../makeRequest", () => ({
  makeRequest: { post: vi.fn() },
}));

import { answerTodayMerchantMetric } from "./assistantApi";

describe("answerTodayMerchantMetric", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not page through merchant histories to calculate metrics in the client", async () => {
    await expect(
      answerTodayMerchantMetric("How many orders were collected today?"),
    ).resolves.toBeNull();
    await expect(
      answerTodayMerchantMetric("How many tickets have been scanned today?"),
    ).resolves.toBeNull();
    expect(fetchMyOrders).not.toHaveBeenCalled();
    expect(fetchMyTickets).not.toHaveBeenCalled();
  });
});
