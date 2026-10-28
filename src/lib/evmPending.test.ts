import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearEvmAttempt, readEvmAttempt } from "./evmPending";

const KEY = "wrhse.multichain.checkout";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("EVM attempt storage recovery", () => {
  it("keeps storage inaccessible state fail-closed even if sessionStorage has an attempt", () => {
    const attempt = {
      key: "attempt-1",
      fingerprint: "fingerprint-1",
      request: { paymentChain: "base" },
    };
    sessionStorage.setItem(KEY, JSON.stringify(attempt));
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new DOMException("Blocked", "SecurityError");
      },
    });

    expect(readEvmAttempt()).toMatchObject({ unreadable: true });
  });

  it("keeps ambiguous inaccessible storage fail-closed", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new DOMException("Blocked", "SecurityError");
      },
    });

    expect(readEvmAttempt()).toMatchObject({ unreadable: true });
  });

  it("clears the accessible store even if the other store throws", () => {
    sessionStorage.setItem(KEY, "saved");
    vi.stubGlobal("localStorage", {
      removeItem: () => {
        throw new DOMException("Blocked", "SecurityError");
      },
    });

    expect(() => clearEvmAttempt()).not.toThrow();
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });
});
