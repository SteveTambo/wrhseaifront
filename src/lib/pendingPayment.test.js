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

  it("hides one owner's attempt from another without removing it", () => {
    savePendingPayment("intent", {
      owner: "user-A:shop",
      intentId: "intent-1",
      signature: "sig-1",
      walletAddress: "wallet-1",
      paymentMethod: "USDC",
    });

    expect(readPendingPayment("intent", "user-B:shop")).toBeNull();
    expect(readPendingPayment("intent", "user-A:shop")).toMatchObject({
      intentId: "intent-1",
    });
    // A flow that doesn't use owners has its own slot and doesn't see it.
    expect(readPendingPayment("intent")).toBeNull();
  });

  it("keeps each owner's attempt when another owner saves and clears theirs", () => {
    /** @param {string} owner @param {string} intentId */
    const attempt = (owner, intentId) => ({
      owner,
      intentId,
      signature: `sig-${intentId}`,
      walletAddress: "wallet-1",
      paymentMethod: "USDC",
    });
    savePendingPayment("intent", attempt("user-A:shop", "a"));
    savePendingPayment("intent", attempt("user-B:shop", "b"));
    clearPendingPayment("intent", "user-B:shop");

    expect(readPendingPayment("intent", "user-B:shop")).toBeNull();
    expect(readPendingPayment("intent", "user-A:shop")).toMatchObject({
      intentId: "a",
    });
  });

  it("does not assign an ownerless legacy attempt to a signed-in account", () => {
    sessionStorage.setItem(
      "wrhse.pending-payment.intent",
      JSON.stringify({ intentId: "old", signature: "sig-old" }),
    );
    expect(readPendingPayment("intent", "user-B:shop")).toBeNull();
    expect(readPendingPayment("intent")).toMatchObject({ intentId: "old" });
    clearPendingPayment("intent", "user-B:shop");
    expect(readPendingPayment("intent")).toMatchObject({ intentId: "old" });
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
