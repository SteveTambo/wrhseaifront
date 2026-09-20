import axios from "axios";
import { attachIdempotentRetry } from "./lib/httpRetry";
import { attachApiErrorNormalizer } from "./lib/apiError";
import { config } from "./config";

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
  baseURL: config.paymentsApiUrl,
  // Hardening: bound how long a hung request can block the checkout UI.
  // Deliberately generous — on-chain confirmation and wallet-approval waits
  // already have their own timing in usePaymentFlow.js/Donate.jsx; this is
  // just a ceiling on the plain HTTP round trip to this service, not on the
  // wallet interaction itself.
  timeout: 20000,
});

// GET-only retry with backoff — see src/lib/httpRetry.js. This client's
// only GET is check-aml-eligibility (a safe, idempotent read); every write here —
// build-payment-transaction, submit-payment-transaction, verify-payment — is
// a POST and is therefore never auto-retried. Do not add a blanket retry
// wrapper around those calls; see the payment-hardening assessment and this
// file's own header comment on why a duplicated write here can race with
// wallet-signing state or double-submit a transaction.
attachIdempotentRetry(makePaymentsRequest);
attachApiErrorNormalizer(makePaymentsRequest);
