// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { config } from "../config";
// Browser error reporting (Sentry). Off unless the build has
// VITE_SENTRY_DSN. A DSN is public by design: it only lets a client send
// events, so shipping it in the bundle is expected.
//
// The SDK is loaded with a dynamic import, into its own chunk
// (vite.config.js's vendor-sentry, excluded from the service worker's
// precache), so a build without a DSN never downloads it, and one with a
// DSN doesn't make first paint wait for it. The trade-off is that an error
// in the first moments before it loads goes unreported.
//
// What reports: ErrorBoundary and RouteError (a component crash, which the
// user sees as the "Something went wrong" screen) and, through the SDK's
// defaults, uncaught errors and unhandled promise rejections.

const DSN = config.sentryDsn;

let sentry = null;

// Ticket and collection codes, private-store share tokens, payment intent
// ids and reset tokens are all credentials that sit in URLs (/verify/:code,
// /collect/:code, /store/private/:token, ?token=, payments-service paths).
// The segment after a credential parent is redacted whatever it looks like —
// a length or character-class rule alone would let some codes through — and
// any other segment of 20+ id-like characters that includes a digit goes
// too; the digit spares long route names like check-aml-eligibility. Only
// the path is touched, never the host; query strings and fragments are
// dropped outright. Same rule as wrhseapi's lib/errorTracking.js.
const CREDENTIAL_PARENTS = new Set([
  "verify",
  "collect",
  "private",
  "tickets",
  "payment-intents",
]);
const LONG_ID = /^(?=.*\d)[A-Za-z0-9_-]{20,}$/;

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

function scrubBreadcrumb(crumb) {
  if (crumb?.data) {
    for (const key of ["url", "from", "to"]) {
      if (crumb.data[key]) crumb.data[key] = scrubUrl(crumb.data[key]);
    }
  }
  return crumb;
}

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
  sentry = import("@sentry/react")
    .then((Sentry) => {
      Sentry.init({
        dsn: DSN,
        environment: config.mode,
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

export function captureError(error, { componentStack } = {}) {
  if (!sentry) return;
  sentry.then((Sentry) => {
    Sentry?.captureException(
      error,
      componentStack ? { contexts: { react: { componentStack } } } : undefined,
    );
  });
}
