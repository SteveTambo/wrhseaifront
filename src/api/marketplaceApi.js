import { makeRequest } from "../makeRequest";

// Public marketplace browsing — areas, the stores within them, and a
// single store's public profile. No auth, no tenant API key: this is the
// buyer-facing "walk through the mall" side of the platform, distinct
// from api/storeApi.js (a logged-in merchant managing their OWN catalog)
// and api/storeProfileApi.js (a logged-in merchant editing their OWN
// store profile).

export async function fetchAreas() {
  const { data } = await makeRequest.get("/areas");
  return data.data; // [{ id, slug, name, imageUrl }]
}

// buyerCountry (an ISO2 code from detectCountry.js) filters out stores
// whose own shippingScope is LOCAL to a different country — omit it to
// list every store regardless of shipping scope.
export async function fetchStores({ areaSlug, buyerCountry } = {}) {
  const { data } = await makeRequest.get("/stores", { params: { areaSlug, buyerCountry } });
  return data.data; // [{ id, tenantSlug, name, description, logoUrl, bannerUrl, area }]
}

// Same buyerCountry gate as fetchStores — a LOCAL store outside the
// buyer's own country 404s here exactly like a nonexistent store (see
// store.controller.js's findOne for why: no leaking that it exists at all
// to someone it isn't meant for).
export async function fetchStore(tenantSlug, { buyerCountry } = {}) {
  const { data } = await makeRequest.get(`/stores/${tenantSlug}`, { params: { buyerCountry } });
  return data.data;
}

export async function fetchPrivateStore(shareToken, { buyerCountry } = {}) {
  const { data } = await makeRequest.get(`/stores/private/${shareToken}`, { params: { buyerCountry } });
  return data.data;
}

export async function fetchProducts(params = {}) {
  const { data } = await makeRequest.get("/products", { params });
  return data.data;
}

export async function fetchCatalog(path, params = {}) {
  const { data } = await makeRequest.get(path, { params });
  return data.data;
}

export async function fetchProduct(id, params = {}) {
  const { data } = await makeRequest.get(`/products/${id}`, { params });
  return data.data;
}
