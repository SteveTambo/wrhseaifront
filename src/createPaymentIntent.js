import axios from "axios";
import { attachApiErrorNormalizer } from "./lib/apiError";
import { getCreateIntentUrl } from "./config";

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

// Its own client rather than bare `axios`, for the same two reasons the
// other HTTP clients here have one (see makeRequest.js, makePaymentsRequest.js):
//
//   - A timeout. This is the FIRST call checkout makes, so an unbounded one
//     leaves the buyer on a spinner before anything else has even run. 20s
//     rather than makeRequest's 15s because this is a two-hop call —
//     apiwrhse receives it and then calls ivanatenant server-to-server with
//     the merchant's tenant key, so it carries both legs' latency.
//   - Interceptors that stay put. attachApiErrorNormalizer(axios) on the
//     bare default instance installs that interceptor process-wide, for
//     every module that imports axios; on an instance it's scoped to here.
//
// Deliberately no retry wrapper: this is a POST, and httpRetry.js is
// GET-only for the reason its own header explains.
const client = axios.create({ timeout: 20000 });
attachApiErrorNormalizer(client);

const isNonEmptyString = (value) =>
  typeof value === "string" && value.trim() !== "";
const isFiniteNumber = (value) =>
  typeof value === "number" && Number.isFinite(value);

// Returns a reason string if the response can't be trusted, or null if it can.
//
// intentId is checked strictly: it is the bearer credential for every
// downstream call (check-aml-eligibility, build/submit-payment-transaction,
// verify-payment), so a missing or blank one has to fail here rather than
// three requests later as a confusing 404. This is also what catches a
// proxy's HTML error page or an { error } envelope served with a 200.
//
// breakdown is checked only if present, and only for type. Nothing in this
// client reads it — both call sites (usePaymentFlow.js, Donate.jsx) use
// intentId alone, and the amounts that actually move are re-derived
// server-side from the intent when the transaction is built. Requiring it
// would add a failure mode — notably on the donation branch, which sends a
// different line-item shape — without protecting anything.
function findResponseProblem(data) {
  if (!data || typeof data !== "object") return "response was not an object";
  if (!isNonEmptyString(data.intentId)) return "intentId was missing or blank";

  const { breakdown } = data;
  if (breakdown === undefined) return null;
  if (typeof breakdown !== "object" || breakdown === null)
    return "breakdown was not an object";

  for (const field of ["netAmount", "vatAmount", "transactionFee", "total"]) {
    if (breakdown[field] !== undefined && !isFiniteNumber(breakdown[field])) {
      return `breakdown.${field} was not a finite number`;
    }
  }
  if (
    breakdown.currency !== undefined &&
    !isNonEmptyString(breakdown.currency)
  ) {
    return "breakdown.currency was blank";
  }
  if (
    breakdown.supplierAmounts !== undefined &&
    !Array.isArray(breakdown.supplierAmounts)
  ) {
    return "breakdown.supplierAmounts was not an array";
  }
  return null;
}

export async function createPaymentIntent({
  customer,
  lineItems,
  merchantReference,
  idempotencyKey,
}) {
  const url = getCreateIntentUrl();
  if (!url) {
    throw new Error(
      "VITE_CREATE_INTENT_URL is not set. Point it at your apiwrhse deployment's /api/webthree/create-payment-intent route.",
    );
  }

  const { data } = await client.post(url, {
    customer,
    lineItems,
    merchantReference,
    idempotencyKey,
  });

  const problem = findResponseProblem(data);
  if (problem) {
    // The detail is for logs and Sentry, not the buyer: this Error carries no
    // .response, so getPaymentErrorMessage falls through to its generic copy.
    throw new Error(`Payment intent response was malformed: ${problem}.`);
  }

  // Returned as-is rather than as a rebuilt copy, so fields the backend adds
  // later reach callers instead of being silently dropped here.
  // { intentId, expiresAt, breakdown: { netAmount, vatAmount, transactionFee, total, currency, supplierAmounts } }
  return data;
}
