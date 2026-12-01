import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import useCheckoutScan from "./useCheckoutScan";

const mocks = vi.hoisted(() => ({
  waitForSolanaPayment: vi.fn(),
  getPaymentIntent: vi.fn(),
}));

vi.mock("../lib/checkoutScan", () => ({
  canReplaceCheckoutScan: vi.fn(async () => false),
  clearCheckoutScan: vi.fn(),
  readCheckoutScan: vi.fn(() => null),
  saveCheckoutScan: vi.fn(() => true),
  createScanCheckout: vi.fn(async () => ({
    checkout: {
      solanaPayUrl: (intentId: string) => `solana:https://pay.test/${intentId}`,
      getPaymentIntent: mocks.getPaymentIntent,
      waitForSolanaPayment: mocks.waitForSolanaPayment,
    },
  })),
}));

const pending = {
  intentId: "intent-1",
  paymentMethod: "USDC" as const,
  expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
  checkoutToken: "token-1",
};

function setup() {
  let saved: typeof pending | null = { ...pending };
  const storage = {
    read: vi.fn(() => saved),
    save: vi.fn((scan: typeof pending) => {
      saved = scan;
      return true;
    }),
    clear: vi.fn(() => {
      saved = null;
    }),
  };
  const showError = vi.fn();
  const hook = renderHook(() =>
    useCheckoutScan({
      storage,
      scope: "shop",
      submissionRef: { current: false },
      setLoading: vi.fn(),
      showError,
      onPaid: vi.fn(),
      recoverPaid: vi.fn(),
    }),
  );
  return { hook, storage, showError };
}

describe("cancelling a QR before it expires", () => {
  beforeEach(() => {
    mocks.getPaymentIntent.mockResolvedValue({ status: "created" });
    // Never resolves on its own; aborting the watcher ends it.
    mocks.waitForSolanaPayment.mockImplementation(
      ({ signal }) =>
        new Promise((_, reject) =>
          signal.addEventListener("abort", () =>
            reject(Object.assign(new Error("aborted"), { code: "ABORTED" })),
          ),
        ),
    );
  });

  it("shows an API error when preparing a QR fails", async () => {
    const showError = vi.fn();
    const hook = renderHook(() =>
      useCheckoutScan({
        storage: {
          read: () => null,
          save: () => true,
          clear: vi.fn(),
        },
        scope: "shop",
        submissionRef: { current: false },
        setLoading: vi.fn(),
        showError,
        onPaid: vi.fn(),
        recoverPaid: vi.fn(),
      }),
    );

    await act(async () => {
      await hook.result.current.startScan(async () => {
        throw {
          response: { data: { message: "Store profile is required." } },
        };
      });
    });

    expect(showError).toHaveBeenCalledWith("Store profile is required.");
  });

  it("clears the code at once when the payment service retires it", async () => {
    const { hook, storage } = setup();
    await vi.waitFor(() => expect(hook.result.current.scan).not.toBeNull());
    const cancelRemote = vi.fn(async () => ({ retired: true }));
    let cancelled;
    await act(async () => {
      cancelled = await hook.result.current.cancelPending(cancelRemote);
    });
    expect(cancelled).toBe(true);
    expect(cancelRemote).toHaveBeenCalledWith(
      expect.objectContaining({ intentId: "intent-1" }),
    );
    expect(storage.clear).toHaveBeenCalled();
    expect(hook.result.current.scan).toBeNull();
    expect(hook.result.current.hasPendingScan()).toBe(false);
  });

  it("keeps the code and keeps watching when a wallet may still pay it", async () => {
    const { hook, storage, showError } = setup();
    await vi.waitFor(() => expect(hook.result.current.scan).not.toBeNull());
    const watchesBefore = mocks.waitForSolanaPayment.mock.calls.length;
    let cancelled;
    await act(async () => {
      cancelled = await hook.result.current.cancelPending(async () => ({
        retired: false,
        reason: "transaction-window",
      }));
    });
    expect(cancelled).toBe(false);
    expect(storage.clear).not.toHaveBeenCalled();
    expect(showError).toHaveBeenCalledWith(
      expect.stringMatching(/already opened this payment/),
    );
    await vi.waitFor(() =>
      expect(mocks.waitForSolanaPayment.mock.calls.length).toBeGreaterThan(
        watchesBefore,
      ),
    );
    expect(hook.result.current.scan).not.toBeNull();
  });

  it("keeps the code when the cancel request itself fails", async () => {
    const { hook, storage, showError } = setup();
    await vi.waitFor(() => expect(hook.result.current.scan).not.toBeNull());
    await act(async () => {
      await hook.result.current.cancelPending(async () => {
        throw new Error("offline");
      });
    });
    expect(storage.clear).not.toHaveBeenCalled();
    expect(showError).toHaveBeenCalledWith(
      expect.stringMatching(/Could not cancel this payment/),
    );
  });
});

describe("a scanned payment that is confirmed but not yet final", () => {
  it("keeps waiting and completes instead of reporting a failure", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      mocks.getPaymentIntent.mockResolvedValue({ status: "created" });
      mocks.waitForSolanaPayment
        .mockRejectedValueOnce(
          Object.assign(new Error("finalizing"), {
            code: "TRANSACTION_NOT_FINALIZED",
          }),
        )
        .mockResolvedValueOnce({
          signature: "sig",
          walletAddress: "wallet",
          verification: { success: true },
        });
      const onPaid = vi.fn();
      const showError = vi.fn();
      renderHook(() =>
        useCheckoutScan({
          storage: {
            read: () => ({ ...pending }),
            save: () => true,
            clear: vi.fn(),
          },
          scope: "shop",
          submissionRef: { current: false },
          setLoading: vi.fn(),
          showError,
          onPaid,
          recoverPaid: vi.fn(),
        }),
      );
      await vi.advanceTimersByTimeAsync(2500);
      await vi.waitFor(() => expect(onPaid).toHaveBeenCalledOnce());
      expect(showError).not.toHaveBeenCalled();
      expect(
        mocks.waitForSolanaPayment.mock.calls.length,
      ).toBeGreaterThanOrEqual(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
