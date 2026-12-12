import { describe, expect, it } from "vitest";
import {
  applySecurityHeaders,
  securityHeadersMiddleware,
} from "./securityHeaders.js";

describe("Content-Security-Policy", () => {
  it("restricts images to first-party, inline data/blob, and Cloudinary", () => {
    const response = applySecurityHeaders(new Response("page"));
    const csp = response.headers.get("Content-Security-Policy") || "";
    const imageDirective = csp
      .split(";")
      .map((directive) => directive.trim())
      .find((directive) => directive.startsWith("img-src "));
    expect(imageDirective).toBe(
      "img-src 'self' data: blob: https://res.cloudinary.com",
    );
    expect(csp).toContain("style-src 'self' 'unsafe-inline'");
  });

  it("allows the local Lighthouse API only when its server opts in", () => {
    const getPolicy = (allowLighthouseMockApi: boolean) => {
      const headers = new Map<string, string>();
      const middleware = securityHeadersMiddleware({
        isProd: true,
        allowLighthouseMockApi,
      });
      middleware(
        {} as never,
        {
          setHeader: (name: string, value: string) => headers.set(name, value),
        } as never,
        () => undefined,
      );
      return headers.get("Content-Security-Policy") || "";
    };

    expect(getPolicy(false)).not.toContain("http://127.0.0.1:4175");
    expect(getPolicy(true)).toContain(
      "connect-src http://127.0.0.1:4175 'self'",
    );
  });

  it("allows WalletConnect verification frames without broadening frame sources", () => {
    const response = applySecurityHeaders(new Response("page"));
    const csp = response.headers.get("Content-Security-Policy") || "";
    expect(csp).toContain(
      "frame-src https://upload-widget.cloudinary.com https://verify.walletconnect.org",
    );
    const connect = csp
      .split(";")
      .map((directive) => directive.trim())
      .find((directive) => directive.startsWith("connect-src "));
    expect(connect).toContain("https://*.g.alchemy.com");
    expect(connect).toContain("wss://relay.walletconnect.org");
    expect(connect).toContain("wss://relay.walletconnect.org");
  });
});

describe("embed response framing policy", () => {
  it("allows only the supplied exact HTTPS origins on an embed response", () => {
    const response = applySecurityHeaders(new Response("embed"), {
      request: new Request("https://www.wrhse.top/embed/store/shop"),
      frameAncestors: ["https://shop.example.com", "https://shop.example.org"],
    });
    const csp = response.headers.get("Content-Security-Policy") || "";
    expect(response.headers.get("X-Frame-Options")).toBeNull();
    expect(csp).toContain(
      "frame-ancestors https://shop.example.com https://shop.example.org",
    );
    expect(csp).not.toContain("frame-ancestors 'none'");
  });

  it("keeps the normal deny policy when there are no verified domains", () => {
    const response = applySecurityHeaders(new Response("embed"), {
      request: new Request("https://www.wrhse.top/embed/store/shop"),
      frameAncestors: [],
    });
    expect(response.headers.get("X-Frame-Options")).toBe("DENY");
    expect(response.headers.get("Content-Security-Policy")).toContain(
      "frame-ancestors 'none'",
    );
  });

  it("rejects malformed, non-HTTPS and non-origin ancestor values", () => {
    for (const origin of [
      "http://shop.example.com",
      "https://shop.example.com/path",
      "https://shop.example.com; frame-ancestors *",
    ]) {
      expect(() =>
        applySecurityHeaders(new Response("embed"), {
          frameAncestors: [origin],
        }),
      ).toThrow();
    }
  });
});
