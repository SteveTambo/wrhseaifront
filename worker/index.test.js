// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const render = vi.fn();
const template = '<html><head></head><body><div id="root"></div></body></html>';
const countryResponse = vi.fn(() => new Response("KE"));
const buildStoreManifest = vi.fn();
const applySecurityHeaders = vi.fn((response) => response);
const injectRouteMetaIntoHtml = vi.fn((html) => html);

vi.mock("./country.js", () => ({ countryResponse }));
vi.mock("../dist/server/entry-server.js", () => ({ render }));
vi.mock("../dist/ssr-template.html", () => ({ default: template }));
vi.mock("../src/lib/storeManifest.js", () => ({
  STORE_MANIFEST_CACHE_CONTROL: "public, max-age=60",
  STORE_MANIFEST_CONTENT_TYPE: "application/manifest+json",
  STORE_MANIFEST_PATH: "/app.webmanifest",
  buildStoreManifest,
}));
vi.mock("../src/lib/securityHeaders.js", () => ({
  applySecurityHeaders,
}));
vi.mock("../src/lib/rateLimit.js", () => ({
  createRateLimiter: () => () => ({ allowed: true, retryAfterSeconds: 0 }),
}));
vi.mock("../src/lib/routeMeta.js", () => ({ injectRouteMetaIntoHtml }));

describe("Cloudflare worker", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    buildStoreManifest.mockReturnValue({ name: "Acme" });
    render.mockResolvedValue({
      status: 200,
      html: "<main>hello</main>",
      css: "",
    });
  });

  it("serves country and manifest endpoints before SSR", async () => {
    const { default: worker } = await import("./index.js");

    const country = await worker.fetch(
      new Request("https://example.com/api/country"),
    );
    expect(country.status).toBe(200);
    expect(countryResponse).toHaveBeenCalled();

    const manifest = await worker.fetch(
      new Request("https://example.com/app.webmanifest?start=%2Fstore%2Facme"),
    );
    expect(manifest.status).toBe(200);
    expect(await manifest.json()).toEqual({ name: "Acme" });
    expect(render).not.toHaveBeenCalled();
  });

  it("proxies API requests through the storefront origin", async () => {
    const originalFetch = globalThis.fetch;
    let upstreamRequest;
    const apiFetch = vi.fn(async (request) => {
      upstreamRequest = request;
      const response = new Response(JSON.stringify({ status: "pending" }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Set-Cookie": "session=test; Domain=.wrhse.top; HttpOnly",
        },
      });
      Object.defineProperty(response, "headers", {
        value: new Proxy(response.headers, {
          get(target, property) {
            const value = Reflect.get(target, property, target);
            return typeof value === "function" ? value.bind(target) : value;
          },
          set() {
            throw new TypeError("Upstream response headers are immutable");
          },
        }),
      });
      return response;
    });
    globalThis.fetch = apiFetch;
    try {
      const { default: worker } = await import("./index.js");
      const request = new Request(
        "https://www.wrhse.top/api/webthree/evm/status?preview=true",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer test",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ checkoutToken: "test" }),
        },
      );
      const response = await worker.fetch(request, {
        API_BASE_URL: "https://api.wrhse.top/api",
      });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ status: "pending" });
      expect(response.headers.get("set-cookie")).toContain("session=test");
      expect(upstreamRequest.url).toBe(
        "https://api.wrhse.top/api/webthree/evm/status?preview=true",
      );
      expect(upstreamRequest.method).toBe("POST");
      expect(upstreamRequest.headers.get("authorization")).toBe("Bearer test");
      expect(apiFetch).toHaveBeenCalledOnce();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("renders dynamic SSR pages and returns route status", async () => {
    const { default: worker } = await import("./index.js");

    const response = await worker.fetch(
      new Request("https://example.com/store/new-shop"),
    );

    expect(response.status).toBe(200);
    expect(await response.text()).toContain("<main>hello</main>");
    expect(render).toHaveBeenCalledWith("https://example.com/store/new-shop");
    expect(injectRouteMetaIntoHtml).toHaveBeenCalled();
  });

  it("uses verified API origins only for dedicated embed routes", async () => {
    const originalFetch = globalThis.fetch;
    const apiFetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            data: { origins: ["https://merchant.example"] },
          }),
          { headers: { "Content-Type": "application/json" } },
        ),
    );
    globalThis.fetch = apiFetch;
    try {
      const { default: worker } = await import("./index.js");
      const request = new Request("https://www.wrhse.top/embed/store/shop-a");
      await worker.fetch(request, {
        API_BASE_URL: "https://api.wrhse.top/api/",
      });
      expect(apiFetch).toHaveBeenCalledWith(
        "https://api.wrhse.top/api/stores/embed-policy/store/shop-a",
        { headers: { Accept: "application/json" } },
      );
      expect(applySecurityHeaders).toHaveBeenLastCalledWith(
        expect.any(Response),
        {
          request,
          frameAncestors: ["https://merchant.example"],
        },
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("fails closed when the embed policy endpoint is unavailable", async () => {
    const originalFetch = globalThis.fetch;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    globalThis.fetch = vi.fn(async () => new Response(null, { status: 503 }));
    try {
      const { default: worker } = await import("./index.js");
      const request = new Request("https://www.wrhse.top/embed/product/42");
      await worker.fetch(request, {
        API_BASE_URL: "https://api.wrhse.top/api",
      });
      expect(applySecurityHeaders).toHaveBeenLastCalledWith(
        expect.any(Response),
        { request, frameAncestors: [] },
      );
      expect(log).toHaveBeenCalledWith(
        expect.stringContaining('"event":"embed_policy_failed"'),
      );
    } finally {
      globalThis.fetch = originalFetch;
      log.mockRestore();
    }
  });

  it("returns 404 SSR responses and noindex for verification routes", async () => {
    render.mockResolvedValueOnce({
      status: 404,
      html: "<main>not found</main>",
      css: "",
    });
    const { default: worker } = await import("./index.js");

    const response = await worker.fetch(
      new Request("https://example.com/verify/code-1"),
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("turns unexpected SSR failures into a safe 500 response", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    render.mockRejectedValueOnce(new Error("secret stack"));
    const { default: worker } = await import("./index.js");

    const response = await worker.fetch(
      new Request("https://example.com/store/broken"),
    );

    expect(response.status).toBe(500);
    expect(await response.text()).toBe("Internal Server Error");
    const event = JSON.parse(log.mock.calls[0][0]);
    expect(event).toMatchObject({
      event: "worker_request_failed",
      routeClass: "ssr",
      method: "GET",
      errorType: "Error",
    });
    expect(response.headers.get("X-Request-Id")).toBe(event.requestId);
    expect(log.mock.calls[0][0]).not.toContain("secret stack");
    expect(log.mock.calls[0][0]).not.toContain("/store/broken");
    log.mockRestore();
  });
});
