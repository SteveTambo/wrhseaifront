import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import useFeeScan from "./useFeeScan";
import { paymentScanStorage } from "../lib/paymentScan";
import { readPaidPublicationFee } from "../lib/paidPublicationFee";

const mocks = vi.hoisted(() => ({
  intent: vi.fn(),
  wait: vi.fn(),
  replace: vi.fn(),
  url: vi.fn(),
}));
vi.mock("../lib/checkoutScan", async (original) => ({
  ...(await original()),
  createScanCheckout: vi.fn(async () => ({
    checkout: {
      getPaymentIntent: mocks.intent,
      waitForSolanaPayment: mocks.wait,
      solanaPayUrl: mocks.url,
    },
  })),
  canReplaceCheckoutScan: mocks.replace,
}));

const payment = {
  signature: "phone-signature",
  walletAddress: "phone-wallet",
  verification: { success: true },
};
const expiresAt = () => new Date(Date.now() + 60_000).toISOString();
beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  mocks.intent.mockResolvedValue({
    status: "created",
    expiresAt: expiresAt(),
    total: 152.4,
  });
  mocks.url.mockReturnValue("solana:payment-request");
  mocks.wait.mockImplementation(
    ({ signal }) =>
      new Promise((_, reject) => {
        signal?.addEventListener("abort", () => reject({ code: "ABORTED" }));
      }),
  );
  mocks.replace.mockResolvedValue(false);
});

describe("fee scan payment", () => {
  it("uses the server total and waits for a phone wallet without connecting one", async () => {
    const create = vi.fn(async () => ({ intentId: "fee-intent" }));
    const onPaid = vi.fn();
    const { result } = renderHook(() =>
      useFeeScan({ owner: "merchant:store", open: true, onPaid }),
    );
    act(() => {
      void result.current.pay(create, "HBX");
    });
    await waitFor(() => expect(result.current.scan?.totalUsdc).toBe(152.4));
    expect(mocks.url).toHaveBeenCalledWith("fee-intent", "HBX");
    expect(paymentScanStorage("fee:merchant:store").read()?.paymentMethod).toBe(
      "HBX",
    );
    expect(result.current.scanWaiting).toBe(true);
    act(() => result.current.cancelScan());
    act(() => {
      void result.current.pay(create, "USDC");
    });
    await waitFor(() => expect(mocks.wait).toHaveBeenCalledTimes(2));
    expect(create).toHaveBeenCalledTimes(1);
    expect(result.current.scan?.paymentMethod).toBe("HBX");
  });

  it("saves the verified fee before handing it to the store update", async () => {
    mocks.wait.mockResolvedValue(payment);
    const onPaid = vi.fn((fee) =>
      expect(readPaidPublicationFee("owner")).toEqual(fee),
    );
    const { result } = renderHook(() =>
      useFeeScan({ owner: "owner", open: true, onPaid }),
    );
    await act(async () => {
      await result.current.pay(
        async () => ({ intentId: "fee-intent" }),
        "USDC",
      );
    });
    expect(onPaid).toHaveBeenCalledWith(
      { intentId: "fee-intent", txSignature: "phone-signature" },
      payment,
      expect.objectContaining({ totalUsdc: 152.4 }),
    );
    expect(paymentScanStorage("fee:owner").read()).toBeNull();
    expect(result.current.scan).toBeNull();
  });

  it("restores only the active merchant's QR and cancels polling on close", async () => {
    paymentScanStorage("fee:owner-a").save({
      intentId: "old-intent",
      paymentMethod: "USDC",
      expiresAt: expiresAt(),
      totalUsdc: 5,
      payload: {},
    });
    const onPaid = vi.fn();
    const { result, rerender } = renderHook(
      ({ owner, open }) => useFeeScan({ owner, open, onPaid }),
      { initialProps: { owner: "owner-a", open: true } },
    );
    await waitFor(() =>
      expect(result.current.scan?.intentId).toBe("old-intent"),
    );
    const signal = mocks.wait.mock.calls[0][0].signal;
    rerender({ owner: "owner-b", open: true });
    expect(signal.aborted).toBe(true);
    expect(result.current.scan).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(paymentScanStorage("fee:owner-a").read()).not.toBeNull();
    rerender({ owner: "owner-a", open: true });
    await waitFor(() => expect(mocks.wait).toHaveBeenCalledTimes(2));
    rerender({ owner: "owner-a", open: false });
    expect(mocks.wait.mock.calls[1][0].signal.aborted).toBe(true);
    expect(onPaid).not.toHaveBeenCalled();
  });

  it("keeps the previous QR until finality checks allow replacement", async () => {
    const { result } = renderHook(() =>
      useFeeScan({ owner: "owner", open: true, onPaid: vi.fn() }),
    );
    act(() => {
      void result.current.pay(async () => ({ intentId: "fee-intent" }), "USDC");
    });
    await waitFor(() => expect(result.current.scan).not.toBeNull());
    let released;
    await act(async () => {
      released = await result.current.newCode();
    });
    expect(released).toBe(false);
    expect(paymentScanStorage("fee:owner").read()).not.toBeNull();
    mocks.replace.mockResolvedValue(true);
    await act(async () => {
      released = await result.current.newCode();
    });
    expect(released).toBe(true);
    expect(paymentScanStorage("fee:owner").read()).toBeNull();
  });

  it("does not offer a QR while a connected-wallet payment is unresolved", async () => {
    const create = vi.fn();
    const checkBeforePaying = vi.fn(async () => false);
    const { result } = renderHook(() =>
      useFeeScan({
        owner: "owner",
        open: true,
        onPaid: vi.fn(),
        checkBeforePaying,
      }),
    );
    await act(async () => {
      await result.current.pay(create, "USDC");
    });
    expect(create).not.toHaveBeenCalled();
  });

  it("rechecks a completed QR after reload and preserves unverified payments", async () => {
    paymentScanStorage("fee:owner").save({
      intentId: "old-intent",
      paymentMethod: "USDC",
      expiresAt: expiresAt(),
      totalUsdc: 5,
      payload: {},
    });
    mocks.intent.mockResolvedValue({ status: "completed" });
    mocks.wait.mockResolvedValue({
      ...payment,
      verification: { success: false },
    });
    const onPaid = vi.fn();
    const { result } = renderHook(() =>
      useFeeScan({ owner: "owner", open: true, onPaid }),
    );
    await waitFor(() =>
      expect(result.current.error).toMatch(/recheck payment/i),
    );
    expect(onPaid).not.toHaveBeenCalled();
    expect(paymentScanStorage("fee:owner").read()).not.toBeNull();
    mocks.wait.mockResolvedValue(payment);
    act(() => result.current.resumeScan());
    await waitFor(() => expect(onPaid).toHaveBeenCalledTimes(1));
  });
});
