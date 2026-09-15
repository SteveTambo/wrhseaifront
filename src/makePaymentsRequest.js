import axios from "axios";

// Points at the multitenant Solana payments service (ivanatenant) — the
// replacement for the old single-tenant wrhse-payments Strapi deployment.
//
// IMPORTANT — this client is for the PUBLIC, intentId-scoped webthree
// routes only (getPaymentIntent, check-aml-eligibility, verify-payment,
// build/submit-payment-transaction). Those routes carry no credential of
// their own on the multitenant backend — the intentId returned by
// createPaymentIntent IS the bearer credential, and it's also how the
// backend resolves which tenant the request belongs to.
//
// The old static `Authorization: bearer VITE_PAYMENTS_API_TOKEN` header is
// gone on purpose. That token doesn't exist on the multitenant backend, and
// even if it did, baking a long-lived credential into a VITE_ env var ships
// it straight into the browser bundle — exactly the leak the multitenant
// backend's tenant-resolver middleware was built to close off. The ONE
// route that does require a credential (POST /webthree/payment-intents,
// authenticated with the tenant's API key) must be called server-to-server
// instead — see src/createPaymentIntent.js, which goes through wrhseapi —
// never from here.
//
// Env vars:
//   VITE_PAYMENTS_API_URL   e.g. https://ivanaservertenant.onrender.com/api
export const makePaymentsRequest = axios.create({
  baseURL: import.meta.env.VITE_PAYMENTS_API_URL,
});
