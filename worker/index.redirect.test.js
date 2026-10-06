// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

// Real security headers and SSR pipeline: index.test.js mocks the former as an
// identity, which is why it can't see a redirect's immutable headers.
const render = vi.fn(async () => ({
  response: Response.redirect("https://www.wrhse.top/elsewhere", 302),
}));
vi.mock("../dist/server/entry-server.js", () => ({ render }));
vi.mock("../dist/ssr-template.html", () => ({
  default: '<html><head></head><body><div id="root"></div></body></html>',
}));

const { default: worker } = await import("./index.js");

describe("worker SSR redirects", () => {
  it("answers with the redirect and the security headers, not a 500", async () => {
    const response = await worker.fetch(
      new Request("https://www.wrhse.top/old", {
        headers: { "cf-connecting-ip": "203.0.113.9" },
      }),
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe(
      "https://www.wrhse.top/elsewhere",
    );
    expect(response.headers.get("X-Frame-Options")).toBe("DENY");
  });
});
