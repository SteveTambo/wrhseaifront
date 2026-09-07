import axios from "axios";
import { makeRequest } from "../makeRequest";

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
});

function authHeaders(tenantApiKey) {
  return { headers: { "x-tenant-api-key": tenantApiKey } };
}

// Catalog writes: the apiwrhse login cookie, not the tenant key.
const withAccount = { withCredentials: true };

// GET /webthree/tenant/me — resolves "who am I" from the tenant API key
// alone (see controllers/webthree.controller.js's myTenant action).
export async function resolveMyTenantSlug(tenantApiKey) {
  const { data } = await writeClient.get("/webthree/tenant/me", authHeaders(tenantApiKey));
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
  const { data } = await writeClient.get("/webthree/tenant-payment-config/my-key", {
    withCredentials: true,
  });
  return data; // { hasKey, tenantSlug }
}

// ─── Products ──────────────────────────────────────────────────────────

export async function fetchMyProducts(tenantSlug) {
  const { data } = await makeRequest.get("/products", {
    params: { tenantSlug, sort: "createdAt:desc", pageSize: 100 },
  });
  return data.data;
}

export async function fetchProduct(id) {
  const { data } = await makeRequest.get(`/products/${id}`);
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
  const { data } = await writeClient.put(`/products/${id}`, { data: fields }, withAccount);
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
  const { data } = await writeClient.put(`/categories/${id}`, { data: fields }, withAccount);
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
// Returns { orders, totalCount } — orders is capped at 200 (newest
// first) server-side; totalCount is the real total, so a caller that
// cares (OrdersList.jsx) can tell when it isn't showing everything.
export async function fetchMyOrders() {
  const { data } = await writeClient.get("/orders", withAccount);
  return { orders: data.data, totalCount: data.totalCount };
}

export async function markOrderDelivered(id) {
  const { data } = await writeClient.patch(`/orders/${id}/deliver`, {}, withAccount);
  return data.data;
}

// ─── Tickets (event admissions) ───────────────────────────────────────
// All merchant-only and tenant-scoped server-side, same as fetchMyOrders.

// GET /tickets — the door list. Optional status: "VALID" | "REDEEMED".
// Returns { tickets, totalCount } — tickets is capped at 500 server-side
// (scanning/redeeming itself always queries live by code, unaffected by
// the cap); totalCount is the real total for the given filter, so a
// caller that cares (TicketsList.jsx) can tell when it isn't showing
// everything.
export async function fetchMyTickets(status) {
  const { data } = await writeClient.get("/tickets", {
    ...withAccount,
    params: status ? { status } : undefined,
  });
  return { tickets: data.data, totalCount: data.totalCount };
}

// GET /tickets/:code — read-only lookup, doesn't touch status. Used to
// check which event a scanned code belongs to (see TicketsList's event
// filter) before deciding whether to actually redeem it.
export async function fetchTicketByCode(code) {
  const { data } = await writeClient.get(`/tickets/${encodeURIComponent(code)}`, withAccount);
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
export async function redeemTicket(code) {
  const { data } = await writeClient.post(
    `/tickets/${encodeURIComponent(code)}/redeem`,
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
