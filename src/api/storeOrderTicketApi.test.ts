import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  put: vi.fn(),
}));
vi.mock("./httpClient", () => ({ http: mocks }));
vi.mock("../makeRequest", () => ({ makeRequest: mocks }));

import {
  archiveDeliveredOrders,
  collectOrder,
  fetchMyOrders,
  recordOrder,
  restoreArchivedOrders,
} from "./storeOrderApi";
import {
  archiveUnusedTickets,
  archiveUsedTickets,
  fetchMyTickets,
  fetchTicketAdmitters,
  fetchTicketByCode,
  fetchTicketEvents,
  fetchTicketHistory,
  markTicketAdmitted,
  redeemTicket,
  unredeemTicket,
  restoreArchivedTickets,
} from "./storeTicketApi";
import {
  fetchMySavedTenantApiKey,
  resolveMyTenantSlug,
} from "./storeTenantApi";
import { setTenantPaymentConfig } from "./tenantConfigApi";
import { scanIds } from "../lib/scanIds";

const WITH_ACCOUNT = { withCredentials: true };

beforeEach(() => vi.resetAllMocks());

describe("orders", () => {
  it("forwards archived browsing and restores through cookie-authenticated endpoints", async () => {
    mocks.get.mockResolvedValue({ data: { data: [], totalCount: 0 } });
    await fetchMyOrders({ archived: true });
    expect(mocks.get).toHaveBeenLastCalledWith(
      "/orders",
      expect.objectContaining({
        ...WITH_ACCOUNT,
        params: expect.objectContaining({ archived: true }),
      }),
    );
    await fetchMyTickets({ archived: true });
    expect(mocks.get).toHaveBeenLastCalledWith(
      "/tickets",
      expect.objectContaining({
        ...WITH_ACCOUNT,
        params: expect.objectContaining({ archived: true }),
      }),
    );
    mocks.patch.mockResolvedValue({ data: { restoredCount: 3 } });
    await expect(restoreArchivedOrders()).resolves.toBe(3);
    expect(mocks.patch).toHaveBeenLastCalledWith(
      "/orders/restore-archived",
      {},
      WITH_ACCOUNT,
    );
    await expect(restoreArchivedTickets()).resolves.toBe(3);
    expect(mocks.patch).toHaveBeenLastCalledWith(
      "/tickets/restore-archived",
      {},
      WITH_ACCOUNT,
    );
  });
  it("records an order and parses the returned row", async () => {
    const input = {
      checkoutToken: "checkout-1",
      externalOrderId: "order-1",
      productIds: ["shirt-1"],
      items: [
        {
          productId: "shirt-1",
          title: "WRHSE Hoodie",
          size: "XXL",
          quantity: 1,
          unitPriceUsdc: 24,
        },
      ],
    };
    mocks.post.mockResolvedValue({
      data: { data: { id: 5, totalAmount: "12.50" } },
    });
    await expect(recordOrder(input)).resolves.toMatchObject({
      id: 5,
      totalAmount: 12.5,
    });
    expect(mocks.post).toHaveBeenCalledWith("/orders", input);
  });

  it("lists orders with cookie auth, dropping an empty search", async () => {
    mocks.get.mockResolvedValue({
      data: { data: [{ id: 1 }], page: 2, pageSize: 10, totalCount: 31 },
    });
    const signal = new AbortController().signal;
    const result = await fetchMyOrders(
      { status: "PLACED", page: 2, pageSize: 10, search: "" },
      { signal },
    );
    expect(result).toEqual({
      orders: [{ id: 1 }],
      page: 2,
      pageSize: 10,
      totalCount: 31,
    });
    expect(mocks.get).toHaveBeenCalledWith("/orders", {
      ...WITH_ACCOUNT,
      signal,
      params: { status: "PLACED", page: 2, pageSize: 10, search: undefined },
    });
  });

  it("archives delivered orders through the account-authenticated endpoint", async () => {
    mocks.patch.mockResolvedValue({ data: { archivedCount: 4, ok: true } });
    await expect(archiveDeliveredOrders()).resolves.toBe(4);
    expect(mocks.patch).toHaveBeenLastCalledWith(
      "/orders/archive-delivered",
      {},
      WITH_ACCOUNT,
    );
  });
});

// A scan that got no response must reuse its id on retry, so the server
// replays the first answer; one that got a response must not, or a copy of
// the same code would be treated as a resend.
describe("collect and redeem scans", () => {
  it("sends a scan id, URL-encodes the code, and frees the id after an answer", async () => {
    mocks.post.mockResolvedValue({ data: { status: "DELIVERED" } });
    await expect(collectOrder("a/b")).resolves.toEqual({ status: "DELIVERED" });
    const [path, body] = mocks.post.mock.calls[0];
    expect(path).toBe("/orders/collect/a%2Fb");
    expect(body.scanId).toEqual(expect.any(String));

    await collectOrder("a/b");
    expect(mocks.post.mock.calls[1][1].scanId).not.toBe(body.scanId);
  });

  it("reuses the scan id when the request got no response at all", async () => {
    mocks.post.mockRejectedValueOnce(new Error("network down"));
    await expect(redeemTicket("code-net")).rejects.toThrow("network down");
    mocks.post.mockResolvedValue({ data: {} });
    await redeemTicket("code-net");
    const [first, second] = mocks.post.mock.calls.map((call) => call[1].scanId);
    expect(second).toBe(first);
  });

  it("does not reuse it once the server has answered with an error", async () => {
    mocks.post.mockRejectedValueOnce({ response: { status: 409 } });
    await expect(redeemTicket("code-409")).rejects.toBeTruthy();
    mocks.post.mockResolvedValue({ data: {} });
    await redeemTicket("code-409");
    const [first, second] = mocks.post.mock.calls.map((call) => call[1].scanId);
    expect(second).not.toBe(first);
    scanIds.settle("redeem:code-net");
  });
});

describe("tickets", () => {
  it("lists tickets with the filters the dashboard sends", async () => {
    mocks.get.mockResolvedValue({
      data: { data: [{ code: "x" }], page: 1, pageSize: 20, totalCount: 1 },
    });
    const result = await fetchMyTickets({
      status: "VALID",
      productId: 3,
      search: "",
      page: 1,
      pageSize: 20,
    });
    expect(result.tickets).toEqual([{ code: "x" }]);
    expect(mocks.get).toHaveBeenCalledWith("/tickets", {
      ...WITH_ACCOUNT,
      params: {
        status: "VALID",
        productId: 3,
        eventStage: undefined,
        admittedBy: undefined,
        search: undefined,
        page: 1,
        pageSize: 20,
      },
    });
  });

  it("reads events, admitters, one ticket and its history by encoded code", async () => {
    mocks.get.mockResolvedValue({ data: { data: [{ id: "1" }] } });
    await expect(fetchTicketEvents()).resolves.toEqual([{ id: "1" }]);
    await expect(fetchTicketAdmitters()).resolves.toEqual([{ id: "1" }]);
    mocks.get.mockResolvedValue({ data: { data: { code: "a b" } } });
    await expect(fetchTicketByCode("a b")).resolves.toEqual({ code: "a b" });
    expect(mocks.get).toHaveBeenLastCalledWith("/tickets/a%20b", WITH_ACCOUNT);
    await fetchTicketHistory("a b");
    expect(mocks.get).toHaveBeenLastCalledWith(
      "/tickets/a%20b/history",
      WITH_ACCOUNT,
    );
  });

  it("archives used and unused tickets and returns the count", async () => {
    mocks.patch.mockResolvedValue({ data: { archivedCount: 7 } });
    await expect(archiveUsedTickets()).resolves.toBe(7);
    expect(mocks.patch).toHaveBeenLastCalledWith(
      "/tickets/archive-used",
      {},
      WITH_ACCOUNT,
    );
    await expect(archiveUnusedTickets()).resolves.toBe(7);
    expect(mocks.patch).toHaveBeenLastCalledWith(
      "/tickets/archive-unused",
      {},
      WITH_ACCOUNT,
    );
  });

  it("admits and un-redeems by encoded code", async () => {
    mocks.patch.mockResolvedValue({ data: { ok: true } });
    mocks.post.mockResolvedValue({ data: { ok: true } });
    await markTicketAdmitted("c/1");
    expect(mocks.patch).toHaveBeenCalledWith(
      "/tickets/c%2F1/admit",
      {},
      WITH_ACCOUNT,
    );
    await unredeemTicket("c/1");
    expect(mocks.post).toHaveBeenCalledWith(
      "/tickets/c%2F1/unredeem",
      {},
      WITH_ACCOUNT,
    );
  });
});

describe("tenant configuration", () => {
  it("resolves the tenant slug from the tenant API key header", async () => {
    mocks.get.mockResolvedValue({ data: { tenantSlug: "shop" } });
    await expect(resolveMyTenantSlug("key")).resolves.toBe("shop");
    expect(mocks.get).toHaveBeenCalledWith("/webthree/tenant/me", {
      headers: { "x-tenant-api-key": "key" },
    });
  });

  it("reads whether a key is saved without ever receiving it", async () => {
    mocks.get.mockResolvedValue({ data: { hasKey: true, tenantSlug: "shop" } });
    await expect(fetchMySavedTenantApiKey()).resolves.toEqual({
      hasKey: true,
      tenantSlug: "shop",
    });
    expect(mocks.get).toHaveBeenCalledWith(
      "/webthree/tenant-payment-config/my-key",
      WITH_ACCOUNT,
    );
  });

  it("saves payment config with the key in a header, not the body", async () => {
    mocks.put.mockResolvedValue({ data: { configured: true } });
    await setTenantPaymentConfig({ tenantApiKey: "secret" });
    expect(mocks.put).toHaveBeenCalledWith(
      "/webthree/tenant-payment-config/me",
      {},
      { headers: { "x-tenant-api-key": "secret" } },
    );
  });
});
