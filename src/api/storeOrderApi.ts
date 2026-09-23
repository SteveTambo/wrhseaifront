import type { Order } from "./storeOperationsSchemas";
import type { Identifier, OrderCreateInput, OrderQuery } from "./requestTypes";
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
  { status, page, pageSize, search }: OrderQuery = {},
  { signal }: { signal?: AbortSignal } = {},
) {
  const { data } = await writeClient.get("/orders", {
    ...withAccount,
    signal,
    params: { status, page, pageSize, search: search || undefined },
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

export async function markOrderDelivered(id: Identifier) {
  const { data } = await writeClient.patch(
    `/orders/${id}/deliver`,
    {},
    withAccount,
  );
  return parseScanResponse(data);
}

export async function archiveDeliveredOrders() {
  const { data } = await writeClient.patch(
    "/orders/archive-delivered",
    {},
    withAccount,
  );
  return parseScanResponse(data).archivedCount;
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
