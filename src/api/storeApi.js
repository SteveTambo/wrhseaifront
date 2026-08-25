import axios from "axios";
import { makeRequest } from "../makeRequest";

// Store Setup — lets a logged-in merchant manage their own product catalog
// directly, instead of the "single tenant" assumption that this was always
// done through the Strapi admin panel. Two trust levels here:
//
//   - READS (list products/categories/sub-categories) reuse makeRequest's
//     shared storefront read token, filtered by the merchant's OWN
//     tenantSlug — resolved once via resolveMyTenantSlug, NOT the static
//     VITE_TENANT_SLUG env fallback makeRequest's tenantAwareGet uses
//     (that's this deployment's single default tenant, not "whoever's
//     logged in").
//   - WRITES (create/update/delete) go through a separate client carrying
//     ONLY the tenant API key, same trust level as AccountPayments/
//     tenantConfigApi.js — never persisted, held in memory for the
//     duration of a Store Setup session only (see StoreSetupLayout).
const writeClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

function authHeaders(tenantApiKey) {
  return { headers: { "x-tenant-api-key": tenantApiKey } };
}

// GET /webthree/tenant/me — resolves "who am I" from the tenant API key
// alone (see api/webthree/controllers/webthree.js's myTenant action).
export async function resolveMyTenantSlug(tenantApiKey) {
  const { data } = await writeClient.get(
    "/webthree/tenant/me",
    authHeaders(tenantApiKey),
  );
  return data.tenantSlug;
}

// GET /webthree/tenant-payment-config/my-key — the reverse lookup: given
// the logged-in apiwrhse JWT (not the tenant key), returns whichever tenant
// API key this account already saved via AccountPayments, if any. Lets
// StoreSetupLayout skip the manual key-entry step entirely for a merchant
// who's already configured payments. Returns { tenantApiKey: null,
// tenantSlug: null } if nothing's saved yet — not an error, just "not set
// up yet".
export async function fetchMySavedTenantApiKey(jwt) {
  const { data } = await writeClient.get("/webthree/tenant-payment-config/my-key", {
    headers: { Authorization: `Bearer ${jwt}` },
  });
  return data; // { tenantApiKey, tenantSlug }
}

// ─── Products ──────────────────────────────────────────────────────────────

export async function fetchMyProducts(tenantSlug) {
  const { data } = await makeRequest.get("/products", {
    params: {
      "filters[tenantSlug][$eq]": tenantSlug,
      "populate[categories]": true,
      "populate[sub_categories]": true,
      sort: "createdAt:desc",
      "pagination[pageSize]": 100,
    },
  });
  return data.data;
}

export async function fetchProduct(id) {
  const { data } = await makeRequest.get(`/products/${id}`, {
    params: { "populate[categories]": true, "populate[sub_categories]": true },
  });
  return data.data;
}

export async function createProduct(tenantApiKey, fields) {
  const { data } = await writeClient.post(
    "/products",
    { data: fields },
    authHeaders(tenantApiKey),
  );
  return data.data;
}

export async function updateProduct(tenantApiKey, id, fields) {
  const { data } = await writeClient.put(
    `/products/${id}`,
    { data: fields },
    authHeaders(tenantApiKey),
  );
  return data.data;
}

export async function deleteProduct(tenantApiKey, id) {
  await writeClient.delete(`/products/${id}`, authHeaders(tenantApiKey));
}

// ─── Categories ────────────────────────────────────────────────────────────

export async function fetchMyCategories(tenantSlug) {
  const { data } = await makeRequest.get("/categories", {
    params: {
      "filters[tenantSlug][$eq]": tenantSlug,
      sort: "title:asc",
      "pagination[pageSize]": 100,
    },
  });
  return data.data;
}

export async function createCategory(tenantApiKey, fields) {
  const { data } = await writeClient.post(
    "/categories",
    { data: fields },
    authHeaders(tenantApiKey),
  );
  return data.data;
}

export async function deleteCategory(tenantApiKey, id) {
  await writeClient.delete(`/categories/${id}`, authHeaders(tenantApiKey));
}

// ─── Sub-categories ────────────────────────────────────────────────────────

export async function fetchMySubCategories(tenantSlug) {
  const { data } = await makeRequest.get("/sub-categories", {
    params: {
      "filters[tenantSlug][$eq]": tenantSlug,
      sort: "title:asc",
      "pagination[pageSize]": 100,
    },
  });
  return data.data;
}

export async function createSubCategory(tenantApiKey, fields) {
  const { data } = await writeClient.post(
    "/sub-categories",
    { data: fields },
    authHeaders(tenantApiKey),
  );
  return data.data;
}

export async function deleteSubCategory(tenantApiKey, id) {
  await writeClient.delete(`/sub-categories/${id}`, authHeaders(tenantApiKey));
}
