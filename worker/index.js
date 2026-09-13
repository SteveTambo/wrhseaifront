// Cloudflare Worker entry point for SSR.
//
// This is the Cloudflare equivalent of api/ssr.js (Vercel's Node serverless
// SSR function) and server.js's production branch (self-hosted Express).
// Neither of those runs here — Cloudflare Workers have no long-lived Node
// process and no filesystem, so this uses the Fetch API request/response
// signature and static imports instead of fs.readFileSync/dynamic import().
//
// wrangler.jsonc's `assets` config serves everything in dist/ directly
// (prerendered pages, hashed JS/CSS, sitemap.xml, etc.) without invoking
// this Worker at all. This fetch handler only runs for requests that don't
// match a file in dist/ — routes that weren't known at build time: new
// products/stores created after the last deploy, /verify/:code,
// /collect/:code, /account/*, and anything else dynamic. Same split as
// vercel.json's `{"handle":"filesystem"}` rule.
import ssrTemplate from "../dist/ssr-template.html";
import { render } from "../dist/server/entry-server.js";

export default {
  async fetch(request) {
    try {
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
      // Mirrors api/ssr.js: don't leak the stack trace to a public response.
      console.error(err.stack || err);
      return new Response("Internal Server Error", {
        status: 500,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
  },
};
