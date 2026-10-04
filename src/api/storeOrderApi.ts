import type { Order } from "./storeOperationsSchemas";
import type { OrderCreateInput, OrderQuery } from "./requestTypes";
import { makeRequest } from "../makeRequest";
import { scanIds } from "../lib/scanIds";
import { writeClient, withAccount } from "./storeApiClient";
import {
  orderSchema,
  paginatedOrdersSchema,
  parseScanResponse,
} from "./storeOperationsSchemas";

export async function recordOrder(fields: OrderCreateInput) {
  const { data } = await makeRequest.post<{ data: Order }>("/orders", fields);
  return orderSchema.parse(data.data);
}

export async function fetchMyOrders(
  { status, page, pageSize, search, archived, teamTenantSlug }: OrderQuery = {},
  { signal }: { signal?: AbortSignal } = {},
) {
  const { data } = await writeClient.get("/orders", {
    ...withAccount,
    signal,
    params: {
      status,
      page,
      pageSize,
      search: search || undefined,
      archived,
      teamTenantSlug,
    },
  });
  return paginatedOrdersSchema.parse({
    orders: data.data,
    page: data.page,
    pageSize: data.pageSize,
    totalCount: data.totalCount,
  });
}

export async function collectOrder(code: string) {
  return postScan(
    "collect",
    code,
    `/orders/collect/${encodeURIComponent(code)}`,
  );
}

export async function archiveDeliveredOrders() {
  const { data } = await writeClient.patch(
    "/orders/archive-delivered",
    {},
    withAccount,
  );
  return parseScanResponse(data).archivedCount;
}

export async function restoreArchivedOrders() {
  const { data } = await writeClient.patch(
    "/orders/restore-archived",
    {},
    withAccount,
  );
  return parseScanResponse(data).restoredCount;
}

// Settles an order that took more stock than was left (two buyers paid
// for the last units). REFUNDED means the merchant paid the buyer back
// from their own wallet; note is usually that transaction's signature.
export async function resolveOversoldOrder(
  id: string | number,
  resolution: "FULFILLED" | "REFUNDED",
  note?: string,
) {
  const { data } = await writeClient.patch(
    `/orders/${encodeURIComponent(String(id))}/oversold`,
    { resolution, ...(note ? { note } : {}) },
    withAccount,
  );
  return orderSchema.parse(data.data);
}

async function postScan(kind: string, code: string, path: string) {
  const key = `${kind}:${code}`;
  const scanId = scanIds.begin(key);
  try {
    const { data } = await writeClient.post(path, { scanId }, withAccount);
    scanIds.settle(key);
    return parseScanResponse(data);
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "response" in error &&
      error.response
    )
      scanIds.settle(key);
    throw error;
  }
}
