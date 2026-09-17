// Bounded retry-with-backoff for the browser Axios clients — GET only.
//
// Per the payment-hardening assessment, adding retry logic to
// makeRequest.js / makePaymentsRequest.js is only safe if it never touches
// a state-changing request: a retried POST to /webthree/build-payment-
// transaction or /webthree/verify-payment can duplicate user intent or
// race with wallet-signing state (a Phantom/Solflare approval popup is not
// idempotent), and the payment-intent creation flow already carries its own
// idempotencyKey for exactly this reason (see src/createPaymentIntent.js) —
// blindly retrying it here would just be a second, uncoordinated retry
// mechanism on top of that one.
//
// So this only ever retries GET requests. Every POST this app makes —
// auth, create-payment-intent, build/submit/verify-payment, account
// mutations — is excluded by construction (the HTTP method check below),
// not by a per-call opt-out flag someone could forget to set on a new
// payment route later.
const DEFAULT_RETRIES = 2;
const DEFAULT_RETRY_DELAY_MS = 400;

function isRetryableError(error) {
  // No response at all: network error, timeout, DNS failure, CORS
  // rejection — worth a retry. A 5xx means the server itself failed on an
  // otherwise-valid GET. A 4xx means the request was rejected as-is;
  // retrying the exact same GET won't change that.
  if (!error.response) return true;
  return error.response.status >= 500 && error.response.status < 600;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Attaches a response interceptor that retries failed GET requests with
 * linear backoff. Never retries POST/PUT/PATCH/DELETE — see module comment.
 */
export function attachIdempotentRetry(client, { retries = DEFAULT_RETRIES, retryDelayMs = DEFAULT_RETRY_DELAY_MS } = {}) {
  client.interceptors.response.use(undefined, async (error) => {
    const config = error.config;
    const method = (config?.method || "get").toLowerCase();

    if (!config || method !== "get" || !isRetryableError(error)) {
      return Promise.reject(error);
    }

    config._retryCount = (config._retryCount || 0) + 1;
    if (config._retryCount > retries) {
      return Promise.reject(error);
    }

    await delay(retryDelayMs * config._retryCount);
    return client(config);
  });
  return client;
}
