import type { Ticket } from "./storeOperationsSchemas";
import type { TicketQuery } from "./requestTypes";
import { scanIds } from "../lib/scanIds";
import { writeClient, withAccount } from "./storeApiClient";
import {
  ticketSchema,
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
  archived,
  teamTenantSlug,
}: TicketQuery = {}) {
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
      archived,
      teamTenantSlug,
    },
  });
  return paginatedTicketsSchema.parse({
    tickets: data.data,
    page: data.page,
    pageSize: data.pageSize,
    totalCount: data.totalCount,
  });
}

export async function fetchTicketEvents(teamTenantSlug?: string) {
  const { data } = await writeClient.get<{
    data: {
      productId: number | null;
      productTitle: string;
      admissionKind?: string | null;
      cinema?: import("../lib/cinema").CinemaDetails | null;
    }[];
  }>("/tickets/events", { ...withAccount, params: { teamTenantSlug } });
  return data.data;
}

export async function fetchTicketAdmitters(teamTenantSlug?: string) {
  const { data } = await writeClient.get<{
    data: { id: string; username: string }[];
  }>("/tickets/admitters", { ...withAccount, params: { teamTenantSlug } });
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

export async function restoreArchivedTickets() {
  const { data } = await writeClient.patch(
    "/tickets/restore-archived",
    {},
    withAccount,
  );
  return parseScanResponse(data).restoredCount;
}

export async function fetchTicketByCode(code: string) {
  const { data } = await writeClient.get<{ data: Ticket }>(
    `/tickets/${encodeURIComponent(code)}`,
    withAccount,
  );
  return ticketSchema.parse(data.data);
}

export async function fetchTicketHistory(code: string) {
  const { data } = await writeClient.get<{
    data: {
      id: string;
      type: "REDEEMED" | "UNREDEEMED";
      createdAt: string;
      actorName: string | null;
    }[];
  }>(`/tickets/${encodeURIComponent(code)}/history`, withAccount);
  return data.data;
}

export async function redeemTicket(code: string, productId?: string) {
  return postScan(
    "redeem",
    code,
    `/tickets/${encodeURIComponent(code)}/redeem`,
    productId,
  );
}

export async function markTicketAdmitted(code: string) {
  const { data } = await writeClient.patch(
    `/tickets/${encodeURIComponent(code)}/admit`,
    {},
    withAccount,
  );
  return parseScanResponse(data);
}

export async function unredeemTicket(code: string) {
  const { data } = await writeClient.post(
    `/tickets/${encodeURIComponent(code)}/unredeem`,
    {},
    withAccount,
  );
  return parseScanResponse(data);
}

async function postScan(
  kind: string,
  code: string,
  path: string,
  productId?: string,
) {
  const key = `${kind}:${code}`;
  const scanId = scanIds.begin(key);
  try {
    const { data } = await writeClient.post(
      path,
      { scanId, ...(productId && productId !== "ALL" ? { productId } : {}) },
      withAccount,
    );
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
