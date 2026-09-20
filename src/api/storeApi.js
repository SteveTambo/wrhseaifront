import axios from "axios";
import { attachSessionExpiry } from "../lib/sessionExpiry";
import { makeRequest } from "../makeRequest";
import { scanIds } from "../lib/scanIds";
import { attachApiErrorNormalizer } from "../lib/apiError";

// Store Setup — lets a logged-in merchant manage their own product catalog
// directly. Two trust levels here:
//
//   - READS (list products/categories/sub-categories) reuse makeRequest,
//     explicitly filtered by the merchant's OWN tenantSlug (resolved via
//     resolveMyTenantSlug below) — makeRequest itself has no default
//     tenant, since WRHSE is a shared marketplace, not one deployment
//     per tenant.
//   - WRITES (create/update/delete) go through the logged-in apiwrhse
//     account's own httpOnly cookie (withCredentials), NOT the tenant API
//     key — wrhseapi resolves the tenant server-side from that account's
//     already-registered TenantPaymentConfig row (middleware/
//     accountTenantScope.js) instead of re-verifying the key against
//     ivanaservertenant on every write. tenantApiKey params below are
//     kept only for resolveMyTenantSlug (the manual-entry/unlock path,
//     which still has to verify a key it's never seen before).
const writeClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  timeout: 15000,
});
// Store setup's "Couldn't check whether you already have a payments key
// saved" was this client meeting an expired session. See
// lib/sessionExpiry.js.
attachSessionExpiry(writeClient);
attachApiErrorNormalizer(writeClient);

function authHeaders(tenantApiKey) {
  return { headers: { "x-tenant-api-key": tenantApiKey } };
}

// Catalog writes: the apiwrhse login cookie, not the tenant key.
const withAccount = { withCredentials: true };

// GET /webthree/tenant/me — resolves "who am I" from the tenant API key
// alone (see controllers/webthree.controller.js's myTenant action).
export async function resolveMyTenantSlug(tenantApiKey) {
  const { data } = await writeClient.get(
    "/webthree/tenant/me",
    authHeaders(tenantApiKey),
  );
  return data.tenantSlug;
}

// GET /webthree/tenant-payment-config/my-key — the reverse lookup: given
// the logged-in account (httpOnly cookie, not the tenant key), reports
// whether this account already has a tenant API key saved via
// AccountPayments (and which tenant), without ever returning the key's
// plaintext value — nothing that calls this needs the actual key, only
// "is one set up". Returns { hasKey: false, tenantSlug: null } if
// nothing's saved yet — not an error, just "not set up yet".
export async function fetchMySavedTenantApiKey() {
  const { data } = await writeClient.get(
    "/webthree/tenant-payment-config/my-key",
    {
      withCredentials: true,
    },
  );
  return data; // { hasKey, tenantSlug }
}

// ─── Products ──────────────────────────────────────────────────────────

function normalizeListResponse(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.products)) return data.products;
  if (Array.isArray(data?.items)) return data.items;
  return [];
}

// GET /products/mine — merchant-only, Store Setup's Products tab. Uses
// the logged-in account's own cookie, same as fetchMyOrders/
// fetchMyTickets — NOT the public GET /products (which only returns
// products from APPROVED stores, so a brand-new merchant's own catalog
// would render as empty until an admin reviewed their store).
export async function fetchMyProducts() {
  const { data } = await writeClient.get("/products/mine", withAccount);
  return normalizeListResponse(data);
}

export async function fetchSharedProducts() {
  const { data } = await writeClient.get("/products/shared", withAccount);
  return normalizeListResponse(data);
}

export async function fetchProductsSharedByMe() {
  const { data } = await writeClient.get("/products/shared-by-me", withAccount);
  return normalizeListResponse(data);
}

export async function shareProduct(productId, userId) {
  const { data } = await writeClient.post(
    `/products/${productId}/share`,
    { userId },
    withAccount,
  );
  return data.data;
}

export async function fetchProduct(id, config = {}) {
  const { data } = await makeRequest.get(`/products/${id}`, config);
  return data.data;
}

export async function createProduct(fields, idempotencyKey) {
  const { data } = await writeClient.post(
    "/products",
    { data: fields, idempotencyKey },
    withAccount,
  );
  return data.data;
}

export async function updateProduct(id, fields) {
  const { data } = await writeClient.put(
    `/products/${id}`,
    { data: fields },
    withAccount,
  );
  return data.data;
}

export async function deleteProduct(id) {
  await writeClient.delete(`/products/${id}`, withAccount);
}

// ─── Categories ────────────────────────────────────────────────────────

export async function fetchMyCategories(tenantSlug) {
  const { data } = await makeRequest.get("/categories", {
    params: { tenantSlug, sort: "title:asc", pageSize: 100 },
  });
  return data.data;
}

export async function createCategory(fields, idempotencyKey) {
  const { data } = await writeClient.post(
    "/categories",
    { data: fields, idempotencyKey },
    withAccount,
  );
  return data.data;
}

export async function updateCategory(id, fields) {
  const { data } = await writeClient.put(
    `/categories/${id}`,
    { data: fields },
    withAccount,
  );
  return data.data;
}

export async function deleteCategory(id) {
  await writeClient.delete(`/categories/${id}`, withAccount);
}

// ─── Sub-categories ──────────────────────────────────────────────────────

export async function fetchMySubCategories(tenantSlug) {
  const { data } = await makeRequest.get("/sub-categories", {
    params: { tenantSlug, sort: "title:asc", pageSize: 100 },
  });
  return data.data;
}

export async function createSubCategory(fields, idempotencyKey) {
  const { data } = await writeClient.post(
    "/sub-categories",
    { data: fields, idempotencyKey },
    withAccount,
  );
  return data.data;
}

export async function deleteSubCategory(id) {
  await writeClient.delete(`/sub-categories/${id}`, withAccount);
}

// ─── Orders ────────────────────────────────────────────────────────────

// POST /orders — public route, called by Cart.jsx right after a payment
// succeeds. The tenant is resolved server-side from `productIds`, so no
// tenantSlug is sent here. Best-effort from the caller's side: a failure
// shouldn't undo a payment that already went through on-chain, so
// Cart.jsx only logs if this rejects.
export async function recordOrder(fields) {
  const { data } = await makeRequest.post("/orders", fields);
  return data.data;
}

// GET /orders — merchant-only, Store Setup's Orders tab. Uses the
// logged-in account's own cookie, same as the catalog writes above —
// wrhseapi resolves the tenant server-side, no tenantSlug param needed.
// Real server-side pagination: pass { page, pageSize, search } (all
// optional — called with nothing, this is page 1 of the newest orders,
// which is what Navbar's new-orders badge wants). Returns
// { orders, page, pageSize, totalCount }.
export async function fetchMyOrders({ status, page, pageSize, search } = {}) {
  const { data } = await writeClient.get("/orders", {
    ...withAccount,
    params: { status, page, pageSize, search: search || undefined },
  });
  return {
    orders: data.data,
    page: data.page,
    pageSize: data.pageSize,
    totalCount: data.totalCount,
  };
}

export async function fetchAnalyticsSummary(days = 30, scope = "ALL") {
  const { data } = await writeClient.get("/analytics/summary", {
    ...withAccount,
    params: { days, scope },
  });
  return data.data;
}

// A scan at a door or a stall, named with a scan id so a retry after a
// dropped response is recognised as the same scan (see lib/scanIds.js).
// The id is kept only while the attempt has no answer: any response from
// the server, success or refusal, settles it.
async function postScan(kind, code, path) {
  const key = `${kind}:${code}`;
  const scanId = scanIds.begin(key);
  try {
    const { data } = await writeClient.post(path, { scanId }, withAccount);
    scanIds.settle(key);
    return data;
  } catch (err) {
    if (err?.response) scanIds.settle(key);
    throw err;
  }
}

// POST /orders/collect/:code — hand an order over at the stall. Same
// three-outcome contract as redeemTicket, and for the same reason: 409
// (already collected) and 404 (not ours / not a code we issued) mean
// very different things to whoever is standing there, so the caller is
// expected to tell them apart rather than see one generic failure.
export async function collectOrder(code) {
  return postScan(
    "collect",
    code,
    `/orders/collect/${encodeURIComponent(code)}`,
  );
}

// PATCH /orders/:id/deliver — merchant-confirmed delivery fallback for an
// order whose collection code cannot be used.
export async function markOrderDelivered(id) {
  const { data } = await writeClient.patch(
    `/orders/${id}/deliver`,
    {},
    withAccount,
  );
  return data;
}

// PATCH /orders/archive-delivered — bulk-hides every DELIVERED order
// from the default fetchMyOrders list. Nothing is deleted server-side —
// see the schema comment on Order.archivedAt.
export async function archiveDeliveredOrders() {
  const { data } = await writeClient.patch(
    "/orders/archive-delivered",
    {},
    withAccount,
  );
  return data.archivedCount;
}

// ─── Tickets (event admissions) ───────────────────────────────────────
// All merchant-only and tenant-scoped server-side, same as fetchMyOrders.

// GET /tickets — the door list. Optional { status, productId, search,
// page, pageSize }. Returns { tickets, page, pageSize, totalCount }.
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
  return {
    tickets: data.data,
    page: data.page,
    pageSize: data.pageSize,
    totalCount: data.totalCount,
  };
}

// GET /tickets/events — every distinct event this tenant has ever sold
// tickets for, independent of any filter/pagination on fetchMyTickets.
// Feeds the event picker, which needs a stable set of options rather
// than whatever happens to be on the currently loaded page.
export async function fetchTicketEvents() {
  const { data } = await writeClient.get("/tickets/events", withAccount);
  return data.data;
}

export async function fetchTicketAdmitters() {
  const { data } = await writeClient.get("/tickets/admitters", withAccount);
  return data.data;
}

// PATCH /tickets/archive-used — bulk-hides every REDEEMED ticket from
// the default fetchMyTickets list. Nothing is deleted server-side — see
// the schema comment on Ticket.archivedAt.
export async function archiveUsedTickets() {
  const { data } = await writeClient.patch(
    "/tickets/archive-used",
    {},
    withAccount,
  );
  return data.archivedCount;
}

// PATCH /tickets/archive-unused - bulk-hides every VALID ticket from the
// default fetchMyTickets list without changing its admission status.
export async function archiveUnusedTickets() {
  const { data } = await writeClient.patch(
    "/tickets/archive-unused",
    {},
    withAccount,
  );
  return data.archivedCount;
}

// GET /tickets/:code — read-only lookup, doesn't touch status. Used to
// check which event a scanned code belongs to (see TicketsList's event
// filter) before deciding whether to actually redeem it.
export async function fetchTicketByCode(code) {
  const { data } = await writeClient.get(
    `/tickets/${encodeURIComponent(code)}`,
    withAccount,
  );
  return data.data;
}

// GET /tickets/:code/history — the audit trail for one ticket: every
// redeem/undo, oldest first, with who did it.
export async function fetchTicketHistory(code) {
  const { data } = await writeClient.get(
    `/tickets/${encodeURIComponent(code)}/history`,
    withAccount,
  );
  return data.data;
}

// POST /tickets/:code/redeem — admit someone. Resolves on a first
// admission; rejects with 409 when the ticket has already been used and
// 404 when it isn't ours, and the caller is expected to tell those apart
// (see TicketsList) because they mean very different things at a door.
// A retry of a scan that got no answer resolves as the admission it made,
// rather than a 409 that would turn the guest away (see postScan above).
export async function redeemTicket(code) {
  return postScan(
    "redeem",
    code,
    `/tickets/${encodeURIComponent(code)}/redeem`,
  );
}

// PATCH /tickets/:code/admit — post-event manual admission fallback. The
// API enforces the one-day delay from the ticket's event-date snapshot.
export async function markTicketAdmitted(code) {
  const { data } = await writeClient.patch(
    `/tickets/${encodeURIComponent(code)}/admit`,
    {},
    withAccount,
  );
  return data;
}

// POST /tickets/:code/unredeem — undo a mis-scan.
export async function unredeemTicket(code) {
  const { data } = await writeClient.post(
    `/tickets/${encodeURIComponent(code)}/unredeem`,
    {},
    withAccount,
  );
  return data;
}
