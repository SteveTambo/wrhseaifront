// @vitest-environment node
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

// CI runs tests before building dist/. Keep the real static middleware,
// but serve a checked-in fixture rather than depending on a previous build.
vi.mock("sirv", async (importOriginal) => {
  const { default: sirv } = await importOriginal();
  return {
    default: (_directory, options) =>
      sirv(
        fileURLToPath(new URL("./src/test/fixtures/static/", import.meta.url)),
        options,
      ),
  };
});

describe("production SSR server", () => {
  it("ignores spoofed forwarding headers by default", async () => {
    const { createServer } = await import("./server.js");
    const result = await createServer({ production: true, start: false });
    expect(result.app.get("trust proxy fn")("203.0.113.1", 0)).toBe(false);
    await expect(
      createServer({ production: true, start: false, trustProxy: "true" }),
    ).rejects.toThrow("trusted IPs/subnets");
    const proxied = await createServer({
      production: true,
      start: false,
      trustProxy: "loopback",
    });
    expect(proxied.app.get("trust proxy fn")("127.0.0.1", 0)).toBe(true);
    expect(proxied.app.get("trust proxy fn")("203.0.113.1", 0)).toBe(false);
  });
  let server;

  afterEach(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
      server = null;
    }
  });

  it("serves a valid per-store manifest with security headers", async () => {
    const { createServer } = await import("./server.js");
    const result = await createServer({
      production: true,
      start: true,
      port: 0,
    });
    server = result.server;
    const address = server.address();
    const base = `http://127.0.0.1:${address.port}`;

    const response = await fetch(
      `${base}/app.webmanifest?start=%2Fstore%2Facme&name=Acme`,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/manifest\+json/);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");

    const manifest = await response.json();
    expect(manifest.start_url).toBe("/store/acme");
    expect(manifest.name).toBe("Acme");
  });

  it("returns 404 for an invalid manifest route", async () => {
    const { createServer } = await import("./server.js");
    const result = await createServer({
      production: true,
      start: true,
      port: 0,
    });
    server = result.server;
    const address = server.address();

    const response = await fetch(
      `http://127.0.0.1:${address.port}/app.webmanifest?start=%2Fadmin`,
    );
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not Found");
  });

  it("serves a deterministic country lookup for Lighthouse only", async () => {
    const { createServer } = await import("./server.js");
    const result = await createServer({
      production: true,
      start: true,
      port: 0,
      allowLighthouseMockApi: true,
    });
    server = result.server;

    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/country`,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ country_code: "KE" });
  });

  it("serves static files with security headers", async () => {
    const { createServer } = await import("./server.js");
    const result = await createServer({
      production: true,
      start: true,
      port: 0,
    });
    server = result.server;

    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/fixture.txt`,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect((await response.text()).trim()).toBe("Static asset fixture.");
  });
});
