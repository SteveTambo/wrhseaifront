import { config } from "../config";
// Sentry error reporting, off unless VITE_SENTRY_DSN is set (a DSN is
// public by design). The SDK loads in its own chunk after first paint, so
// errors in the first moments aren't reported.
//
// Reports ErrorBoundary and RouteError crashes, plus uncaught errors and
// unhandled rejections via the SDK defaults.

const DSN = config.sentryDsn;

const loadSentry = () => import("@sentry/react");
/** @typedef {{captureException: (error: unknown, context?: any) => void}} SentryApi */
/** @type {Promise<SentryApi|null>|null} */
let sentry = null;

/** @typedef {import("@sentry/core").Breadcrumb} Breadcrumb */
/** @typedef {import("@sentry/core").ErrorEvent} ErrorEvent */

// URLs carry credentials: ticket and collection codes, private-store
// tokens, intent ids, reset tokens. Redact the segment after a known
// credential parent, and any other 20+ character id-like segment that
// contains a digit (so long route names survive). Only the path is kept;
// query and fragment are dropped. Same rule as wrhseapi's errorTracking.
const CREDENTIAL_PARENTS = new Set([
  "verify",
  "collect",
  "private",
  "tickets",
  "payment-intents",
]);
const LONG_ID = /^(?=.*\d)[A-Za-z0-9_-]{20,}$/;

/** @param {string|undefined} url @returns {string|undefined} */
export function scrubUrl(url) {
  if (typeof url !== "string") return url;
  const bare = url.split(/[?#]/)[0];
  const match = bare.match(/^([a-z][a-z0-9+.-]*:\/\/[^/]*)(.*)$/i);
  const [origin, path] = match ? [match[1], match[2]] : ["", bare];
  const segments = path.split("/");
  return (
    origin +
    segments
      .map((seg, i) =>
        seg &&
        (LONG_ID.test(seg) ||
          (i > 0 && CREDENTIAL_PARENTS.has(segments[i - 1])))
          ? "[redacted]"
          : seg,
      )
      .join("/")
  );
}

/** @param {Breadcrumb} crumb @returns {Breadcrumb|null} */
function scrubBreadcrumb(crumb) {
  if (crumb?.data) {
    for (const key of ["url", "from", "to"]) {
      const value = crumb.data[key];
      if (typeof value === "string") crumb.data[key] = scrubUrl(value);
    }
  }
  return crumb;
}

/** @param {ErrorEvent} event @returns {ErrorEvent} */
export function scrubEvent(event) {
  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
    delete event.request.query_string;
    if (event.request.url) event.request.url = scrubUrl(event.request.url);
  }
  if (event.transaction) event.transaction = scrubUrl(event.transaction);
  (event.breadcrumbs || []).forEach(scrubBreadcrumb);
  return event;
}

export function initErrorTracking() {
  if (!DSN || sentry) return;
  sentry = loadSentry()
    .then((Sentry) => {
      Sentry.init({
        dsn: DSN,
        environment: config.mode,
        release: config.release || undefined,
        sendDefaultPii: false,
        // Errors only. Tracing and replays spend quota and record more of
        // the user's session than a crash report needs.
        tracesSampleRate: 0,
        beforeSend: scrubEvent,
        beforeBreadcrumb: scrubBreadcrumb,
      });
      return Sentry;
    })
    .catch(() => null);
}

/**
 * @param {unknown} error
 * @param {{componentStack?: string|null}} [options]
 */
export function captureError(error, { componentStack } = {}) {
  if (!sentry) return;
  sentry.then((Sentry) => {
    Sentry?.captureException(
      error,
      componentStack ? { contexts: { react: { componentStack } } } : undefined,
    );
  });
}
