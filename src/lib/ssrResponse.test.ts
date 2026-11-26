import { describe, expect, it } from "vitest";
import { renderSsrDocument } from "./ssrResponse.js";

const template =
  '<html><head><title>t</title></head><body><div id="root"></div></body></html>';
const render = async () => ({
  html: "<main>page</main>",
  css: "<style>a{}</style>",
});
const routeHead = [
  {
    pattern: "^\\/product\\/[^/]+$",
    tags: '<link rel="stylesheet" crossorigin href="/assets/Product-x.css">',
  },
];

describe("renderSsrDocument route styles", () => {
  it("links the page's stylesheet from the head, before the rendered CSS", async () => {
    const { html } = await renderSsrDocument({
      url: "https://www.wrhse.top/product/42",
      template,
      render,
      routeHead,
    });
    expect(html).toContain("<main>page</main>");
    const head = (html ?? "").slice(0, (html ?? "").indexOf("</head>"));
    expect(head).toContain('href="/assets/Product-x.css"');
    // Emotion's client cache moves the server's <style> tags to the end of
    // <head>; emitting them last keeps the cascade the same before and after.
    expect(head.indexOf("Product-x.css")).toBeLessThan(head.indexOf("<style>"));
  });

  it("adds nothing for pages the table does not cover, or without a table", async () => {
    const other = await renderSsrDocument({
      url: "https://www.wrhse.top/account/store",
      template,
      render,
      routeHead,
    });
    expect(other.html).not.toContain("Product-x.css");
    const none = await renderSsrDocument({
      url: "https://www.wrhse.top/product/42",
      template,
      render,
    });
    expect(none.html).not.toContain("stylesheet");
  });

  it("marks rendered 404 responses as not indexable", async () => {
    const { status, headers } = await renderSsrDocument({
      url: "https://www.wrhse.top/no-such-page",
      template,
      render: async () => ({ html: "<main>not found</main>", status: 404 }),
    });
    expect(status).toBe(404);
    expect(headers).toMatchObject({
      "X-Robots-Tag": "noindex, nofollow",
    });
    expect(headers).not.toHaveProperty("Cache-Control");
  });

  it("keeps embed HTML out of search indexes and caches", async () => {
    const { headers } = await renderSsrDocument({
      url: "https://www.wrhse.top/embed/store/shop-a",
      template,
      render,
    });
    expect(headers).toMatchObject({
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "private, no-store",
    });
  });

  it("keeps Arc payment pages private and uncached", async () => {
    const { headers } = await renderSsrDocument({
      url: "https://www.wrhse.top/pay/arc/secret-token",
      template,
      render,
    });
    expect(headers).toMatchObject({
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "private, no-store",
    });
  });
});
