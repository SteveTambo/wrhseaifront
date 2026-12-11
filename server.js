import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import {
  STORE_MANIFEST_CACHE_CONTROL,
  STORE_MANIFEST_CONTENT_TYPE,
  STORE_MANIFEST_PATH,
  buildStoreManifest,
} from "./src/lib/storeManifest.js";
import { securityHeadersMiddleware } from "./src/lib/securityHeaders.js";
import { rateLimitMiddleware } from "./src/lib/rateLimit.js";
import { renderSsrDocument } from "./src/lib/ssrResponse.js";

const isProd = process.env.NODE_ENV === "production";
const port = process.env.PORT || 5173;

export async function createServer({
  production = isProd,
  start = true,
  port: listenPort = port,
  trustProxy = process.env.TRUST_PROXY || false,
  allowLighthouseMockApi = false,
} = {}) {
  const app = express();

  // Configure exact proxy IPs/subnets for self-hosting. Direct requests must
  // not choose their rate-limit identity via X-Forwarded-For.
  if (trustProxy === true || trustProxy === "true")
    throw new Error(
      "TRUST_PROXY must list trusted IPs/subnets, not trust every proxy.",
    );
  app.set("trust proxy", trustProxy === "false" ? false : trustProxy);

  // Before every route, so the manifest endpoint and SSR both get headers.
  app.use(
    securityHeadersMiddleware({
      isProd: production,
      allowLighthouseMockApi,
    }),
  );

  let vite;
  if (!production) {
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

  // Per-store manifests (src/lib/storeManifest.js). Before the SSR
  // catch-all, which would answer with HTML.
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

  if (allowLighthouseMockApi) {
    app.get("/api/country", (_req, res) => {
      res.json({ country_code: "KE" });
    });
  }

  // Express 5's path matcher requires a named wildcard. The braced form
  // includes `/` itself as well as every nested frontend route.
  app.use(
    "/{*splat}",
    // Generous: every navigation and crawler hit is an SSR render. Static
    // assets are served before this.
    rateLimitMiddleware({ windowMs: 60_000, max: 300 }),
    async (req, res) => {
      const url = req.originalUrl;

      try {
        let template;
        let render;
        let routeHead;

        if (!production) {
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
          routeHead = JSON.parse(
            fs.readFileSync(path.resolve("dist/route-head.json"), "utf-8"),
          );
        }

        const fullUrl = `${req.protocol}://${req.get("host")}${url}`;
        const document = await renderSsrDocument({
          url: fullUrl,
          template,
          render,
          routeHead,
        });

        if (document.redirect) {
          return res.redirect(
            document.redirect.status,
            document.redirect.location,
          );
        }

        res.status(document.status).set(document.headers).end(document.html);
      } catch (e) {
        if (vite) vite.ssrFixStacktrace(e);
        console.error(e.stack || e);
        res.status(500).type("text/plain").send("Internal Server Error");
      }
    },
  );

  if (!start) return { app, server: null };

  const server = app.listen(listenPort, () => {
    console.log(`SSR server running at http://localhost:${listenPort}`);
  });
  return { app, server };
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  // `npm run serve` serves the production build, so only an explicit
  // NODE_ENV=development gets the Vite middleware. Defaulting on an unset
  // NODE_ENV would ship without CSP or HSTS.
  createServer({
    production: process.env.NODE_ENV !== "development",
    allowLighthouseMockApi: process.argv.includes("--lighthouse-ci"),
  }).catch((err) => {
    console.error(err?.stack || err);
    process.exit(1);
  });
}
