import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Connection } from "@solana/web3.js";
import { readPendingPayment, savePendingPayment } from "./pendingPayment";
import type { PendingPayment } from "./paymentTypes";

const mocks = vi.hoisted(() => ({ get: vi.fn(), verify: vi.fn() }));
vi.mock("../makePaymentsRequest", () => ({
  makePaymentsRequest: { get: mocks.get },
}));
vi.mock("./verifyPaymentWithRetry", () => ({
  verifyPaymentWithRetry: mocks.verify,
}));

import { recoverPendingPayment } from "./recoverPendingPayment";

// Only the RPC methods the recovery reads, handed over as a Connection.
function connection() {
  const methods = {
    getSignatureStatuses: vi.fn().mockResolvedValue({ value: [null] }),
    getBlockHeight: vi.fn().mockResolvedValue(200),
    getTransaction: vi.fn().mockResolvedValue(null),
  };
  return { ...methods, conn: methods as unknown as Connection };
}

const pending = (
  fields: Partial<PendingPayment> &
    Pick<PendingPayment, "intentId" | "signature">,
): PendingPayment => ({
  walletAddress: "wallet-1",
  paymentMethod: "USDC",
  ...fields,
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
  sessionStorage.clear();
  mocks.get.mockResolvedValue({ data: { status: "created" } });
});

describe("recoverPendingPayment", () => {
  it("keeps a missing signature pending while its blockhash can still land", async () => {
    savePendingPayment(
      "checkout",
      pending({
        intentId: "intent-1",
        signature: "sig-1",
        lastValidBlockHeight: 250,
      }),
    );
    const rpc = connection();

    expect(await recoverPendingPayment("checkout", rpc.conn)).toBe("pending");
    expect(readPendingPayment("checkout")?.signature).toBe("sig-1");
    expect(rpc.getTransaction).not.toHaveBeenCalled();
  });

  it("releases an expired signature only after both RPC and service rechecks", async () => {
    savePendingPayment(
      "checkout",
      pending({
        intentId: "intent-1",
        signature: "sig-1",
        lastValidBlockHeight: 100,
      }),
    );
    const rpc = connection();

    expect(await recoverPendingPayment("checkout", rpc.conn)).toBe("expired");
    expect(rpc.getBlockHeight).toHaveBeenCalledWith("finalized");
    expect(rpc.getTransaction).toHaveBeenCalledOnce();
    expect(rpc.getSignatureStatuses).toHaveBeenCalledTimes(2);
    expect(mocks.get).toHaveBeenCalledTimes(2);
    expect(readPendingPayment("checkout")).toBeNull();
  });

  it("does not release a signature when transaction history finds it", async () => {
    savePendingPayment(
      "checkout",
      pending({
        intentId: "intent-1",
        signature: "sig-1",
        lastValidBlockHeight: 100,
      }),
    );
    const rpc = connection();
    rpc.getTransaction.mockResolvedValue({ slot: 1 });

    expect(await recoverPendingPayment("checkout", rpc.conn)).toBe("pending");
    expect(readPendingPayment("checkout")?.signature).toBe("sig-1");
  });

  it("releases a legacy pending entry after a wide expiry margin", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000);
    savePendingPayment(
      "checkout",
      pending({
        intentId: "intent-1",
        signature: "sig-1",
      }),
    );
    now.mockReturnValue(1_300_001);

    expect(await recoverPendingPayment("checkout", connection().conn)).toBe(
      "expired",
    );
    expect(readPendingPayment("checkout")).toBeNull();
  });

  it("checks the chain before releasing an intent hidden after service expiry", async () => {
    savePendingPayment(
      "checkout",
      pending({
        intentId: "expired-intent",
        signature: "sig-1",
        lastValidBlockHeight: 100,
      }),
    );
    mocks.get.mockRejectedValue({ response: { status: 404 } });
    const rpc = connection();

    expect(await recoverPendingPayment("checkout", rpc.conn)).toBe("expired");
    expect(rpc.getTransaction).toHaveBeenCalledOnce();
    expect(readPendingPayment("checkout")).toBeNull();
  });

  it("recognizes completion before allowing another payment", async () => {
    savePendingPayment(
      "checkout",
      pending({
        intentId: "intent-1",
        signature: "sig-1",
      }),
    );
    mocks.get.mockResolvedValue({ data: { status: "completed" } });
    const rpc = connection();

    expect(await recoverPendingPayment("checkout", rpc.conn)).toBe("completed");
    expect(rpc.getSignatureStatuses).not.toHaveBeenCalled();
    expect(readPendingPayment("checkout")).toBeNull();
  });

  it("verifies a confirmed signature before clearing it", async () => {
    savePendingPayment(
      "checkout",
      pending({
        intentId: "intent-1",
        signature: "sig-1",
        walletAddress: "wallet-1",
        paymentMethod: "HBX",
      }),
    );
    const rpc = connection();
    rpc.getSignatureStatuses.mockResolvedValue({
      value: [{ confirmationStatus: "confirmed", err: null }],
    });
    mocks.verify.mockResolvedValue({ data: { success: true } });

    expect(await recoverPendingPayment("checkout", rpc.conn)).toBe("completed");
    expect(mocks.verify).toHaveBeenCalledWith({
      intentId: "intent-1",
      signature: "sig-1",
      walletAddress: "wallet-1",
      paymentMethod: "HBX",
    });
    expect(readPendingPayment("checkout")).toBeNull();
  });

  it("re-verifies a confirmed signature when the intent is expired", async () => {
    savePendingPayment(
      "checkout",
      pending({
        intentId: "expired-intent",
        signature: "sig-1",
        walletAddress: "wallet-1",
        paymentMethod: "HBX",
      }),
    );
    mocks.get.mockResolvedValue({ data: { status: "expired" } });
    const rpc = connection();
    rpc.getSignatureStatuses.mockResolvedValue({
      value: [{ confirmationStatus: "confirmed", err: null }],
    });
    mocks.verify.mockResolvedValue({ data: { success: true } });

    expect(await recoverPendingPayment("checkout", rpc.conn)).toBe("completed");
    expect(mocks.verify).toHaveBeenCalledWith({
      intentId: "expired-intent",
      signature: "sig-1",
      walletAddress: "wallet-1",
      paymentMethod: "HBX",
    });
    expect(readPendingPayment("checkout")).toBeNull();
  });

  it("keeps the attempt protected if a required lookup fails", async () => {
    savePendingPayment(
      "checkout",
      pending({
        intentId: "intent-1",
        signature: "sig-1",
        lastValidBlockHeight: 100,
      }),
    );
    const rpc = connection();
    rpc.getTransaction.mockRejectedValue(new Error("RPC unavailable"));

    expect(await recoverPendingPayment("checkout", rpc.conn)).toBe(
      "unavailable",
    );
    expect(readPendingPayment("checkout")?.signature).toBe("sig-1");
  });
});
