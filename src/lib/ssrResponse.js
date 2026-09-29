// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { injectRouteMetaIntoHtml } from "./routeMeta.js";

const NOINDEX_ROUTE = /^\/((store\/private\/)|verify\/|collect\/)/;

/**
 * Shared post-render pipeline for every SSR runtime. Runtime adapters only
 * provide the template/render function and translate this neutral result to
 * Express or Fetch API responses.
 */
export async function renderSsrDocument({ url, template, render }) {
  const rendered = await render(url);

  if (rendered.response) {
    return {
      redirect: {
        status: rendered.response.status,
        location: rendered.response.headers.get("Location") || "/",
      },
    };
  }

  let html = template.replace(
    '<div id="root"></div>',
    `<div id="root">${rendered.html || ""}</div>`,
  );
  if (rendered.css) html = html.replace("</head>", `${rendered.css}</head>`);

  html = injectRouteMetaIntoHtml(html, url);
  const pathname = new URL(url).pathname;
  const headers = { "Content-Type": "text/html; charset=utf-8" };
  if (NOINDEX_ROUTE.test(pathname))
    headers["X-Robots-Tag"] = "noindex, nofollow";

  return { html, status: rendered.status || 200, headers };
}
