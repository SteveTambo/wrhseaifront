// @ts-nocheck
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  delete: vi.fn(),
}));
vi.mock("../makeRequest", () => ({ makeRequest: mocks }));
vi.mock("./httpClient", () => ({ http: mocks }));

import { sendContactMessage } from "./contactApi";
import { reportTarget } from "./reportApi";
import {
  createMerchantConversation,
  createMerchantConversationForUser,
  deleteMerchantConversation,
  fetchMerchantConversation,
  fetchMerchantConversations,
  sendMerchantMessage,
} from "./merchantMessageApi";
import { fetchAnalyticsSummary } from "./storeAnalyticsApi";

beforeEach(() => vi.resetAllMocks());

describe("contact and report", () => {
  it("posts a contact message with its idempotency key", async () => {
    mocks.post.mockResolvedValue({ data: { message: "sent" } });
    await expect(
      sendContactMessage({
        name: "A",
        email: "a@b.co",
        message: "hi",
        idempotencyKey: "k1234567",
        extra: "dropped",
      }),
    ).resolves.toEqual({ message: "sent" });
    expect(mocks.post).toHaveBeenCalledWith("/contact", {
      name: "A",
      email: "a@b.co",
      message: "hi",
      idempotencyKey: "k1234567",
    });
  });

  it("reports a target", async () => {
    mocks.post.mockResolvedValue({ data: { message: "ok" } });
    await reportTarget({ targetType: "STORE", targetId: 3, reason: "spam" });
    expect(mocks.post).toHaveBeenCalledWith("/reports", {
      targetType: "STORE",
      targetId: 3,
      reason: "spam",
    });
  });
});

describe("merchant messages", () => {
  it("pages conversations with defaults", async () => {
    mocks.get.mockResolvedValue({ data: { conversations: [] } });
    await fetchMerchantConversations();
    expect(mocks.get).toHaveBeenCalledWith("/merchant-messages/conversations", {
      params: { page: 1, pageSize: 10 },
    });
  });

  it("opens a conversation by store or by username and unwraps it", async () => {
    mocks.post.mockResolvedValue({ data: { conversation: { id: 1 } } });
    await expect(createMerchantConversation(9)).resolves.toEqual({ id: 1 });
    expect(mocks.post).toHaveBeenLastCalledWith(
      "/merchant-messages/conversations",
      { storeId: 9 },
    );
    await createMerchantConversationForUser("ann");
    expect(mocks.post).toHaveBeenLastCalledWith(
      "/merchant-messages/conversations",
      { username: "ann" },
    );
  });

  it("reads and deletes one conversation", async () => {
    mocks.get.mockResolvedValue({ data: { conversation: { id: 2 } } });
    await expect(fetchMerchantConversation(2)).resolves.toEqual({ id: 2 });
    mocks.delete.mockResolvedValue({});
    await deleteMerchantConversation(2);
    expect(mocks.delete).toHaveBeenCalledWith(
      "/merchant-messages/conversations/2",
    );
  });

  it("gives every sent message its own client id so a retry can be de-duplicated", async () => {
    mocks.post.mockResolvedValue({ data: { message: { id: 5 } } });
    await expect(sendMerchantMessage(2, "hello")).resolves.toEqual({ id: 5 });
    await sendMerchantMessage(2, "hello");
    const [a, b] = mocks.post.mock.calls.map((call) => call[1].clientId);
    expect(a).toEqual(expect.any(String));
    expect(a).not.toBe(b);
    expect(mocks.post.mock.calls[0][0]).toBe(
      "/merchant-messages/conversations/2/messages",
    );
  });
});

describe("analytics", () => {
  it("requests a window and scope with the account cookie", async () => {
    const summary = {
      range: { days: 7, from: "2026-10-10", to: "2026-10-16" },
      summary: {
        sales: 0,
        grossSales: 0,
        refunds: 0,
        netSales: 0,
        refundedOrders: 0,
        orders: 0,
        units: 0,
      },
      comparison: { days: 7, previous: { sales: 0, orders: 0, units: 0 } },
      areas: [],
      products: [],
      timeline: [],
      donations: { amount: 0, count: 0, average: 0 },
      payments: [],
      events: [],
    };
    mocks.get.mockResolvedValue({ data: { data: summary } });
    await expect(fetchAnalyticsSummary(7, "LOCAL")).resolves.toEqual({
      ...summary,
    });
    expect(mocks.get).toHaveBeenCalledWith("/analytics/summary", {
      withCredentials: true,
      params: { days: 7, scope: "LOCAL" },
    });
  });
});
