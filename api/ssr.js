// Vercel serverless entry point for SSR.
//
// server.js (Express) is what `npm run serve` uses for local/self-hosted
// production. It's never invoked on Vercel — there's no long-lived process
// there, only functions. This file is the Vercel equivalent: same render()
// from the same SSR build, same template-swap, adapted to the plain
// (req, res) signature Vercel's Node runtime calls functions with.
//
// vercel.json's `{"handle":"filesystem"}` rule means this only runs for
// requests that don't already match a file in `dist` (prerendered pages,
// hashed assets, etc.) — so this specifically handles routes that weren't
// known at build time: new products/stores created after the last deploy,
// /verify/:code, /collect/:code, /account/*, and anything else dynamic.
//
// dist/server/** and dist/ssr-template.html must be present in this
// function's bundle — see the `functions.includeFiles` entry in
// vercel.json. Vercel's file tracer can't see the dynamic `import()` below
// on its own, since the path isn't a static string literal it can analyze.

import fs from "node:fs";
import path from "node:path";

let renderPromise;
function getRender() {
  if (!renderPromise) {
    renderPromise = import("../dist/server/entry-server.js").then((mod) => mod.render);
  }
  return renderPromise;
}

const templatePath = path.join(process.cwd(), "dist", "ssr-template.html");

export default async function handler(req, res) {
  try {
    const render = await getRender();
    const template = fs.readFileSync(templatePath, "utf-8");

    const host = req.headers["x-forwarded-host"] || req.headers.host;
    const proto = req.headers["x-forwarded-proto"] || "https";
    const fullUrl = `${proto}://${host}${req.url}`;

    const rendered = await render(fullUrl);

    if (rendered.response) {
      res.statusCode = rendered.response.status;
      res.setHeader("Location", rendered.response.headers.get("Location") || "/");
      res.end();
      return;
    }

    let html = template.replace('<div id="root"></div>', `<div id="root">${rendered.html || ""}</div>`);
    // See src/lib/emotionCache.js — these belong in <head>, not as inline
    // <style> children the client never renders.
    if (rendered.css) {
      html = html.replace("</head>", `${rendered.css}</head>`);
    }
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(html);
  } catch (e) {
    // Mirrors server.js's behavior but without leaking the stack trace to
    // the client — this is public-facing on Vercel, not a local dev server.
    console.error(e);
    res.statusCode = 500;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Internal Server Error");
  }
}
