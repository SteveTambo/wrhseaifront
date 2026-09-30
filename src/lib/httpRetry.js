// Retry with backoff for the browser axios clients, GET requests only.
// Retrying payment POSTs could duplicate intent or clash with wallet
// signing, and intent creation has its own idempotency key. Checking the
// method means new routes can't opt in by accident.
import { beginServerWaking, endServerWaking } from "./serverWaking";

const DEFAULT_RETRIES = 2;
const DEFAULT_RETRY_DELAY_MS = 400;
// The API and payment service sleep when idle and take up to about a minute
// to boot, so keep retrying a waking server for this long before failing.
const DEFAULT_WAKE_BUDGET_MS = 90_000;
const MAX_WAKE_DELAY_MS = 8_000;
// What a proxy returns while the origin is asleep or booting (Render,
// Cloudflare 52x).
const WAKING_STATUSES = new Set([502, 503, 504, 520, 521, 522, 523, 524]);

/** @typedef {{ response?: { status?: number, data?: any }, config?: { method?: string, _retryCount?: number, _wakeStartedAt?: number, _waking?: boolean } }} RetryError */

/**
 * "waking" for a server that is asleep or restarting, "server" for other
 * 5xx, null when retrying won't help.
 * @param {RetryError} error
 */
function failureKind(error) {
  // No response: network failure or timeout, e.g. a request held while the
  // server boots.
  if (!error.response) return "waking";
  const status = error.response.status || 0;
  const apiCode = error.response.data?.error?.code;
  // The API's own 503s carry an error code (e.g. something not configured)
  // and won't fix themselves; SERVER_DRAINING means it's restarting.
  if (
    WAKING_STATUSES.has(status) &&
    (!apiCode || apiCode === "SERVER_DRAINING")
  ) {
    return "waking";
  }
  if (status >= 500 && status < 600) return "server";
  return null;
}

/** @param {number} ms */
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retries failed GET requests. A server that looks asleep is retried with
 * exponential backoff for up to wakeBudgetMs, with the waking notice shown;
 * other 5xx errors get `retries` attempts with linear backoff. Never retries
 * other methods.
 * @param {((config: any) => Promise<any>) & { interceptors: { response: { use: Function } } }} client
 * @param {{ retries?: number, retryDelayMs?: number, wakeBudgetMs?: number }} [options]
 */
export function attachIdempotentRetry(
  client,
  {
    retries = DEFAULT_RETRIES,
    retryDelayMs = DEFAULT_RETRY_DELAY_MS,
    wakeBudgetMs = DEFAULT_WAKE_BUDGET_MS,
  } = {},
) {
  /** @type {(error: RetryError) => Promise<unknown>} */
  const retry = async (error) => {
    const config = error.config;
    const method = (config?.method || "get").toLowerCase();
    const kind = failureKind(error);

    if (!config || method !== "get" || !kind) {
      return Promise.reject(error);
    }

    config._retryCount = (config._retryCount || 0) + 1;

    if (kind === "server") {
      if (config._retryCount > retries) return Promise.reject(error);
      await delay(retryDelayMs * config._retryCount);
      return client(config);
    }

    config._wakeStartedAt ??= Date.now();
    if (Date.now() - config._wakeStartedAt >= wakeBudgetMs) {
      return Promise.reject(error);
    }
    const wait = Math.min(
      retryDelayMs * 2 ** (config._retryCount - 1),
      MAX_WAKE_DELAY_MS,
    );

    // The first waking retry owns the notice. Later retries re-enter this
    // interceptor inside the promise returned here, so its `finally` runs
    // once the request has finally succeeded or failed.
    if (config._waking) {
      await delay(wait);
      return client(config);
    }
    config._waking = true;
    beginServerWaking();
    return delay(wait)
      .then(() => client(config))
      .finally(endServerWaking);
  };
  client.interceptors.response.use(undefined, retry);
  return client;
}
