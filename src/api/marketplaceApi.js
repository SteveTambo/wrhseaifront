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

export async function fetchStores({ areaSlug } = {}) {
  const { data } = await makeRequest.get("/stores", { params: { areaSlug } });
  return data.data; // [{ id, tenantSlug, name, description, logoUrl, bannerUrl, area }]
}

export async function fetchStore(tenantSlug) {
  const { data } = await makeRequest.get(`/stores/${tenantSlug}`);
  return data.data;
}
