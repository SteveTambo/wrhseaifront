import type { Breadcrumb, ErrorEvent, EventHint } from "@sentry/core";
import { config } from "../config";
import { isStaleWalletConnectError } from "./walletConnectErrors";
// Sentry error reporting is off unless VITE_SENTRY_DSN is set (a DSN is
// public by design). Defer its large SDK until after first paint and idle.
//
// Reports ErrorBoundary and RouteError crashes, plus uncaught errors and
// unhandled rejections via the SDK defaults.

const DSN = config.sentryDsn;

const loadSentry = () => import("@sentry/react");
type SentryApi = Pick<
  typeof import("@sentry/react"),
  "captureException" | "captureMessage"
>;
let sentry: Promise<SentryApi | null> | null = null;

function afterFirstPaint(): Promise<void> {
  return new Promise((resolve) => {
    const scheduleIdle = () => {
      if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(() => resolve(), { timeout: 2000 });
      } else {
        window.setTimeout(resolve, 200);
      }
    };

    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(() =>
        window.requestAnimationFrame(scheduleIdle),
      );
    } else {
      window.setTimeout(scheduleIdle, 0);
    }
  });
}

// URLs carry credentials: ticket and collection codes, private-store
// tokens, intent ids, Arc scan tokens, reset tokens. Redact the segment after a known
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

export function scrubUrl(url: string | undefined): string | undefined {
  if (typeof url !== "string") return url;
  const bare = url.split(/[?#]/)[0];
  const match = bare.match(/^([a-z][a-z0-9+.-]*:\/\/[^/]*)(.*)$/i);
  const [origin, path] = match ? [match[1], match[2]] : ["", bare];
  const segments = path.split("/");
  return (
    origin +
    segments
      .map((seg, i) => {
        const isArcPayToken =
          i > 1 &&
          segments[i - 2].toLowerCase() === "pay" &&
          segments[i - 1].toLowerCase() === "arc";
        return seg &&
          (LONG_ID.test(seg) ||
            isArcPayToken ||
            (i > 0 && CREDENTIAL_PARENTS.has(segments[i - 1])))
          ? "[redacted]"
          : seg;
      })
      .join("/")
  );
}

function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  if (crumb?.data) {
    for (const key of ["url", "from", "to"]) {
      const value = crumb.data[key];
      if (typeof value === "string") crumb.data[key] = scrubUrl(value);
    }
  }
  return crumb;
}

export function scrubEvent(event: ErrorEvent): ErrorEvent {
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

export function prepareSentryEvent(
  event: ErrorEvent,
  hint?: EventHint,
): ErrorEvent | null {
  const reported =
    hint?.originalException ?? event.exception?.values?.[0]?.value;
  if (isStaleWalletConnectError(reported)) return null;
  return scrubEvent(event);
}

export function initErrorTracking() {
  if (!DSN || sentry) return;
  sentry = afterFirstPaint()
    .then(loadSentry)
    .then((Sentry) => {
      Sentry.init({
        dsn: DSN,
        environment: config.mode,
        release: config.release || undefined,
        sendDefaultPii: false,
        // Errors only. Tracing and replays spend quota and record more of
        // the user's session than a crash report needs.
        tracesSampleRate: 0,
        beforeSend: prepareSentryEvent,
        beforeBreadcrumb: scrubBreadcrumb,
      });
      return Sentry;
    })
    .catch(() => null);
}

export function captureError(
  error: unknown,
  { componentStack }: { componentStack?: string | null } = {},
) {
  if (!sentry) return;
  sentry.then((Sentry) => {
    Sentry?.captureException(
      error,
      componentStack ? { contexts: { react: { componentStack } } } : undefined,
    );
  });
}

export function capturePerformanceMetric(
  name: "LCP" | "INP" | "CLS" | "TTFB",
  value: number,
) {
  if (!sentry) return;
  sentry.then((Sentry) => {
    Sentry?.captureMessage(
      `core_web_vital.${name.toLowerCase()}:${value.toFixed(name === "CLS" ? 3 : 0)}`,
      "info",
    );
  });
}
