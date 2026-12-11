import axios from "axios";
import { attachIdempotentRetry } from "./lib/httpRetry";
import { attachApiErrorNormalizer } from "./lib/apiError";
import { config } from "./config";
import { PAYMENT_REQUEST_TIMEOUT_MS } from "./lib/paymentRequestTimeout";

// Client for the payment service's public, intent-scoped routes (payment
// intent status, AML check, build/submit/verify). The intentId is the
// credential there. Creating an intent needs the tenant API key, so it goes
// through wrhseapi (createPaymentIntent.js), never from the browser.
//
// Env: VITE_PAYMENTS_API_URL, e.g. https://ivanaservertenant.onrender.com/api
export const makePaymentsRequest = axios.create({
  baseURL: config.paymentsApiUrl,
  // Cap on the HTTP round trip only; wallet and confirmation waits are
  // handled in the payment hooks.
  timeout: PAYMENT_REQUEST_TIMEOUT_MS,
});

// GET-only retry (lib/httpRetry.js). The only GET here is the AML check;
// payment writes are POSTs and must never be retried automatically.
attachIdempotentRetry(makePaymentsRequest);
attachApiErrorNormalizer(makePaymentsRequest);
