import { useCallback, useReducer } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { CompletedOrder } from "./types";

export type PaymentStage =
  "preparing" | "wallet" | "confirming" | "verifying" | null;
export type EligibilityStatus =
  "checking" | "approved" | "not_eligible" | "error" | null;

type ActivePhase =
  "preparing" | "wallet" | "confirming" | "verifying" | "recording";
type PaymentState =
  | { phase: "idle"; error: null; order: null; recordFailed: false }
  | {
      phase: ActivePhase;
      error: string | null;
      order: CompletedOrder | null;
      recordFailed: boolean;
    }
  | {
      phase: "done";
      error: string | null;
      order: CompletedOrder;
      recordFailed: boolean;
    }
  | {
      phase: "failed";
      error: string;
      order: CompletedOrder | null;
      recordFailed: boolean;
    };

type Action =
  | { type: "loading"; update: SetStateAction<boolean> }
  | { type: "stage"; update: SetStateAction<PaymentStage> }
  | { type: "error"; update: SetStateAction<string | null> }
  | { type: "order"; update: SetStateAction<CompletedOrder | null> }
  | { type: "recording"; update: SetStateAction<boolean> }
  | { type: "recordFailed"; update: SetStateAction<boolean> }
  | { type: "reset" };

const initialState: PaymentState = {
  phase: "idle",
  error: null,
  order: null,
  recordFailed: false,
};

function resolve<T>(update: SetStateAction<T>, previous: T): T {
  return typeof update === "function"
    ? (update as (value: T) => T)(previous)
    : update;
}

function stateWithPhase(
  state: PaymentState,
  phase: PaymentState["phase"],
  error = state.error,
  order = state.order,
  recordFailed = state.recordFailed,
): PaymentState {
  if (phase === "idle")
    return { phase, error: null, order: null, recordFailed: false };
  if (phase === "failed")
    return {
      phase,
      error: error || "Payment failed.",
      order,
      recordFailed,
    };
  if (phase === "done" && order) return { phase, error, order, recordFailed };
  if (
    phase === "recording" ||
    phase === "preparing" ||
    phase === "wallet" ||
    phase === "confirming" ||
    phase === "verifying"
  )
    return { phase, error, order, recordFailed };
  return order
    ? { phase: "done", error, order, recordFailed }
    : { phase: "idle", error: null, order: null, recordFailed: false };
}

function reducer(state: PaymentState, action: Action): PaymentState {
  switch (action.type) {
    case "reset":
      return initialState;
    case "loading": {
      const loading = resolve(action.update, isLoading(state.phase));
      if (loading)
        return stateWithPhase(
          state,
          isLoading(state.phase) ? state.phase : "preparing",
        );
      // The loading flag clears in `finally` while recordOrder may still be
      // in flight: recording ends only through its own setter.
      return stateWithPhase(
        state,
        state.phase === "recording"
          ? "recording"
          : state.error
            ? "failed"
            : state.order
              ? "done"
              : "idle",
      );
    }
    case "stage": {
      const stage = resolve(action.update, stageFor(state.phase));
      if (stage) return stateWithPhase(state, stage);
      return stateWithPhase(
        state,
        state.phase === "recording"
          ? "recording"
          : state.error
            ? "failed"
            : state.order
              ? "done"
              : "idle",
      );
    }
    case "error": {
      const error = resolve(action.update, state.error);
      return stateWithPhase(
        state,
        error ? "failed" : state.order ? "done" : "idle",
        error,
      );
    }
    case "order": {
      const order = resolve(action.update, state.order);
      return stateWithPhase(
        state,
        state.phase === "recording"
          ? "recording"
          : state.error
            ? "failed"
            : order
              ? "done"
              : "idle",
        state.error,
        order,
      );
    }
    case "recording": {
      const recording = resolve(action.update, state.phase === "recording");
      return stateWithPhase(
        state,
        recording
          ? "recording"
          : state.error
            ? "failed"
            : state.order
              ? "done"
              : "idle",
      );
    }
    case "recordFailed": {
      const recordFailed = resolve(action.update, state.recordFailed);
      return stateWithPhase(
        state,
        state.phase === "recording"
          ? "recording"
          : state.error
            ? "failed"
            : state.order
              ? "done"
              : "idle",
        state.error,
        state.order,
        recordFailed,
      );
    }
  }
}

function isLoading(phase: PaymentState["phase"]): boolean {
  return (
    phase === "preparing" ||
    phase === "wallet" ||
    phase === "confirming" ||
    phase === "verifying"
  );
}

function stageFor(phase: PaymentState["phase"]): PaymentStage {
  return phase === "preparing" ||
    phase === "wallet" ||
    phase === "confirming" ||
    phase === "verifying"
    ? phase
    : null;
}

export function usePaymentFlowState() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const setLoading = useCallback<Dispatch<SetStateAction<boolean>>>(
    (update) => dispatch({ type: "loading", update }),
    [],
  );
  const setPaymentStage = useCallback<Dispatch<SetStateAction<PaymentStage>>>(
    (update) => dispatch({ type: "stage", update }),
    [],
  );
  const setError = useCallback<Dispatch<SetStateAction<string | null>>>(
    (update) => dispatch({ type: "error", update }),
    [],
  );
  const setCompletedOrder = useCallback<
    Dispatch<SetStateAction<CompletedOrder | null>>
  >((update) => dispatch({ type: "order", update }), []);
  const setRecordingOrder = useCallback<Dispatch<SetStateAction<boolean>>>(
    (update) => dispatch({ type: "recording", update }),
    [],
  );
  const setOrderRecordFailed = useCallback<Dispatch<SetStateAction<boolean>>>(
    (update) => dispatch({ type: "recordFailed", update }),
    [],
  );

  return {
    loading: isLoading(state.phase),
    paymentStage: stageFor(state.phase),
    error: state.error,
    completedOrder: state.order,
    recordingOrder: state.phase === "recording",
    orderRecordFailed: state.recordFailed,
    setLoading,
    setPaymentStage,
    setError,
    setCompletedOrder,
    setRecordingOrder,
    setOrderRecordFailed,
    reset: () => dispatch({ type: "reset" }),
  };
}
