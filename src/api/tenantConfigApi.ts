export interface TenantPaymentConfig {
  tenantSlug: string;
  configured: boolean;
  keyPreview: string | null;
  updatedAt: string | null;
  paymentSetup?: SavedTenantPaymentConfig["paymentSetup"];
}

export interface SavedTenantPaymentConfig {
  hasKey: boolean;
  tenantSlug: string | null;
  keyPreview?: string | null;
  updatedAt?: string | null;
  paymentSetup?: {
    status:
      "ready" | "incomplete" | "invalid_key" | "unavailable" | "unsupported";
    ready: boolean | null;
    tenantConfigExists?: boolean;
    treasuryWalletConfigured?: boolean;
    missing?: string[];
    merchantVerification?: {
      status: string;
      required: boolean;
      legacy: boolean;
    } | null;
  } | null;
}
import { http as client } from "./httpClient";
import { TENANT_PAYMENT_CONFIG_CHANGED } from "./storeTenantApi";

export async function fetchTenantPaymentConfig() {
  const { data } = await client.get<SavedTenantPaymentConfig>(
    "/webthree/tenant-payment-config/my-key",
  );
  return data;
}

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
  window.dispatchEvent(
    new CustomEvent(TENANT_PAYMENT_CONFIG_CHANGED, { detail: data }),
  );
  return data; // { tenantSlug, configured, keyPreview, updatedAt }
}
