import axios from "axios";

const tenantSlug = import.meta.env.VITE_TENANT_SLUG || "wrhse";

const withTenantFilter = (url) => {
  if (!url) return url;

  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}[filters][tenantSlug][$eq]=${encodeURIComponent(tenantSlug)}`;
};

export const makeRequest = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    Authorization: "bearer " + import.meta.env.VITE_API_TOKEN,
  },
});

export const tenantAwareGet = (url) => makeRequest.get(withTenantFilter(url));
