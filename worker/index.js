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

export default {
  async fetch(request) {
    try {
      // Per-store manifests, so a pinned storefront opens that storefront
      // (see src/lib/storeManifest.js). Ahead of the SSR path because it
      // answers with JSON, not a page — and it never reaches dist/, so
      // wrangler's asset handler passes it through to here.
      const url = new URL(request.url);
      if (url.pathname === STORE_MANIFEST_PATH) {
        const manifest = buildStoreManifest(url.searchParams);
        if (!manifest) {
          return new Response("Not Found", {
            status: 404,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }
        return new Response(JSON.stringify(manifest), {
          headers: {
            "Content-Type": STORE_MANIFEST_CONTENT_TYPE,
            "Cache-Control": STORE_MANIFEST_CACHE_CONTROL,
          },
        });
      }

      const rendered = await render(request.url);

      if (rendered.response) {
        const location = rendered.response.headers.get("Location") || "/";
        return Response.redirect(new URL(location, request.url), rendered.response.status);
      }

      let html = ssrTemplate.replace(
        '<div id="root"></div>',
        `<div id="root">${rendered.html || ""}</div>`
      );
      // Emotion's extracted styles belong in <head>; without this they'd be
      // inline <style> children next to each styled element, which the
      // client never renders. See src/lib/emotionCache.js.
      if (rendered.css) {
        html = html.replace("</head>", `${rendered.css}</head>`);
      }

      // Not hardcoded 200: entry-server reports 404 when the request fell
      // through to the catch-all route, so an unknown URL is an actual 404
      // rather than a soft one. The body is still the rendered error page,
      // which is what a person should see.
      return new Response(html, {
        status: rendered.status || 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    } catch (err) {
      // Unlike server.js (a local dev server), don't leak the stack trace to
      // a public response.
      console.error(err.stack || err);
      return new Response("Internal Server Error", {
        status: 500,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
  },
};
