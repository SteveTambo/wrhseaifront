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
  it("links the page's stylesheet from the head, after the rendered CSS", async () => {
    const { html } = await renderSsrDocument({
      url: "https://www.wrhse.top/product/42",
      template,
      render,
      routeHead,
    });
    expect(html).toContain("<main>page</main>");
    const head = (html ?? "").slice(0, (html ?? "").indexOf("</head>"));
    expect(head).toContain('href="/assets/Product-x.css"');
    expect(head.indexOf("<style>")).toBeLessThan(head.indexOf("Product-x.css"));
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
});
