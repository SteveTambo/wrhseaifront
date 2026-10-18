import { countryResponse } from "./country.js";
// Cloudflare Worker for SSR, the Workers equivalent of server.js.
//
// Files in dist/ (prerendered pages, assets, sitemap) are served by
// wrangler's asset handling without running this. The Worker only handles
// routes unknown at build time: new products and stores, /verify/:code,
// /collect/:code, /account/* and the like.
import ssrTemplate from "../dist/ssr-template.html";
import routeHead from "../dist/route-head.json";
import { render } from "../dist/server/entry-server.js";
import {
  STORE_MANIFEST_CACHE_CONTROL,
  STORE_MANIFEST_CONTENT_TYPE,
  STORE_MANIFEST_PATH,
  buildStoreManifest,
} from "../src/lib/storeManifest.js";
import { applySecurityHeaders } from "../src/lib/securityHeaders.js";
import { createRateLimiter } from "../src/lib/rateLimit.js";
import { renderSsrDocument } from "../src/lib/ssrResponse.js";
import { handleMuseConnector } from "./museConnector.js";

// One limiter per route class per isolate (see src/lib/rateLimit.js).
const manifestLimiter = createRateLimiter({ windowMs: 60_000, max: 120 });
const ssrLimiter = createRateLimiter({ windowMs: 60_000, max: 300 });
const museLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });

function tooManyRequests(retryAfterSeconds, request) {
  return applySecurityHeaders(
    new Response("Too Many Requests", {
      status: 429,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Retry-After": String(retryAfterSeconds),
      },
    }),
    { request },
  );
}

export default {
  async fetch(request) {
    const requestId = crypto.randomUUID();
    // Set by Cloudflare itself, so more reliable than X-Forwarded-For.
    const clientIp = request.headers.get("cf-connecting-ip") || "unknown";

    try {
      // Per-store manifests (src/lib/storeManifest.js), answered before SSR.
      // Not in dist/, so the asset handler passes it through.
      const url = new URL(request.url);
      if (url.pathname.startsWith("/muse/v1/")) {
        return applySecurityHeaders(
          await handleMuseConnector(request, museLimiter(clientIp)),
          { request },
        );
      }
      if (url.pathname === "/api/country")
        return applySecurityHeaders(countryResponse(request), { request });
      if (url.pathname === STORE_MANIFEST_PATH) {
        const limit = manifestLimiter(clientIp);
        if (!limit.allowed)
          return tooManyRequests(limit.retryAfterSeconds, request);

        const manifest = buildStoreManifest(url.searchParams);
        if (!manifest) {
          return applySecurityHeaders(
            new Response("Not Found", {
              status: 404,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            }),
            { request },
          );
        }
        return applySecurityHeaders(
          new Response(JSON.stringify(manifest), {
            headers: {
              "Content-Type": STORE_MANIFEST_CONTENT_TYPE,
              "Cache-Control": STORE_MANIFEST_CACHE_CONTROL,
            },
          }),
          { request },
        );
      }

      // Past here every request is an SSR render, hence the limiter.
      const ssrLimit = ssrLimiter(clientIp);
      if (!ssrLimit.allowed)
        return tooManyRequests(ssrLimit.retryAfterSeconds, request);

      const document = await renderSsrDocument({
        url: request.url,
        template: ssrTemplate,
        render,
        routeHead,
      });

      if (document.redirect) {
        return applySecurityHeaders(
          // Response.redirect() has immutable headers; copy it so the
          // security headers can be set.
          new Response(
            null,
            Response.redirect(
              new URL(document.redirect.location, request.url),
              document.redirect.status,
            ),
          ),
          { request },
        );
      }

      return applySecurityHeaders(
        new Response(document.html, {
          status: document.status,
          headers: document.headers,
        }),
        { request },
      );
    } catch (err) {
      // Unlike server.js (a local dev server), don't leak the stack trace to
      // a public response.
      const pathname = new URL(request.url).pathname;
      const routeClass = pathname.startsWith("/muse/")
        ? "muse"
        : pathname === STORE_MANIFEST_PATH
          ? "manifest"
          : pathname === "/api/country"
            ? "country"
            : "ssr";
      // No raw URL, IP, wallet, ticket or reset token leaves the request boundary.
      console.error(
        JSON.stringify({
          event: "worker_request_failed",
          requestId,
          routeClass,
          method: request.method,
          errorType: err?.name || "Error",
        }),
      );
      return applySecurityHeaders(
        new Response("Internal Server Error", {
          status: 500,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "X-Request-Id": requestId,
          },
        }),
        { request },
      );
    }
  },
};
