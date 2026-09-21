import { config } from "../config";
import axios from "axios";
import { attachSessionExpiry } from "../lib/sessionExpiry";
import { attachApiErrorNormalizer } from "../lib/apiError";

export const writeClient = axios.create({
  baseURL: config.apiUrl,
  withCredentials: true,
  timeout: 15000,
});

attachSessionExpiry(writeClient);
attachApiErrorNormalizer(writeClient);

export const withAccount = { withCredentials: true };

export function authHeaders(tenantApiKey: string) {
  return { headers: { "x-tenant-api-key": tenantApiKey } };
}
