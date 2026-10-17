// @ts-check
// storeManifest: the manifest a pinned storefront is installed from.
//
// Two things are being pinned down here. One is the behaviour: start_url
// has to be the store, scope has to be the whole marketplace, and the id
// has to differ per store or a second pin replaces the first. The other is
// the input handling — these parameters come off a URL anyone can type, so
// what the endpoint refuses matters as much as what it returns.

import { describe, it, expect } from "vitest";

import { buildStoreManifest, storeManifestHref } from "./storeManifest";

/**
 * @param {string | Record<string, string>} query
 * @returns {NonNullable<ReturnType<typeof buildStoreManifest>>}
 */
const build = (query) => {
  const manifest = buildStoreManifest(new URLSearchParams(query));
  if (!manifest) throw new Error("Expected a valid store manifest");
  return manifest;
};

/**
 * @param {Parameters<typeof storeManifestHref>[0]} options
 */
const hrefForStore = (options) => {
  const href = storeManifestHref(options);
  if (!href) throw new Error("Expected a valid store manifest URL");
  return href;
};

const LOGO =
  "https://res.cloudinary.com/t0aqeu0v/image/upload/v1/store-logo.png";

describe("storeManifestHref", () => {
  it("carries the store's own route, name and logo", () => {
    const href = hrefForStore({
      path: "/store/vip-women-s-club",
      name: "VIP Women's Club",
      logoUrl: LOGO,
    });
    const url = new URL(href, "https://www.wrhse.top");
    expect(url.pathname).toBe("/app.webmanifest");
    expect(url.searchParams.get("start")).toBe("/store/vip-women-s-club");
    expect(url.searchParams.get("name")).toBe("VIP Women's Club");
    expect(url.searchParams.get("icon")).toBe(LOGO);
  });

  it("round-trips through the builder", () => {
    const href = hrefForStore({
      path: "/store/habix-technoogies",
      name: "VIPWC",
    });
    const manifest = build(new URL(href, "https://www.wrhse.top").search);
    expect(manifest.start_url).toBe("/store/habix-technoogies");
    expect(manifest.name).toBe("VIPWC");
  });

  it("is null before the store has loaded", () => {
    expect(storeManifestHref({ path: undefined, name: "VIPWC" })).toBeNull();
  });
});

describe("buildStoreManifest", () => {
  it("launches at the store, but scopes the whole marketplace", () => {
    const manifest = build({ start: "/store/vipwc", name: "VIPWC" });
    expect(manifest.start_url).toBe("/store/vipwc");
    // A store-only scope would push product pages, the cart and checkout
    // out of the installed app and into a browser tab mid-purchase.
    expect(manifest.scope).toBe("/");
  });

  it("gives each store its own id, so pins don't replace each other", () => {
    expect(build({ start: "/store/one" }).id).toBe("/store/one");
    expect(build({ start: "/store/two" }).id).not.toBe("/store/one");
  });

  it("pins a private store by its share link", () => {
    const manifest = build({ start: "/store/private/rK4pQmZ1tYcNw6HfZLb2A" });
    expect(manifest.start_url).toBe("/store/private/rK4pQmZ1tYcNw6HfZLb2A");
  });

  it("builds square, padded icons from the store's logo", () => {
    const { icons } = build({ start: "/store/vipwc", icon: LOGO });
    expect(icons).toHaveLength(3);
    expect(icons[0].src).toContain(
      "/upload/w_192,h_192,c_pad,b_white,q_auto,f_png/",
    );
    expect(icons.map((i) => i.purpose)).toEqual(["any", "any", "maskable"]);
  });

  it("falls back to WRHSE's icons when the store has no logo", () => {
    const { icons } = build({ start: "/store/vipwc" });
    expect(icons[0].src).toBe("/icons/icon-192.png");
  });

  it("shortens a long name for the home-screen label, keeping the full one", () => {
    const manifest = build({
      start: "/store/vipwc",
      name: "VIP Women's Club Nairobi",
    });
    expect(manifest.name).toBe("VIP Women's Club Nairobi");
    expect(manifest.short_name).toBe("VIP Women's…");
    expect(manifest.short_name).toHaveLength(12);
  });

  describe("untrusted input", () => {
    it("refuses a start_url that isn't a store route", () => {
      expect(
        buildStoreManifest(new URLSearchParams({ start: "/account/payments" })),
      ).toBeNull();
      expect(buildStoreManifest(new URLSearchParams())).toBeNull();
    });

    it("refuses an absolute or protocol-relative start_url", () => {
      expect(
        buildStoreManifest(
          new URLSearchParams({ start: "https://evil.example/store/x" }),
        ),
      ).toBeNull();
      expect(
        buildStoreManifest(new URLSearchParams({ start: "//evil.example" })),
      ).toBeNull();
      expect(
        buildStoreManifest(
          new URLSearchParams({ start: "/store/../../account" }),
        ),
      ).toBeNull();
    });

    it("ignores an icon that isn't a Cloudinary upload", () => {
      const { icons } = build({
        start: "/store/vipwc",
        icon: "https://evil.example/logo.png",
      });
      expect(icons).toEqual(build({ start: "/store/vipwc" }).icons);
    });

    it("strips control characters and clamps the name", () => {
      const manifest = build({
        start: "/store/vipwc",
        name: `VIPWC\n\u0000 Nairobi`,
      });
      expect(manifest.name).toBe("VIPWC Nairobi");
      expect(
        build({ start: "/store/vipwc", name: "x".repeat(200) }).name,
      ).toHaveLength(60);
    });

    it("falls back to WRHSE for an empty name rather than an empty install prompt", () => {
      expect(build({ start: "/store/vipwc", name: "   " }).name).toBe("WRHSE");
    });
  });
});
