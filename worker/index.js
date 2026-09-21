import { countryResponse } from "./country.js";
// Cloudflare Worker entry point for SSR.
//
// The Cloudflare equivalent of server.js's production branch, which is what
// `npm run serve` uses for a self-hosted Express build. Workers have no
// long-lived Node process and no filesystem, so this uses the Fetch API
// request/response signature and static imports instead of
// fs.readFileSync/dynamic import().
//
// wrangler.jsonc's `assets` config serves everything in dist/ directly
// (prerendered pages, hashed JS/CSS, sitemap.xml, etc.) without invoking
// this Worker at all. This fetch handler only runs for requests that don't
// match a file in dist/ — routes that weren't known at build time: new
// products/stores created after the last deploy, /verify/:code,
// /collect/:code, /account/*, and anything else dynamic.
import ssrTemplate from "../dist/ssr-template.html";
import { render } from "../dist/server/entry-server.js";
import {
  STORE_MANIFEST_CACHE_CONTROL,
  STORE_MANIFEST_CONTENT_TYPE,
  STORE_MANIFEST_PATH,
  buildStoreManifest,
} from "../src/lib/storeManifest.js";
import { applySecurityHeaders } from "../src/lib/securityHeaders.js";
import { createRateLimiter } from "../src/lib/rateLimit.js";
import { injectRouteMetaIntoHtml } from "../src/lib/routeMeta.js";

// One limiter per isolate for each route class — see src/lib/rateLimit.js
// for why this is best-effort rather than distributed, and why the limits
// are deliberately generous (normal shopper/crawler traffic, not just
// abuse). Module-scoped so it persists across requests within the same
// isolate instead of resetting every call.
const manifestLimiter = createRateLimiter({ windowMs: 60_000, max: 120 });
const ssrLimiter = createRateLimiter({ windowMs: 60_000, max: 300 });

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
    // cf-connecting-ip is Cloudflare's own header for the real client IP —
    // reliable here in a way an X-Forwarded-For chain isn't, since
    // Cloudflare sets it itself at the edge.
    const clientIp = request.headers.get("cf-connecting-ip") || "unknown";

    try {
      // Per-store manifests, so a pinned storefront opens that storefront
      // (see src/lib/storeManifest.js). Ahead of the SSR path because it
      // answers with JSON, not a page — and it never reaches dist/, so
      // wrangler's asset handler passes it through to here.
      const url = new URL(request.url);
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

      // Everything past this point is a real SSR render — generous but
      // non-trivial cost per request, hence the limiter.
      const ssrLimit = ssrLimiter(clientIp);
      if (!ssrLimit.allowed)
        return tooManyRequests(ssrLimit.retryAfterSeconds, request);

      const rendered = await render(request.url);

      if (rendered.response) {
        const location = rendered.response.headers.get("Location") || "/";
        return applySecurityHeaders(
          Response.redirect(
            new URL(location, request.url),
            rendered.response.status,
          ),
          { request },
        );
      }

      let html = ssrTemplate.replace(
        '<div id="root"></div>',
        `<div id="root">${rendered.html || ""}</div>`,
      );
      // Emotion's extracted styles belong in <head>; without this they'd be
      // inline <style> children next to each styled element, which the
      // client never renders. See src/lib/emotionCache.js.
      if (rendered.css) {
        html = html.replace("</head>", `${rendered.css}</head>`);
      }

      const routeMeta = injectRouteMetaIntoHtml(html, request.url);
      const meta = new URL(request.url).pathname;
      const shouldNoindex = /^\/((store\/private\/)|verify\/|collect\/)/.test(
        meta,
      );
      const headers = { "Content-Type": "text/html; charset=utf-8" };
      if (shouldNoindex) headers["X-Robots-Tag"] = "noindex, nofollow";

      // Not hardcoded 200: entry-server reports 404 when the request fell
      // through to the catch-all route, so an unknown URL is an actual 404
      // rather than a soft one. The body is still the rendered error page,
      // which is what a person should see.
      return applySecurityHeaders(
        new Response(routeMeta, {
          status: rendered.status || 200,
          headers,
        }),
        { request },
      );
    } catch (err) {
      // Unlike server.js (a local dev server), don't leak the stack trace to
      // a public response.
      console.error(err.stack || err);
      return applySecurityHeaders(
        new Response("Internal Server Error", {
          status: 500,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        }),
        { request },
      );
    }
  },
};
