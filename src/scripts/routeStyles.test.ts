import { describe, expect, it } from "vitest";
import {
  PAGE_MODULES,
  buildRouteHeadTable,
  moduleAssets,
  pageModuleKey,
} from "../../scripts/route-styles.mjs";
import { injectHeadTags, routeHeadTags } from "../lib/routeHead.js";

const chunk = (base: string, extra: Record<string, unknown> = {}) => ({
  [`${base}.tsx`]: {
    file: `assets/${base.split("/").pop()}-x.js`,
    css: [`assets/${base.split("/").pop()}-x.css`],
    imports: ["index.html", "_shared.js", "_vendor-react.js"],
    ...extra,
  },
});

const manifest = {
  "index.html": {
    file: "assets/index-a.js",
    isEntry: true,
    css: ["assets/index-a.css"],
    imports: ["_vendor-react.js"],
  },
  "_vendor-react.js": { file: "assets/vendor-react.js" },
  "_shared.js": {
    file: "assets/shared-c.js",
    css: ["assets/shared-c.css"],
    imports: ["_vendor-react.js"],
  },
  ...Object.assign(
    {},
    ...PAGE_MODULES.flatMap(([, base, additionalBases = []]) =>
      [base, ...additionalBases].map((moduleBase) => chunk(moduleBase)),
    ),
  ),
};

describe("route styles", () => {
  it("finds a page module whatever its extension", () => {
    expect(pageModuleKey(manifest, "src/pages/Home/Home")).toBe(
      "src/pages/Home/Home.tsx",
    );
    expect(pageModuleKey(manifest, "src/pages/Nope/Nope")).toBeUndefined();
  });

  it("finds a page chunk that lost its source key by sharing a module with a lazy child", () => {
    const withoutStore = Object.fromEntries(
      Object.entries(manifest).filter(
        ([key]) => key !== "src/pages/Store/Store.tsx",
      ),
    );
    const shared = {
      ...withoutStore,
      "_Store-abc.js": {
        file: "assets/Store-abc.js",
        name: "Store",
        isDynamicEntry: true,
        css: ["assets/Store-abc.css"],
      },
    };
    expect(pageModuleKey(shared, "src/pages/Store/Store")).toBe(
      "_Store-abc.js",
    );
    // Two candidates are ambiguous, so neither is picked.
    const twice = {
      ...shared,
      "_Store-def.js": {
        ...shared["_Store-abc.js"],
        file: "assets/Store-def.js",
      },
    };
    expect(pageModuleKey(twice, "src/pages/Store/Store")).toBeUndefined();
  });

  it("links the page's CSS and its own imports, but not what the entry already loads", () => {
    expect(moduleAssets(manifest, "src/pages/Home/Home")).toEqual({
      css: ["assets/Home-x.css", "assets/shared-c.css"],
      scripts: ["assets/Home-x.js", "assets/shared-c.js"],
    });
  });

  it("fails loudly when a page module is not in the build", () => {
    const rest = { ...manifest };
    delete rest["src/pages/Contact/Contact.tsx"];
    expect(() => buildRouteHeadTable(rest)).toThrow(/Contact/);
  });

  it("builds a table that matches every prerendered and request-time page", () => {
    const table = buildRouteHeadTable(manifest);
    const css = (path: string) => routeHeadTags(table, path);
    expect(css("/")).toContain('href="/assets/Home-x.css"');
    expect(css("/area/food")).toContain('href="/assets/Area-x.css"');
    expect(css("/area/cinema")).toContain(
      '<link rel="preload" as="image" href="/img/area/cinema-graffiti.svg" fetchpriority="high">',
    );
    expect(css("/area/books-and-comics")).not.toContain(
      'rel="preload" as="image"',
    );
    expect(css("/store/acme")).toContain('href="/assets/Store-x.css"');
    expect(css("/store/private/token")).toContain('href="/assets/Store-x.css"');
    expect(css("/product/42")).toContain('href="/assets/Product-x.css"');
    expect(css("/verify/abc")).toContain('href="/assets/Verify-x.css"');
    expect(css("/collect/abc")).toContain('href="/assets/Verify-x.css"');
    expect(css("/login")).toContain('href="/assets/Login-x.css"');
    expect(css("/account/customer/tickets")).toContain(
      'href="/assets/CustomerWorkspace-x.css"',
    );
    expect(css("/account/customer/tickets")).toContain(
      'href="/assets/CustomerWorkspaceTickets-x.css"',
    );
    expect(css("/account/customer/agents")).toContain(
      'href="/assets/CustomerAgentAccess-x.css"',
    );
    expect(css("/account/customer/messages")).toContain(
      'href="/assets/Messages-x.css"',
    );
    expect(css("/account/customer/docs")).toContain(
      'href="/assets/CustomerAgentDocs-x.css"',
    );
    expect(css("/account/customer/orders")).toContain(
      'href="/assets/CustomerWorkspaceOrders-x.css"',
    );
    expect(css("/account/customer/whats-new")).toContain(
      'href="/assets/CustomerWorkspace-x.css"',
    );
    expect(css("/account/customer/whats-new")).toContain(
      'href="/assets/CustomerWorkspaceWhatsNew-x.css"',
    );
    expect(css("/account/store")).toBe("");
  });

  it("renders blocking stylesheet links before chunk preloads", () => {
    const tags = routeHeadTags(buildRouteHeadTable(manifest), "/");
    expect(tags).toContain(
      '<link rel="stylesheet" crossorigin href="/assets/Home-x.css">',
    );
    expect(tags.indexOf("stylesheet")).toBeLessThan(
      tags.indexOf("modulepreload"),
    );
  });

  it("puts the tags at the end of the head, and leaves the page alone without any", () => {
    expect(injectHeadTags("<head><b></b></head>", "<i>")).toBe(
      "<head><b></b><i></head>",
    );
    expect(injectHeadTags("<head></head>", "")).toBe("<head></head>");
    expect(routeHeadTags(undefined, "/")).toBe("");
  });
});
