import { authHeaders, writeClient, withAccount } from "./storeApiClient";

export async function resolveMyTenantSlug(tenantApiKey: string) {
  const { data } = await writeClient.get<{ tenantSlug: string }>(
    "/webthree/tenant/me",
    authHeaders(tenantApiKey),
  );
  return data.tenantSlug;
}

export async function fetchMySavedTenantApiKey() {
  const { data } = await writeClient.get<{
    hasKey: boolean;
    tenantSlug: string | null;
  }>("/webthree/tenant-payment-config/my-key", withAccount);
  return data;
}

export const TENANT_PAYMENT_CONFIG_CHANGED =
  "wrhse:tenant-payment-config-changed";
