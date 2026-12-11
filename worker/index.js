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
const embedPolicyPath = /^\/embed\/(store|product)\/([^/]+)$/;

function apiProxyUrl(url, apiBaseUrl) {
  if (!apiBaseUrl) throw new Error("Missing API_BASE_URL Worker binding");
  const target = new URL(apiBaseUrl);
  target.pathname = `${target.pathname.replace(/\/+$/, "")}${url.pathname.replace(/^\/api/, "")}`;
  target.search = url.search;
  return target;
}

async function proxyApiRequest(request, apiBaseUrl) {
  const url = new URL(request.url);
  const target = apiProxyUrl(url, apiBaseUrl);
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.delete("content-length");
  const init = {
    method: request.method,
    headers,
    redirect: "manual",
  };
  if (request.body) {
    init.body = request.body;
    init.duplex = "half";
  }
  const upstreamRequest = new Request(target, init);
  const upstreamResponse = await fetch(upstreamRequest);
  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: new Headers(upstreamResponse.headers),
  });
}

async function loadEmbedFrameAncestors(url, apiBaseUrl) {
  const match = url.pathname.match(embedPolicyPath);
  if (!match) return undefined;
  const [, kind, rawId] = match;
  const identifier = decodeURIComponent(rawId);
  if (!apiBaseUrl) throw new Error("Missing API_BASE_URL Worker binding");
  const policyUrl = `${apiBaseUrl.replace(/\/+$/, "")}/stores/embed-policy/${kind}/${encodeURIComponent(identifier)}`;
  const response = await fetch(policyUrl, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Embed policy returned HTTP ${response.status}`);
  }
  const body = await response.json();
  const origins = body?.data?.origins;
  if (
    !Array.isArray(origins) ||
    !origins.every((origin) => typeof origin === "string")
  ) {
    throw new TypeError("Embed policy response has invalid origins");
  }
  return origins;
}

function logEmbedPolicyFailure(error) {
  console.error(
    JSON.stringify({
      event: "embed_policy_failed",
      errorType: error?.name || "Error",
    }),
  );
}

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
  async fetch(request, env) {
    const requestId = crypto.randomUUID();
    // Set by Cloudflare itself, so more reliable than X-Forwarded-For.
    const clientIp = request.headers.get("cf-connecting-ip") || "unknown";

    try {
      // Per-store manifests (src/lib/storeManifest.js), answered before SSR.
      // Not in dist/, so the asset handler passes it through.
      const url = new URL(request.url);
      if (url.pathname.startsWith("/api/")) {
        if (url.pathname === "/api/country")
          return applySecurityHeaders(countryResponse(request), { request });
        return applySecurityHeaders(
          await proxyApiRequest(request, env?.API_BASE_URL),
          { request },
        );
      }
      if (url.pathname.startsWith("/muse/v1/")) {
        return applySecurityHeaders(
          await handleMuseConnector(request, museLimiter(clientIp)),
          { request },
        );
      }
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

      let frameAncestors;
      try {
        frameAncestors = await loadEmbedFrameAncestors(url, env?.API_BASE_URL);
      } catch (error) {
        logEmbedPolicyFailure(error);
        frameAncestors = [];
      }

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
          { request, frameAncestors },
        );
      }

      return applySecurityHeaders(
        new Response(document.html, {
          status: document.status,
          headers: document.headers,
        }),
        { request, frameAncestors },
      );
    } catch (err) {
      // Unlike server.js (a local dev server), don't leak the stack trace to
      // a public response.
      const pathname = new URL(request.url).pathname;
      const routeClass = pathname.startsWith("/api/")
        ? "api"
        : pathname.startsWith("/muse/")
          ? "muse"
          : pathname === STORE_MANIFEST_PATH
            ? "manifest"
            : pathname === "/api/country"
              ? "country"
              : embedPolicyPath.test(pathname)
                ? "embed"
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
