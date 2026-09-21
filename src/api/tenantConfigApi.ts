export interface TenantPaymentConfig {
  tenantSlug: string;
  configured: boolean;
  keyPreview: string | null;
  updatedAt: string | null;
}
import { config } from "../config";
import axios from "axios";
import { attachSessionExpiry } from "../lib/sessionExpiry";
import { attachApiErrorNormalizer } from "../lib/apiError";

// PUT /api/webthree/tenant-payment-config/me requires BOTH:
//   1. The httpOnly auth cookie — proves a signed-up, logged-in account
//      is making the call (withCredentials: true below)
//   2. x-tenant-api-key: <ivanaservertenant key> — proves the caller
//      actually controls that tenant (tenantScope middleware)
//
// The tenant API key is never persisted in the browser (no
// localStorage/redux) — it's only ever held in the form's local state
// for the duration of the request, same trust level as a password.
const client = axios.create({
  baseURL: config.apiUrl,
  withCredentials: true,
  timeout: 15000,
});
attachSessionExpiry(client);
attachApiErrorNormalizer(client);

export async function setTenantPaymentConfig({
  tenantApiKey,
}: {
  tenantApiKey: string;
}) {
  const { data } = await client.put<TenantPaymentConfig>(
    "/webthree/tenant-payment-config/me",
    {},
    { headers: { "x-tenant-api-key": tenantApiKey } },
  );
  return data; // { tenantSlug, configured, keyPreview, updatedAt }
}
