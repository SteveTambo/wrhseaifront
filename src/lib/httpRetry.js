// Retry with backoff for the browser axios clients, GET requests only.
// Retrying payment POSTs could duplicate intent or clash with wallet
// signing, and intent creation has its own idempotency key. Checking the
// method means new routes can't opt in by accident.
const DEFAULT_RETRIES = 2;
const DEFAULT_RETRY_DELAY_MS = 400;

/** @typedef {{ response?: { status?: number }, config?: { method?: string, _retryCount?: number } }} RetryError */

/** @param {{ response?: { status?: number }, config?: { method?: string, _retryCount?: number } }} error */
function isRetryableError(error) {
  // Retry network failures and 5xx; a 4xx won't change on retry.
  if (!error.response) return true;
  const status = error.response.status || 0;
  return status >= 500 && status < 600;
}

/** @param {number} ms */
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retries failed GET requests with linear backoff. Never retries other
 * methods.
 * @param {((config: any) => Promise<any>) & { interceptors: { response: { use: Function } } }} client
 * @param {{ retries?: number, retryDelayMs?: number }} [options]
 */
export function attachIdempotentRetry(
  client,
  { retries = DEFAULT_RETRIES, retryDelayMs = DEFAULT_RETRY_DELAY_MS } = {},
) {
  /** @type {(error: RetryError) => Promise<unknown>} */
  const retry = async (error) => {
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
  };
  client.interceptors.response.use(undefined, retry);
  return client;
}
