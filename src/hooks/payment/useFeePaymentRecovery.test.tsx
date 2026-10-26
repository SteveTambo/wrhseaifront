import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import useFeePaymentRecovery from "./useFeePaymentRecovery";

// Regression: a fee intent the payment service refused to build for (already
// built by a QR scan, or bound to another token) was handed back on every Pay,
// because only the retry key was reset. Each Pay hit the same 400.
describe("useFeePaymentRecovery", () => {
  const setup = (staleIntent: string | null) => {
    const abandonedRef = { current: null as string | null };
    const setIdempotencyKey = vi.fn();
    const props = (stale: string | null) => ({
      owner: "store:owner",
      open: true,
      initialStep: "PAY" as never,
      walletAddress: "wallet-1",
      paymentFlow: { staleIntent: stale, recovered: null } as never,
      paidFee: null,
      holdPaidFee: vi.fn(),
      setPaidFee: vi.fn(),
      setStep: vi.fn(),
      setError: vi.fn(),
      setIdempotencyKey,
      abandonedRef,
    });
    const hook = renderHook(
      (stale: string | null) => useFeePaymentRecovery(props(stale)),
      { initialProps: null as string | null },
    );
    hook.rerender(staleIntent);
    return { abandonedRef, setIdempotencyKey };
  };

  it("asks for a stale intent to be replaced on the next Pay", () => {
    const { abandonedRef, setIdempotencyKey } = setup("refused-intent");
    expect(abandonedRef.current).toBe("refused-intent");
    expect(setIdempotencyKey).toHaveBeenLastCalledWith(null);
  });

  it("leaves the intent alone when nothing was refused", () => {
    const { abandonedRef } = setup(null);
    expect(abandonedRef.current).toBeNull();
  });
});
