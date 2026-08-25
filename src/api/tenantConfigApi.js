import axios from "axios";

// PUT /api/webthree/tenant-payment-config/me requires BOTH:
//   1. Authorization: Bearer <apiwrhse account JWT>   — proves a signed-up,
//      logged-in account is making the call (see routes/webthree.js)
//   2. x-tenant-api-key: <ivanaservertenant key>       — proves the caller
//      actually controls that tenant (global::tenant-scope)
//
// The tenant API key is never persisted in the browser (no
// localStorage/redux) — it's only ever held in the form's local state
// for the duration of the request, same trust level as a password.
//
// No GET/"check status" here on purpose — verifying the key is on the
// merchant, not this app; see AccountPayments.jsx.
const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

export async function setTenantPaymentConfig({ jwt, tenantApiKey }) {
  const { data } = await client.put(
    "/webthree/tenant-payment-config/me",
    {},
    {
      headers: {
        Authorization: `Bearer ${jwt}`,
        "x-tenant-api-key": tenantApiKey,
      },
    },
  );
  return data; // { tenantSlug, configured, keyPreview, updatedAt }
}
