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

  it("counts only delivered orders from today", async () => {
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    fetchMyOrders.mockResolvedValue({
      totalCount: 2,
      orders: [
        { deliveredAt: now.toISOString() },
        { deliveredAt: yesterday.toISOString() },
      ],
    });

    await expect(
      answerTodayMerchantMetric("How many orders were collected today?"),
    ).resolves.toEqual({ reply: "1 order collected today." });
    expect(fetchMyOrders).toHaveBeenCalledWith({
      status: "DELIVERED",
      page: 1,
      pageSize: 100,
    });
  });

  it("counts redeemed tickets and ignores unsupported questions", async () => {
    const now = new Date();
    fetchMyTickets.mockResolvedValue({
      totalCount: 1,
      tickets: [{ redeemedAt: now.toISOString() }],
    });

    await expect(
      answerTodayMerchantMetric("How many tickets have been scanned today?"),
    ).resolves.toEqual({ reply: "1 ticket scanned today." });
    await expect(
      answerTodayMerchantMetric("What payment methods do you accept?"),
    ).resolves.toBeNull();
  });
});
