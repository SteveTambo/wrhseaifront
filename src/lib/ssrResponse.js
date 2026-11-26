// @ts-check
import { injectRouteMetaIntoHtml } from "./routeMeta.js";
import { injectHeadTags, routeHeadTags } from "./routeHead.js";

const NOINDEX_ROUTE =
  /^\/((store\/private\/)|embed\/|verify\/|collect\/|pay\/arc\/)/;

/** @typedef {{ response?: Response, html?: string, css?: string, status?: number }} SsrRenderResult */

/**
 * Shared post-render pipeline for every SSR runtime. Runtime adapters only
 * provide the template/render function and translate this neutral result to
 * Express or Fetch API responses.
 * @param {{ url: string, template: string, render: (url: string) => Promise<SsrRenderResult>, routeHead?: ReadonlyArray<{ pattern: string, tags: string }> }} options
 */
export async function renderSsrDocument({ url, template, render, routeHead }) {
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
    () => `<div id="root">${rendered.html || ""}</div>`,
  );
  const pathname = new URL(url).pathname;
  // The page's own CSS, render-blocking, so the markup never paints bare.
  html = injectHeadTags(html, routeHeadTags(routeHead, pathname));

  // After the route CSS: the client's Emotion cache moves these tags to the
  // end of <head> when it is created, so this is the order the cascade ends
  // up in anyway. Emitting them first would restyle any equal-specificity
  // rule at hydration.
  if (rendered.css)
    html = html.replace("</head>", () => `${rendered.css}</head>`);

  html = injectRouteMetaIntoHtml(html, url);
  /** @type {Record<string, string>} */
  const headers = { "Content-Type": "text/html; charset=utf-8" };
  if (NOINDEX_ROUTE.test(pathname) || rendered.status === 404) {
    headers["X-Robots-Tag"] = "noindex, nofollow";
  }
  if (NOINDEX_ROUTE.test(pathname)) {
    // Secret-URL routes (tickets, collection codes, share tokens).
    headers["Cache-Control"] = "private, no-store";
  }

  return { html, status: rendered.status || 200, headers };
}
