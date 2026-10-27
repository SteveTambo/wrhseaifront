import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  recover: vi.fn(),
  read: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("../lib/recoverPendingPayment", () => ({
  recoverPendingPayment: mocks.recover,
}));
vi.mock("../lib/pendingPayment", () => ({ readPendingPayment: mocks.read }));
vi.mock("../lib/walletBalanceEvents", () => ({
  requestWalletBalanceRefresh: mocks.refresh,
}));

import usePendingPaymentRecovery from "./usePendingPaymentRecovery";

type Options = Parameters<typeof usePendingPaymentRecovery>[0];

function setup(overrides: Partial<Options> = {}) {
  const options: Options = {
    flow: "checkout",
    submissionRef: { current: false },
    completedMessage: "Already paid.",
    onDiscard: vi.fn(),
    setError: vi.fn(),
    showError: vi.fn(),
    ...overrides,
  };
  const { result } = renderHook(() => usePendingPaymentRecovery(options));
  return { options, checkBeforePaying: () => result.current() };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("usePendingPaymentRecovery", () => {
  it("allows paying when nothing is pending", async () => {
    mocks.read.mockReturnValue(null);
    const { options, checkBeforePaying } = setup();

    await expect(checkBeforePaying()).resolves.toBe(true);
    expect(mocks.recover).not.toHaveBeenCalled();
    expect(options.showError).not.toHaveBeenCalled();
  });

  it("allows paying once the pending payment resolves to nothing", async () => {
    mocks.read.mockReturnValue({ intentId: "i1" });
    mocks.recover.mockResolvedValue("none");
    const { checkBeforePaying } = setup();

    await expect(checkBeforePaying()).resolves.toBe(true);
  });

  it("blocks a new payment when the earlier one completed", async () => {
    mocks.read.mockReturnValue({ intentId: "i1" });
    mocks.recover.mockResolvedValue("completed");
    const { options, checkBeforePaying } = setup();

    await expect(checkBeforePaying()).resolves.toBe(false);
    expect(mocks.refresh).toHaveBeenCalled();
    expect(options.showError).toHaveBeenCalledWith("Already paid.");
  });

  it("lets the flow clear what the completed payment paid for", async () => {
    mocks.read.mockReturnValue({ intentId: "i1" });
    mocks.recover.mockResolvedValue("completed");
    const { options, checkBeforePaying } = setup({ onCompleted: vi.fn() });

    await checkBeforePaying();
    // With the record that was resolved, which is all that is left of it.
    expect(options.onCompleted).toHaveBeenCalledWith({ intentId: "i1" });
    expect(options.onDiscard).not.toHaveBeenCalled();
  });

  it("discards the flow's state when the earlier payment expired", async () => {
    mocks.read.mockReturnValue({ intentId: "i1" });
    mocks.recover.mockResolvedValue("expired");
    const { options, checkBeforePaying } = setup();

    await expect(checkBeforePaying()).resolves.toBe(false);
    expect(options.onDiscard).toHaveBeenCalled();
    expect(options.showError).toHaveBeenCalledWith(
      "The previous transaction did not complete. You can try paying again.",
    );
  });

  it("asks the buyer to wait while the earlier payment is unresolved", async () => {
    mocks.read.mockReturnValue({ intentId: "i1" });
    mocks.recover.mockResolvedValue("pending");
    const { options, checkBeforePaying } = setup();

    await expect(checkBeforePaying()).resolves.toBe(false);
    expect(options.onDiscard).not.toHaveBeenCalled();
    expect(options.showError).toHaveBeenCalledWith(
      "A previous payment is still being checked. Please wait before trying again.",
    );
  });

  it("checks in the background on mount, reporting quietly", async () => {
    mocks.read.mockReturnValue({ intentId: "i1" });
    mocks.recover.mockResolvedValue("completed");
    const { options } = setup({ flow: "donation" });

    await waitFor(() =>
      expect(options.setError).toHaveBeenCalledWith("Already paid."),
    );
    expect(mocks.recover).toHaveBeenCalledWith(
      "donation",
      undefined,
      undefined,
    );
    expect(options.showError).not.toHaveBeenCalled();
  });

  it("still hands over a payment that completed after the page was left", async () => {
    mocks.read.mockReturnValue({ intentId: "i1", signature: "s1" });
    let finish: (state: string) => void = () => {};
    mocks.recover.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const onCompleted = vi.fn();
    const options: Options = {
      flow: "intent",
      owner: "u1:shop",
      submissionRef: { current: false },
      completedMessage: "Already paid.",
      onCompleted,
      onDiscard: vi.fn(),
      setError: vi.fn(),
    };
    const { unmount } = renderHook(() => usePendingPaymentRecovery(options));

    await waitFor(() =>
      expect(mocks.recover).toHaveBeenCalledWith(
        "intent",
        undefined,
        "u1:shop",
      ),
    );
    unmount();
    await act(async () => finish("completed"));

    expect(onCompleted).toHaveBeenCalledWith({
      intentId: "i1",
      signature: "s1",
    });
    // Nobody is left to show a message to.
    expect(options.setError).not.toHaveBeenCalled();
  });

  it("skips the background check while a payment is in progress", async () => {
    mocks.read.mockReturnValue({ intentId: "i1" });
    setup({ submissionRef: { current: true } });

    await act(async () => {});
    expect(mocks.recover).not.toHaveBeenCalled();
  });

  it("does not drop a completed result when a payment starts during the check", async () => {
    const submissionRef = { current: false };
    mocks.read.mockReturnValue({ intentId: "i1", signature: "s1" });
    let finish: (state: string) => void = () => {};
    mocks.recover.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const onCompleted = vi.fn();
    const options: Options = {
      flow: "checkout",
      submissionRef,
      completedMessage: "Already paid.",
      onCompleted,
      onDiscard: vi.fn(),
      setError: vi.fn(),
    };
    renderHook(() => usePendingPaymentRecovery(options));

    await waitFor(() => expect(mocks.recover).toHaveBeenCalled());
    submissionRef.current = true;
    await act(async () => finish("completed"));

    expect(onCompleted).toHaveBeenCalledWith({
      intentId: "i1",
      signature: "s1",
    });
  });
});
