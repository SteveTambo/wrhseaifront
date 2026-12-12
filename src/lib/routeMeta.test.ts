import { describe, expect, it } from "vitest";
import { getRouteMeta, injectRouteMetaIntoHtml } from "./routeMeta";

describe("getRouteMeta", () => {
  it("uses concise homepage SEO metadata", () => {
    expect(getRouteMeta("/")).toMatchObject({
      title: "Independent brands and direct USDC payments · WRHSE",
      description:
        "Discover independent fashion, beauty, food and other products on WRHSE. Shop from independent stores and pay merchants directly with USDC.",
    });
  });

  it("canonicalises the home page and drops trailing slashes and query strings", () => {
    expect(getRouteMeta("/").canonical).toBe("https://www.wrhse.top/");
    expect(getRouteMeta("/store/vipwc/?ref=x").canonical).toBe(
      "https://www.wrhse.top/store/vipwc",
    );
  });

  it("indexes public storefronts, products and areas", () => {
    for (const [path, title] of [
      ["/store/vipwc", "Store · WRHSE"],
      ["/product/42", "Product · WRHSE"],
      ["/area/food", "Food · WRHSE"],
      ["/area/books-and-comics", "Books and Comics · WRHSE"],
      ["/area/wholesale-and-supplies", "Wholesale and Supplies · WRHSE"],
      ["/what-is-wrhse", "What is WRHSE · WRHSE"],
      ["/what-is-ivana", "What is IVANA · WRHSE"],
      ["/agentic-ai-integration", "Agentic AI for Merchants · WRHSE"],
    ]) {
      const meta = getRouteMeta(path);
      expect(meta.title).toBe(title);
      expect(meta.noindex).toBe(false);
      expect(meta.robots).toBe("index,follow");
    }
  });

  it("keeps the status page out of search engines", () => {
    expect(getRouteMeta("/status")).toMatchObject({
      title: "System status · WRHSE",
      noindex: true,
      robots: "noindex, nofollow",
    });
  });

  it("keeps private stores out of search engines", () => {
    const meta = getRouteMeta("/store/private/abc123");
    expect(meta.title).toBe("Private Store · WRHSE");
    expect(meta).toMatchObject({ noindex: true, robots: "noindex, nofollow" });
  });

  it("keeps ticket and collection codes out of search engines", () => {
    for (const path of ["/verify/TKT-1", "/collect/COL-ABC123"]) {
      expect(getRouteMeta(path)).toMatchObject({
        title: "Ticket & Order Check · WRHSE",
        noindex: true,
      });
    }
  });

  it("keeps Arc payment tokens out of search engines", () => {
    expect(getRouteMeta("/pay/arc/secret-token")).toMatchObject({
      title: "Pay with USDC on Arc · WRHSE",
      noindex: true,
      robots: "noindex, nofollow",
    });
  });

  it("noindexes the account pages that hold no public content", () => {
    for (const path of [
      "/login",
      "/signup",
      "/forgot-password",
      "/reset-password",
      "/messages",
    ]) {
      expect(getRouteMeta(path).noindex).toBe(true);
    }
  });

  it("titles the legal pages individually", () => {
    expect(getRouteMeta("/terms").title).toBe("Terms of Service · WRHSE");
    expect(getRouteMeta("/privacy").title).toBe("Privacy Policy · WRHSE");
    expect(getRouteMeta("/eula").title).toBe(
      "End User License Agreement · WRHSE",
    );
  });

  it("covers account sub-pages and falls back to not found", () => {
    expect(getRouteMeta("/account/orders").title).toBe("Account · WRHSE");
    expect(getRouteMeta("/no-such-page")).toMatchObject({
      title: "Page not found · WRHSE",
      noindex: true,
      robots: "noindex, nofollow",
    });
  });
});

describe("injectRouteMetaIntoHtml", () => {
  const shell = `<html><head>
  <title>WRHSE</title>
  <meta name="description" content="old">
  <link rel="canonical" href="https://www.wrhse.top/">
  <meta property="og:url" content="https://www.wrhse.top/">
  <meta property="og:title" content="old">
  <meta property="og:description" content="old">
  <meta name="twitter:title" content="old">
  <meta name="twitter:description" content="old">
  <meta name="robots" content="index,follow">
</head><body></body></html>`;

  it("rewrites the title, description, canonical, social and robots tags", () => {
    const html = injectRouteMetaIntoHtml(shell, "/store/private/abc");
    expect(html).toContain("<title>Private Store · WRHSE</title>");
    expect(html).toContain(
      '<meta name="description" content="Private storefront on WRHSE, reachable only by the share link."',
    );
    expect(html).toContain(
      '<link rel="canonical" href="https://www.wrhse.top/store/private/abc"',
    );
    expect(html).toContain(
      '<meta property="og:url" content="https://www.wrhse.top/store/private/abc"',
    );
    expect(html).toContain(
      '<meta property="og:title" content="Private Store · WRHSE"',
    );
    expect(html).toContain(
      '<meta property="og:description" content="Private storefront on WRHSE, reachable only by the share link."',
    );
    expect(html).toContain(
      '<meta name="twitter:title" content="Private Store · WRHSE"',
    );
    expect(html).toContain(
      '<meta name="twitter:description" content="Private storefront on WRHSE, reachable only by the share link."',
    );
    expect(html).toContain('<meta name="robots" content="noindex, nofollow"');
  });

  it("adds a robots tag for noindex pages when the shell has none", () => {
    const html = injectRouteMetaIntoHtml(
      "<html><head><title>WRHSE</title></head></html>",
      "/collect/COL-1",
    );
    expect(html).toContain(
      '<head>\n  <meta name="robots" content="noindex, nofollow">',
    );
  });

  it("leaves indexable pages without an added robots tag", () => {
    const html = injectRouteMetaIntoHtml(
      "<html><head><title>x</title></head></html>",
      "/",
    );
    expect(html).not.toContain('name="robots"');
  });
});

describe("route meta hardening", () => {
  it("keeps account pages out of the index", () => {
    const meta = getRouteMeta("/account/store/profile");
    expect(meta.noindex).toBe(true);
    expect(meta.robots).toBe("noindex, nofollow");
  });

  it("treats $ sequences in the URL as literal text", () => {
    const html = injectRouteMetaIntoHtml(
      '<html><head><title>x</title><link rel="canonical" href="https://www.wrhse.top/"></head></html>',
      "/store/x$&y$'z",
    );
    expect(html).toContain('href="https://www.wrhse.top/store/x$&y$\'z"');
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
  });
});
