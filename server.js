import fs from "node:fs";
import path from "node:path";
import express from "express";
import {
  STORE_MANIFEST_CACHE_CONTROL,
  STORE_MANIFEST_CONTENT_TYPE,
  STORE_MANIFEST_PATH,
  buildStoreManifest,
} from "./src/lib/storeManifest.js";
import { securityHeadersMiddleware } from "./src/lib/securityHeaders.js";
import { rateLimitMiddleware } from "./src/lib/rateLimit.js";
import { injectRouteMetaIntoHtml } from "./src/lib/routeMeta.js";

const isProd = process.env.NODE_ENV === "production";
const port = process.env.PORT || 5173;

async function createServer() {
  const app = express();

  // This server almost always sits behind a proxy/load balancer (Render,
  // Cloudflare, etc.) in any real deployment — without this, req.ip is the
  // proxy's own address, and the rate limiter below would bucket every
  // visitor together under one "IP". Harmless for local `npm run serve`.
  app.set("trust proxy", true);

  // Storefront hardening only — see src/lib/securityHeaders.js for why the
  // CSP is scoped the way it is, and why this is not the payment trust
  // boundary. Registered before every route so it applies to the manifest
  // endpoint and the SSR catch-all alike.
  app.use(securityHeadersMiddleware({ isProd }));

  let vite;
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
    });
    app.use(vite.middlewares);
  } else {
    const compression = (await import("compression").catch(() => null))
      ?.default;
    if (compression) app.use(compression());
    const sirv = (await import("sirv")).default;
    app.use(
      sirv("dist", {
        extensions: [],
        gzip: true,
        single: false,
      }),
    );
  }

  // Per-store manifests, so a pinned storefront opens that storefront
  // rather than the marketplace front page — see src/lib/storeManifest.js.
  // Registered before the SSR catch-all below, which would otherwise
  // answer it with HTML.
  app.get(
    STORE_MANIFEST_PATH,
    // Modest limit: a pinned storefront (PWA/Android shell) re-fetches its
    // own manifest on every cold start, so this needs headroom above
    // normal per-visitor traffic, not just abuse.
    rateLimitMiddleware({ windowMs: 60_000, max: 120 }),
    (req, res) => {
      const manifest = buildStoreManifest(
        new URL(req.originalUrl, "http://localhost").searchParams,
      );
      if (!manifest)
        return res.status(404).type("text/plain").send("Not Found");
      return res
        .type(STORE_MANIFEST_CONTENT_TYPE)
        .set("Cache-Control", STORE_MANIFEST_CACHE_CONTROL)
        .send(JSON.stringify(manifest));
    },
  );

  // Express 5's path matcher requires a named wildcard. The braced form
  // includes `/` itself as well as every nested frontend route.
  app.use(
    "/{*splat}",
    // Generous limit: this gates every page navigation a shopper makes
    // (each one triggers a real SSR render), plus SEO/crawler traffic —
    // not just abuse. Static assets never reach this: sirv (prod) or
    // Vite's own middleware (dev) answers those first.
    rateLimitMiddleware({ windowMs: 60_000, max: 300 }),
    async (req, res) => {
      const url = req.originalUrl;

      try {
        let template;
        let render;

        if (!isProd) {
          template = fs.readFileSync(path.resolve("index.html"), "utf-8");
          template = await vite.transformIndexHtml(url, template);
          render = (await vite.ssrLoadModule("/src/entry-server.jsx")).render;
        } else {
          // `dist/index.html` is replaced with the pre-rendered home page at
          // build time. Keep a separate untouched shell for runtime SSR so a
          // dynamic route never inherits the home page's HTML.
          template = fs.readFileSync(
            path.resolve("dist/ssr-template.html"),
            "utf-8",
          );
          render = (await import("./dist/server/entry-server.js")).render;
        }

        const fullUrl = `${req.protocol}://${req.get("host")}${url}`;
        const rendered = await render(fullUrl);

        if (rendered.response) {
          return res.redirect(
            rendered.response.status,
            rendered.response.headers.get("Location"),
          );
        }

        let html = template.replace(
          '<div id="root"></div>',
          `<div id="root">${rendered.html || ""}</div>`,
        );
        // See src/lib/emotionCache.js — these belong in <head>, not as inline
        // <style> children the client never renders.
        if (rendered.css) {
          html = html.replace("</head>", `${rendered.css}</head>`);
        }
        const nextHtml = injectRouteMetaIntoHtml(html, fullUrl);
        const urlPath = new URL(fullUrl).pathname;
        if (/^\/((store\/private\/)|verify\/|collect\/)/.test(urlPath)) {
          res.set("X-Robots-Tag", "noindex, nofollow");
        }
        res
          .status(rendered.status || 200)
          .set({ "Content-Type": "text/html; charset=utf-8" })
          .end(nextHtml);
      } catch (e) {
        if (vite) vite.ssrFixStacktrace(e);
        console.error(e.stack || e);
        res.status(500).type("text/plain").send("Internal Server Error");
      }
    },
  );

  app.listen(port, () => {
    console.log(`SSR server running at http://localhost:${port}`);
  });
}

createServer();
