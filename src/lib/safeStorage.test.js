// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { beforeEach, describe, expect, it, vi } from "vitest";

async function freshStorage() {
  vi.resetModules();
  return import("./safeStorage");
}

describe("safeStorage", () => {
  beforeEach(() => vi.unstubAllGlobals());

  it("reads, writes, and removes local values", async () => {
    const { localStore } = await freshStorage();
    localStore.set("key", "value");
    expect(localStore.get("key")).toBe("value");
    expect(localStore.remove("key")).toBe(true);
    expect(localStore.get("key", "fallback")).toBe("fallback");
  });

  it("falls back when storage rejects access", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    });
    const { localStore } = await freshStorage();
    expect(localStore.get("key", "fallback")).toBe("fallback");
    expect(localStore.set("key", "value")).toBe(false);
    expect(localStore.remove("key")).toBe(false);
  });

  it("uses session storage independently", async () => {
    const { sessionStore } = await freshStorage();
    sessionStore.set("key", "value");
    expect(sessionStore.get("key")).toBe("value");
  });
});
