import fs from "node:fs";
import path from "node:path";
import express from "express";
import {
  STORE_MANIFEST_CACHE_CONTROL,
  STORE_MANIFEST_CONTENT_TYPE,
  STORE_MANIFEST_PATH,
  buildStoreManifest,
} from "./src/lib/storeManifest.js";

const isProd = process.env.NODE_ENV === "production";
const port = process.env.PORT || 5173;

async function createServer() {
  const app = express();

  let vite;
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
    });
    app.use(vite.middlewares);
  } else {
    const compression = (await import("compression").catch(() => null))?.default;
    if (compression) app.use(compression());
    const sirv = (await import("sirv")).default;
    app.use(
      sirv("dist", {
        extensions: [],
        gzip: true,
        single: false,
      })
    );
  }

  // Per-store manifests, so a pinned storefront opens that storefront
  // rather than the marketplace front page — see src/lib/storeManifest.js.
  // Registered before the SSR catch-all below, which would otherwise
  // answer it with HTML.
  app.get(STORE_MANIFEST_PATH, (req, res) => {
    const manifest = buildStoreManifest(new URL(req.originalUrl, "http://localhost").searchParams);
    if (!manifest) return res.status(404).type("text/plain").send("Not Found");
    return res
      .type(STORE_MANIFEST_CONTENT_TYPE)
      .set("Cache-Control", STORE_MANIFEST_CACHE_CONTROL)
      .send(JSON.stringify(manifest));
  });

  // Express 5's path matcher requires a named wildcard. The braced form
  // includes `/` itself as well as every nested frontend route.
  app.use("/{*splat}", async (req, res) => {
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
        template = fs.readFileSync(path.resolve("dist/ssr-template.html"), "utf-8");
        render = (await import("./dist/server/entry-server.js")).render;
      }

      const fullUrl = `${req.protocol}://${req.get("host")}${url}`;
      const rendered = await render(fullUrl);

      if (rendered.response) {
        return res.redirect(rendered.response.status, rendered.response.headers.get("Location"));
      }

      let html = template.replace('<div id="root"></div>', `<div id="root">${rendered.html || ""}</div>`);
      // See src/lib/emotionCache.js — these belong in <head>, not as inline
      // <style> children the client never renders.
      if (rendered.css) {
        html = html.replace("</head>", `${rendered.css}</head>`);
      }
      res.status(200).set({ "Content-Type": "text/html" }).end(html);
    } catch (e) {
      if (vite) vite.ssrFixStacktrace(e);
      console.error(e.stack);
      res.status(500).end(e.stack);
    }
  });

  app.listen(port, () => {
    console.log(`SSR server running at http://localhost:${port}`);
  });
}

createServer();
