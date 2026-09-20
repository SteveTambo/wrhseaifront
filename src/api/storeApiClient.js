import axios from "axios";
import { attachSessionExpiry } from "../lib/sessionExpiry";
import { attachApiErrorNormalizer } from "../lib/apiError";

export const writeClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  timeout: 15000,
});

attachSessionExpiry(writeClient);
attachApiErrorNormalizer(writeClient);

export const withAccount = { withCredentials: true };

export function authHeaders(tenantApiKey) {
  return { headers: { "x-tenant-api-key": tenantApiKey } };
}
