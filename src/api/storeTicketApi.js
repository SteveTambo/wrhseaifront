import { scanIds } from "../lib/scanIds";
import { writeClient, withAccount } from "./storeApiClient";
import {
  paginatedTicketsSchema,
  parseScanResponse,
} from "./storeOperationsSchemas";

export async function fetchMyTickets({
  status,
  productId,
  eventStage,
  admittedBy,
  search,
  page,
  pageSize,
} = {}) {
  const { data } = await writeClient.get("/tickets", {
    ...withAccount,
    params: {
      status,
      productId,
      eventStage,
      admittedBy,
      search: search || undefined,
      page,
      pageSize,
    },
  });
  return paginatedTicketsSchema.parse({
    tickets: data.data,
    page: data.page,
    pageSize: data.pageSize,
    totalCount: data.totalCount,
  });
}

export async function fetchTicketEvents() {
  const { data } = await writeClient.get("/tickets/events", withAccount);
  return data.data;
}

export async function fetchTicketAdmitters() {
  const { data } = await writeClient.get("/tickets/admitters", withAccount);
  return data.data;
}

export async function archiveUsedTickets() {
  const { data } = await writeClient.patch(
    "/tickets/archive-used",
    {},
    withAccount,
  );
  return parseScanResponse(data).archivedCount;
}

export async function archiveUnusedTickets() {
  const { data } = await writeClient.patch(
    "/tickets/archive-unused",
    {},
    withAccount,
  );
  return parseScanResponse(data).archivedCount;
}

export async function fetchTicketByCode(code) {
  const { data } = await writeClient.get(
    `/tickets/${encodeURIComponent(code)}`,
    withAccount,
  );
  return data.data;
}

export async function fetchTicketHistory(code) {
  const { data } = await writeClient.get(
    `/tickets/${encodeURIComponent(code)}/history`,
    withAccount,
  );
  return data.data;
}

export async function redeemTicket(code) {
  return postScan("redeem", code, `/tickets/${encodeURIComponent(code)}/redeem`);
}

export async function markTicketAdmitted(code) {
  const { data } = await writeClient.patch(
    `/tickets/${encodeURIComponent(code)}/admit`,
    {},
    withAccount,
  );
  return parseScanResponse(data);
}

export async function unredeemTicket(code) {
  const { data } = await writeClient.post(
    `/tickets/${encodeURIComponent(code)}/unredeem`,
    {},
    withAccount,
  );
  return parseScanResponse(data);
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
