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
  cancelFee: vi.fn(),
}));
vi.mock("../api/scanCancelApi", () => ({
  cancelFeeScan: mocks.cancelFee,
  cancelCheckoutScan: vi.fn(),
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
  mocks.cancelFee.mockResolvedValue({ retired: true });
});

// Regression: "New QR code" on a live, just-opened QR (agent Pro subscription,
// store and advertising fees) must free it at once, not after it expires.
describe("new QR code on a live code", () => {
  const live = () => {
    paymentScanStorage("fee:sub").save({
      intentId: "live-intent",
      paymentMethod: "USDC",
      expiresAt: expiresAt(),
      totalUsdc: 5,
      payload: {},
    });
    const { result } = renderHook(() =>
      useFeeScan({ owner: "sub", open: true, onPaid: vi.fn() }),
    );
    return result;
  };

  it("retires the old intent and clears the code immediately", async () => {
    const result = live();
    await waitFor(() =>
      expect(result.current.scan?.intentId).toBe("live-intent"),
    );
    let released = false;
    await act(async () => {
      released = await result.current.newCode();
    });
    expect(released).toBe(true);
    expect(mocks.cancelFee).toHaveBeenCalledWith("live-intent");
    expect(mocks.replace).not.toHaveBeenCalled();
    expect(result.current.scan).toBeNull();
    expect(paymentScanStorage("fee:sub").read()).toBeNull();
  });

  it("keeps and keeps watching a code whose payment is already on its way", async () => {
    mocks.cancelFee.mockResolvedValue({
      retired: false,
      reason: "payment-seen",
    });
    const result = live();
    await waitFor(() =>
      expect(result.current.scan?.intentId).toBe("live-intent"),
    );
    let released = true;
    await act(async () => {
      released = await result.current.newCode();
    });
    expect(released).toBe(false);
    expect(result.current.error).toMatch(/already going through/);
    expect(result.current.scan?.intentId).toBe("live-intent");
    await waitFor(() => expect(result.current.scanWaiting).toBe(true));
  });

  it("falls back to the guarded expiry check when the service can't be reached", async () => {
    mocks.cancelFee.mockRejectedValue(new Error("offline"));
    const result = live();
    await waitFor(() =>
      expect(result.current.scan?.intentId).toBe("live-intent"),
    );
    await act(async () => {
      await result.current.newCode();
    });
    expect(mocks.replace).toHaveBeenCalledOnce();
    expect(result.current.scan?.intentId).toBe("live-intent");
  });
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

  it("without the payment service's answer, keeps the previous QR until finality checks allow replacement", async () => {
    mocks.cancelFee.mockResolvedValue({ retired: false, reason: "refused" });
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
});

describe("fee scan recovery", () => {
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

  it("does not let an old owner's replacement check touch the next owner's QR", async () => {
    const saved = (intentId: string) => ({
      intentId,
      paymentMethod: "USDC" as const,
      expiresAt: expiresAt(),
      totalUsdc: 5,
      payload: {},
    });
    paymentScanStorage("fee:A").save(saved("a-intent"));
    paymentScanStorage("fee:B").save(saved("b-intent"));
    let finishCheck: (replaceable: boolean) => void = () => {};
    mocks.replace.mockImplementation(
      () => new Promise((resolve) => (finishCheck = resolve)),
    );
    const onPaid = vi.fn();
    const { result, rerender } = renderHook(
      ({ owner }) => useFeeScan({ owner, open: true, onPaid }),
      { initialProps: { owner: "A" } },
    );
    await waitFor(() => expect(result.current.scan?.intentId).toBe("a-intent"));

    // A asks for a new code; while the finality check runs, the account changes.
    let released: Promise<boolean> | null = null;
    act(() => {
      result.current.cancelScan();
      released = result.current.releaseScan();
    });
    rerender({ owner: "B" });
    await waitFor(() => expect(result.current.scan?.intentId).toBe("b-intent"));
    expect(result.current.scanWaiting).toBe(true);

    await act(async () => {
      finishCheck(true);
      expect(await released).toBe(false);
    });

    // B keeps its visible QR, its saved code and its busy state.
    expect(result.current.scan?.intentId).toBe("b-intent");
    expect(result.current.scanWaiting).toBe(true);
    expect(result.current.loading).toBe(true);
    expect(paymentScanStorage("fee:B").read()?.intentId).toBe("b-intent");
    // The answer was about A's code, which A's storage records as released.
    expect(paymentScanStorage("fee:A").read()).toBeNull();
  });
});
