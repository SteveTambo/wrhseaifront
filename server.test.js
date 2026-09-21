// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";

describe("production SSR server", () => {
  let server;

  afterEach(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
      server = null;
    }
  });

  it("serves a valid per-store manifest with security headers", async () => {
    const { createServer } = await import("./server.js");
    const result = await createServer({ production: true, start: true, port: 0 });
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
    const result = await createServer({ production: true, start: true, port: 0 });
    server = result.server;
    const address = server.address();

    const response = await fetch(
      `http://127.0.0.1:${address.port}/app.webmanifest?start=%2Fadmin`,
    );
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not Found");
  });
});
