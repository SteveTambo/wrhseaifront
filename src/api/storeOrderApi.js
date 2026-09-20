import { makeRequest } from "../makeRequest";
import { scanIds } from "../lib/scanIds";
import { writeClient, withAccount } from "./storeApiClient";
import { paginatedOrdersSchema, parseScanResponse } from "./storeOperationsSchemas";

export async function recordOrder(fields) {
  const { data } = await makeRequest.post("/orders", fields);
  return data.data;
}

export async function fetchMyOrders({ status, page, pageSize, search } = {}) {
  const { data } = await writeClient.get("/orders", {
    ...withAccount,
    params: { status, page, pageSize, search: search || undefined },
  });
  return paginatedOrdersSchema.parse({
    orders: data.data,
    page: data.page,
    pageSize: data.pageSize,
    totalCount: data.totalCount,
  });
}

export async function collectOrder(code) {
  return postScan("collect", code, `/orders/collect/${encodeURIComponent(code)}`);
}

export async function markOrderDelivered(id) {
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

async function postScan(kind, code, path) {
  const key = `${kind}:${code}`;
  const scanId = scanIds.begin(key);
  try {
    const { data } = await writeClient.post(path, { scanId }, withAccount);
    scanIds.settle(key);
    return parseScanResponse(data);
  } catch (error) {
    if (error?.response) scanIds.settle(key);
    throw error;
  }
}
