export interface TenantPaymentConfig {
  tenantSlug: string;
  configured: boolean;
  keyPreview: string | null;
  updatedAt: string | null;
}
import { http as client } from "./httpClient";

// Needs both the auth cookie (a logged-in account) and x-tenant-api-key
// (control of the tenant). The key is only held in form state for the
// request and never stored in the browser.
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
