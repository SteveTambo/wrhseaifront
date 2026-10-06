const API_BASE = "https://api.wrhse.top/api";
const PRODUCT_FIELDS = [
  "id",
  "tenantSlug",
  "title",
  "description",
  "img",
  "img2",
  "price",
  "isNew",
  "type",
  "eventStage",
  "eventDate",
  "vendor",
  "quantity",
];
const STORE_FIELDS = [
  "id",
  "tenantSlug",
  "name",
  "description",
  "logoUrl",
  "bannerUrl",
  "shippingScope",
  "country",
];

function pick(value, fields) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  return Object.fromEntries(
    fields
      .filter((field) => field in value)
      .map((field) => [field, value[field]]),
  );
}

function publicArea(area) {
  return pick(area, ["id", "slug", "name", "imageUrl"]);
}

function publicStore(store) {
  const result = pick(store, STORE_FIELDS);
  if (store?.area) result.area = publicArea(store.area);
  if (Array.isArray(store?.areas)) result.areas = store.areas.map(publicArea);
  result.url = `https://www.wrhse.top/store/${encodeURIComponent(store.tenantSlug)}`;
  return result;
}

function publicProduct(product) {
  const result = pick(product, PRODUCT_FIELDS);
  result.categories = Array.isArray(product?.categories)
    ? product.categories.map((category) =>
        pick(category, ["id", "title", "description", "img", "areaId"]),
      )
    : [];
  result.subCategories = Array.isArray(product?.subCategories)
    ? product.subCategories.map((category) =>
        pick(category, ["id", "title", "description", "img", "categoryId"]),
      )
    : [];
  result.url = `https://www.wrhse.top/product/${encodeURIComponent(product.id)}`;
  return result;
}

function jsonResponse(value, request, status = 200, extraHeaders = {}) {
  const origin = request.headers.get("Origin");
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    // Only successes are shared; a 429 or a transient 502 must not be replayed
    // to other visitors.
    "Cache-Control":
      status === 200 ? "public, max-age=60, s-maxage=120" : "no-store",
    ...extraHeaders,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  });
  if (origin && /^https:\/\/(?:[a-z0-9-]+\.)*muse\.ai$/i.test(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return new Response(JSON.stringify(value), { status, headers });
}

function pickQuery(source, names) {
  const params = new URLSearchParams();
  for (const name of names) {
    const value = source.get(name);
    if (value !== null) params.set(name, value);
  }
  return params;
}

export async function handleMuseConnector(request, limiter) {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") {
    const headers = new Headers({
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      Vary: "Origin",
    });
    const origin = request.headers.get("Origin");
    if (origin && /^https:\/\/(?:[a-z0-9-]+\.)*muse\.ai$/i.test(origin)) {
      headers.set("Access-Control-Allow-Origin", origin);
    }
    return new Response(null, { status: 204, headers });
  }
  if (request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed" }, request, 405);
  }
  if (!limiter.allowed) {
    return jsonResponse({ error: "Rate limit exceeded" }, request, 429, {
      "Retry-After": String(limiter.retryAfterSeconds ?? 60),
    });
  }

  const suffix = url.pathname.slice("/muse/v1".length);
  let path;
  let kind;
  let query = new URLSearchParams();
  if (suffix === "/areas") {
    path = "/areas";
    kind = "areas";
  } else if (suffix === "/stores") {
    path = "/stores";
    kind = "stores";
    query = pickQuery(url.searchParams, ["areaSlug", "buyerCountry"]);
  } else if (suffix.startsWith("/stores/")) {
    const tenantSlug = suffix.slice("/stores/".length);
    if (!tenantSlug || tenantSlug.includes("/")) {
      return jsonResponse({ error: "Not found" }, request, 404);
    }
    let decoded;
    try {
      decoded = decodeURIComponent(tenantSlug);
    } catch {
      return jsonResponse({ error: "Not found" }, request, 404);
    }
    if (decoded === "." || decoded === "..") {
      return jsonResponse({ error: "Not found" }, request, 404);
    }
    path = `/stores/${encodeURIComponent(decoded)}`;
    kind = "store";
    query = pickQuery(url.searchParams, ["buyerCountry"]);
  } else if (suffix === "/products") {
    path = "/products";
    kind = "products";
    query = pickQuery(url.searchParams, [
      "areaSlug",
      "tenantSlug",
      "buyerCountry",
      "categoryIds",
      "subCategoryIds",
      "maxPrice",
      "sort",
      "pageSize",
      "cursor",
    ]);
  } else if (suffix.startsWith("/products/")) {
    const id = suffix.slice("/products/".length);
    if (!/^\d+$/.test(id))
      return jsonResponse({ error: "Not found" }, request, 404);
    path = `/products/${id}`;
    kind = "product";
    query = pickQuery(url.searchParams, ["buyerCountry", "tenantSlug"]);
  } else {
    return jsonResponse({ error: "Not found" }, request, 404);
  }

  const target = new URL(`${API_BASE}${path}`);
  target.search = query.toString();
  try {
    const upstream = await fetch(target, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) {
      const status = upstream.status === 404 ? 404 : 502;
      return jsonResponse(
        { error: status === 404 ? "Not found" : "Catalog unavailable" },
        request,
        status,
      );
    }
    const payload = await upstream.json();
    const data = payload?.data;
    let safeData;
    if (kind === "areas")
      safeData = Array.isArray(data) ? data.map(publicArea) : [];
    else if (kind === "stores")
      safeData = Array.isArray(data) ? data.map(publicStore) : [];
    else if (kind === "store") safeData = data ? publicStore(data) : null;
    else if (kind === "products")
      safeData = Array.isArray(data) ? data.map(publicProduct) : [];
    else safeData = data ? publicProduct(data) : null;
    return jsonResponse({ data: safeData }, request);
  } catch {
    return jsonResponse({ error: "Catalog unavailable" }, request, 502);
  }
}
