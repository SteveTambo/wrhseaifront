import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { usePaymentFlowState } from "./usePaymentFlowState";
import type { CompletedOrder } from "./types";

const order = { orderId: "o1" } as unknown as CompletedOrder;

describe("usePaymentFlowState", () => {
  it("stays in recording when the payment's finally clears loading", () => {
    const { result } = renderHook(() => usePaymentFlowState());
    act(() => {
      result.current.setLoading(true);
      result.current.setPaymentStage("verifying");
      result.current.setCompletedOrder(order);
      result.current.setRecordingOrder(true);
    });
    expect(result.current.recordingOrder).toBe(true);

    act(() => {
      result.current.setLoading(false);
      result.current.setPaymentStage(null);
    });
    expect(result.current.recordingOrder).toBe(true);
    expect(result.current.completedOrder).toBe(order);

    act(() => result.current.setRecordingOrder(false));
    expect(result.current.recordingOrder).toBe(false);
    expect(result.current.loading).toBe(false);
    expect(result.current.completedOrder).toBe(order);
  });
});
