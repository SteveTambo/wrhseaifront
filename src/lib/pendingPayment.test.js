import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearPendingPayment,
  readPendingPayment,
  savePendingPayment,
} from "./pendingPayment";

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe("pendingPayment", () => {
  it("round-trips and clears a pending payment", () => {
    expect(readPendingPayment("checkout")).toBeNull();
    savePendingPayment("checkout", {
      intentId: "intent-1",
      signature: "sig-1",
      walletAddress: "wallet-1",
      paymentMethod: "USDC",
    });
    expect(readPendingPayment("checkout")).toMatchObject({
      intentId: "intent-1",
      signature: "sig-1",
      savedAt: expect.any(Number),
    });

    clearPendingPayment("checkout");

    expect(readPendingPayment("checkout")).toBeNull();
  });

  it("ignores malformed stored JSON", () => {
    sessionStorage.setItem("wrhse.pending-payment.checkout", "{");
    expect(readPendingPayment("checkout")).toBeNull();
  });

  it("continues safely when session storage reads or writes fail", () => {
    vi.stubGlobal("sessionStorage", {
      getItem: () => {
        throw new Error("storage unavailable");
      },
      setItem: () => {
        throw new Error("storage unavailable");
      },
      removeItem: () => {
        throw new Error("storage unavailable");
      },
    });

    expect(readPendingPayment("checkout")).toBeNull();
    expect(() =>
      savePendingPayment("checkout", {
        intentId: "intent-1",
        signature: "sig-1",
        walletAddress: "wallet-1",
        paymentMethod: "USDC",
      }),
    ).not.toThrow();
    expect(() => clearPendingPayment("checkout")).not.toThrow();
  });
});
