import { describe, expect, it } from "vitest";
import { applySecurityHeaders } from "./securityHeaders.js";

describe("Content-Security-Policy", () => {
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
