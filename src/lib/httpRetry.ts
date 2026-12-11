// Retry with backoff for the browser axios clients. GET requests are always
// retryable; POSTs require an explicit idempotent opt-in because wallet and
// payment writes must not be retried accidentally.
import { beginServerWaking, endServerWaking } from "./serverWaking";

type RetryConfig = {
  method?: string;
  signal?: AbortSignal;
  _retryCount?: number;
  _wakeStartedAt?: number;
  _waking?: boolean;
  idempotent?: boolean;
};
type RetryError = {
  code?: string;
  response?: { status?: number; data?: { error?: { code?: string } } };
  config?: RetryConfig;
};
type RetryClient = ((config: RetryConfig) => Promise<unknown>) & {
  interceptors: {
    response: {
      use: (
        fulfilled: undefined,
        rejected: (error: RetryError) => Promise<unknown>,
      ) => unknown;
    };
  };
};

const DEFAULT_RETRIES = 2;
const DEFAULT_RETRY_DELAY_MS = 400;
// The API and payment service sleep when idle and take up to about a minute
// to boot, so keep retrying a waking server for this long before failing.
const DEFAULT_WAKE_BUDGET_MS = 90_000;
const MAX_WAKE_DELAY_MS = 8_000;
// What a proxy returns while the origin is asleep or booting (Render,
// Cloudflare 52x).
const WAKING_STATUSES = new Set([502, 503, 504, 520, 521, 522, 523, 524]);
// Upstream payment failures the API already turned into a JSON 502. They clear
// when the payments host answers, so an idempotent checkout may retry them.
// A 502 with any other code (a mismatched quote, for example) is final.
const TRANSIENT_UPSTREAM_CODES = new Set([
  "CHAIN_UNAVAILABLE",
  "PAYMENTS_SERVICE_UNREACHABLE",
  "PAYMENT_INTENT_CREATE_FAILED",
  "PAYMENT_INTENT_RESPONSE_INVALID",
  "PAYMENT_TRANSACTION_RESPONSE_INVALID",
  "PAYMENT_VERIFICATION_UNAVAILABLE",
]);

/**
 * "waking" for a server that is asleep or restarting, "server" for other
 * 5xx, null when retrying won't help.
 */
function failureKind(error: RetryError): "waking" | "server" | null {
  // A request the caller aborted (e.g. a superseded search) has no response
  // either, but it isn't a sleeping server and must not be retried.
  if (error.code === "ERR_CANCELED" || error.config?.signal?.aborted) {
    return null;
  }
  // No response and the browser knows it is offline: waiting for a server to
  // wake would only show "waking up" for a dead connection. Fail at once so
  // the page can say so and offer a retry.
  if (
    !error.response &&
    typeof navigator !== "undefined" &&
    navigator.onLine === false
  ) {
    return null;
  }
  // No response: network failure or timeout, e.g. a request held while the
  // server boots.
  if (!error.response) return "waking";
  const status = error.response.status || 0;
  const apiCode = error.response.data?.error?.code;
  // The API's own 503s carry an error code (e.g. something not configured)
  // and won't fix themselves, so they are not retried at all;
  // SERVER_DRAINING means it's restarting.
  if (WAKING_STATUSES.has(status)) {
    if (
      !apiCode ||
      apiCode === "SERVER_DRAINING" ||
      TRANSIENT_UPSTREAM_CODES.has(apiCode)
    )
      return "waking";
    return null;
  }
  if (status >= 500 && status < 600) return "server";
  return null;
}

/**
 * Waits ms, or less if the request is aborted meanwhile: the retry then
 * fails at once as cancelled, so the waking notice doesn't outlive it.
 */
function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve(undefined);
      },
      { once: true },
    );
  });
}

/**
 * Retries failed GET requests and explicitly idempotent POST requests. A server
 * that looks asleep is retried with exponential backoff for up to wakeBudgetMs,
 * with the waking notice shown; other 5xx errors get `retries` attempts with
 * linear backoff.
 */
export function attachIdempotentRetry(
  client: RetryClient,
  {
    retries = DEFAULT_RETRIES,
    retryDelayMs = DEFAULT_RETRY_DELAY_MS,
    wakeBudgetMs = DEFAULT_WAKE_BUDGET_MS,
  }: { retries?: number; retryDelayMs?: number; wakeBudgetMs?: number } = {},
) {
  const retry = async (error: RetryError): Promise<unknown> => {
    const config = error.config;
    const method = (config?.method || "get").toLowerCase();
    const kind = failureKind(error);
    const retryableMethod =
      method === "get" || (method === "post" && config?.idempotent === true);

    if (!config || !retryableMethod || !kind) {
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
      await delay(wait, config.signal);
      return client(config);
    }
    config._waking = true;
    beginServerWaking();
    return delay(wait, config.signal)
      .then(() => client(config))
      .finally(endServerWaking);
  };
  client.interceptors.response.use(undefined, retry);
  return client;
}
