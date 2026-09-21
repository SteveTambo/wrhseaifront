import { http } from "./httpClient";

// Alias of the shared API client (see ./httpClient.ts). Historically a
// second axios instance with its own interceptor order.
export const writeClient = http;

export const withAccount = { withCredentials: true };

export function authHeaders(tenantApiKey: string) {
  return { headers: { "x-tenant-api-key": tenantApiKey } };
}
