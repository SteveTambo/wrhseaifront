import { authHeaders, writeClient, withAccount } from "./storeApiClient";

export async function resolveMyTenantSlug(tenantApiKey) {
  const { data } = await writeClient.get(
    "/webthree/tenant/me",
    authHeaders(tenantApiKey),
  );
  return data.tenantSlug;
}

export async function fetchMySavedTenantApiKey() {
  const { data } = await writeClient.get(
    "/webthree/tenant-payment-config/my-key",
    withAccount,
  );
  return data;
}
