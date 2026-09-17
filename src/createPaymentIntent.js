import axios from "axios";
import { attachApiErrorNormalizer } from "./lib/apiError";

attachApiErrorNormalizer(axios);

// ─── createPaymentIntent ───────────────────────────────────────────────────
// The multitenant payments backend (ivanatenant) requires every order to
// start with a server-to-server call to POST /webthree/payment-intents,
// authenticated with a tenant API key. That call must NEVER come from the
// buyer's browser — the whole point of a tenant API key is that it's a
// credential only a merchant's own backend holds, and a VITE_ env var is
// visible in the shipped JS bundle to anyone who opens devtools.
//
// So this function does NOT call ivanatenant directly. It calls apiwrhse's
// own POST /webthree/create-payment-intent — apiwrhse IS this storefront's
// backend/database, and now hosts the proxy step itself (folded in from
// what used to be a separate payments-proxy Express service, so there's
// only one thing to deploy). apiwrhse resolves which merchant's tenant API
// key to use per order from the productId on each lineItem (see
// resolveOrderTenantSlug on the API) rather than a single hardcoded key —
// apiwrhse is itself multitenant, hosting many merchants' storefronts, and
// each one registers their own key via
// PUT /api/webthree/tenant-payment-config/me (see the API's README).
// Everything past this point (AML check, building/signing/submitting the
// transaction) uses only the intentId this returns, exactly like the rest
// of makePaymentsRequest — and talks to ivanatenant directly, since those
// routes are intentId-scoped rather than tenant-key-scoped.
//
// Env vars:
//   VITE_CREATE_INTENT_URL   required — apiwrhse's create-payment-intent
//                            route, e.g.
//                            https://api.wrhse.top/api/webthree/create-payment-intent
export async function createPaymentIntent({ customer, lineItems, merchantReference, idempotencyKey }) {
  const url = import.meta.env.VITE_CREATE_INTENT_URL;
  if (!url) {
    throw new Error(
      "VITE_CREATE_INTENT_URL is not set — point it at your apiwrhse deployment's /api/webthree/create-payment-intent route.",
    );
  }

  const { data } = await axios.post(url, {
    customer,
    lineItems,
    merchantReference,
    idempotencyKey,
  });

  // { intentId, expiresAt, breakdown: { netAmount, vatAmount, transactionFee, total, currency, supplierAmounts } }
  return data;
}
