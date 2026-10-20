import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cloudinaryUrl } from "./cloudinaryImage";

const source = fs.readFileSync(
  path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../public/early-catalog.js",
  ),
  "utf8",
);
const photo =
  "https://res.cloudinary.com/demo/image/upload/v1/catalog/product.jpg";

async function run() {
  new Function(source)();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function configurePage(/** @type {string} */ pathname) {
  document.head.innerHTML =
    '<meta name="api-base-url" content="https://api.example.test/api">';
  window.history.pushState({}, "", pathname);
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.head.innerHTML = "";
  window.history.pushState({}, "", "/");
  delete window.__WRHSE_EARLY_PRODUCT__;
});

describe("public/early-catalog.js", () => {
  it("fetches and preloads a public product image before the app boots", async () => {
    configurePage("/product/42");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ data: { id: 42, title: "Product", img: photo } }),
      }),
    );

    await run();

    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.test/api/products/42",
      expect.objectContaining({ credentials: "omit" }),
    );
    expect(window.__WRHSE_EARLY_PRODUCT__?.data.title).toBe("Product");
    const link = document.head.querySelector('link[rel="preload"]');
    expect(link?.getAttribute("href")).toBe(cloudinaryUrl(photo, 1000));
    expect(link?.getAttribute("imagesizes")).toBe(
      "(max-width: 800px) calc(100vw - 32px), 45vw",
    );
  });

  it("starts the first public store product request from the route slug", async () => {
    configurePage("/store/demo-shop");
    const request = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [{ id: 1, img: photo }] }),
    });
    vi.stubGlobal("fetch", request);

    await run();

    const url = new URL(request.mock.calls[0][0]);
    expect(url.pathname).toBe("/api/products");
    expect(url.searchParams.get("tenantSlug")).toBe("demo-shop");
    expect(
      document.head.querySelector('link[rel="preload"]')?.getAttribute("href"),
    ).toBe(cloudinaryUrl(photo, 400));
  });

  it("skips private product links and pages without an API base", async () => {
    configurePage("/product/42?store=private-token");
    const request = vi.fn();
    vi.stubGlobal("fetch", request);

    await run();

    expect(request).not.toHaveBeenCalled();
    expect(document.head.querySelector('link[rel="preload"]')).toBeNull();
  });
});
