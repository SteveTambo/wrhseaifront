import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import i18n from "../i18n";
import { useDispatch } from "react-redux";
import {
  clearEvmAttempt,
  locallyUnsentEvmAttempt,
  readEvmAttempt,
  rememberReplacedEvmAttempt,
  type EvmAttempt,
} from "../lib/evmPending";
import type { EvmIntent } from "../api/multichainApi";
import { recoverEvmPayment } from "./evmPaymentRecovery";
import useEvmPaymentAction from "./useEvmPaymentAction";
import {
  canClearUnsentEvmAttempt,
  quoteHasNoPayment,
} from "./evmPaymentRecovery";
import { startEvmRecoveryPolling } from "./evmRecoveryPolling";
import {
  evmPaymentStage,
  messageFor,
  type Completed,
  type PaymentStage,
} from "./evmPaymentModel";

/** Whether anything has gone to the chain for this attempt (poll quickly). */
const isSentEvmAttempt = (attempt: EvmAttempt) =>
  Boolean(
    attempt.signature ||
    attempt.batch ||
    Object.keys(attempt.sent || {}).length,
  );

type RecoveryState = "completed" | "expired" | "pending" | "rejected";
type EvmFlowControls = {
  busy: MutableRefObject<boolean>;
  recover: (attempt: EvmAttempt) => Promise<RecoveryState>;
  setLoading: (value: boolean) => void;
  setError: (value: string | null) => void;
  setQuote: (value: EvmIntent["breakdown"] | null) => void;
  setPendingPaymentActions: (value: boolean) => void;
  setCanCancelPendingPayment: (value: boolean) => void;
  clearPendingPaymentPrompt: () => void;
};

async function checkBeforeSwitch(options: EvmFlowControls) {
  if (options.busy.current) return false;
  options.clearPendingPaymentPrompt();
  const attempt = readEvmAttempt();
  if (!attempt) {
    options.setError(null);
    return true;
  }
  options.busy.current = true;
  options.setLoading(true);
  try {
    const state = await options.recover(attempt);
    if (state === "pending" && (await quoteHasNoPayment(attempt))) {
      if (attempt.intent) rememberReplacedEvmAttempt(attempt.key);
      clearEvmAttempt();
      options.clearPendingPaymentPrompt();
      options.setError(null);
      return true;
    }
    if (state === "pending") {
      options.setPendingPaymentActions(true);
      options.setCanCancelPendingPayment(
        locallyUnsentEvmAttempt(readEvmAttempt()),
      );
      options.setError(
        i18n.t("ui.useEvmPaymentFlow.thePreviousPaymentIsStill"),
      );
      return false;
    }
    options.clearPendingPaymentPrompt();
    return state === "expired" || state === "rejected";
  } catch (error) {
    options.clearPendingPaymentPrompt();
    options.setError(messageFor(error));
    return false;
  } finally {
    options.busy.current = false;
    options.setLoading(false);
  }
}

async function cancelUnsentEvmPayment(options: EvmFlowControls) {
  if (options.busy.current) {
    options.setError(
      i18n.t("ui.useEvmPaymentAction.stillCheckingPreviousPayment"),
    );
    return false;
  }
  const attempt = readEvmAttempt();
  if (!attempt) {
    options.clearPendingPaymentPrompt();
    options.setError(null);
    return true;
  }
  options.busy.current = true;
  options.setLoading(true);
  try {
    const confirmedUnsent = await canClearUnsentEvmAttempt(attempt);
    const currentAttempt = readEvmAttempt();
    const stillUnsent = Boolean(
      currentAttempt &&
      currentAttempt.key === attempt.key &&
      currentAttempt.fingerprint === attempt.fingerprint &&
      currentAttempt.beforeWallet === true &&
      !currentAttempt.signature &&
      !currentAttempt.batch &&
      !Object.keys(currentAttempt.sent || {}).length,
    );
    if (!confirmedUnsent || !stillUnsent) {
      options.setCanCancelPendingPayment(false);
      options.setError(
        i18n.t("ui.useEvmPaymentFlow.thePreviousPaymentIsStill"),
      );
      return false;
    }
    clearEvmAttempt();
    if (readEvmAttempt()) {
      options.setCanCancelPendingPayment(false);
      options.setError(i18n.t("ui.evmPending.browserStorageIsRequiredTo"));
      return false;
    }
    options.setQuote(null);
    options.clearPendingPaymentPrompt();
    options.setError(null);
    return true;
  } finally {
    options.busy.current = false;
    options.setLoading(false);
  }
}

export { evmPaymentStage };
export type { Completed, PaymentStage };

export default function useEvmPaymentFlow() {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false),
    [recordingOrder, setRecordingOrder] = useState(false);
  const [error, setError] = useState<string | null>(null),
    [stage, setStage] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<Completed | null>(null);
  const [quote, setQuote] = useState<EvmIntent["breakdown"] | null>(null);
  const [orderRecordFailed, setOrderRecordFailed] = useState(false);
  const [pendingPaymentActions, setPendingPaymentActions] = useState(false);
  const [canCancelPendingPayment, setCanCancelPendingPayment] = useState(false);
  const busy = useRef(false);
  const clearPendingPaymentPrompt = useCallback(() => {
    setPendingPaymentActions(false);
    setCanCancelPendingPayment(false);
  }, []);
  const recover = useCallback(
    (attempt: EvmAttempt) =>
      recoverEvmPayment(attempt, {
        dispatch,
        setRecordingOrder,
        setOrderRecordFailed,
        setQuote,
        setError,
        setCompletedOrder,
        setStage,
      }),
    [dispatch],
  );

  const flowControls = {
    busy,
    recover,
    setLoading,
    setError,
    setQuote,
    setPendingPaymentActions,
    setCanCancelPendingPayment,
    clearPendingPaymentPrompt,
  };
  useEffect(() => {
    if (!locallyUnsentEvmAttempt(readEvmAttempt())) return;
    setPendingPaymentActions(true);
    setCanCancelPendingPayment(true);
  }, [error]);

  const checkPendingBeforeSwitch = () => checkBeforeSwitch(flowControls);
  const cancelUnsentPendingPayment = () => cancelUnsentEvmPayment(flowControls);

  useEffect(
    () =>
      startEvmRecoveryPolling(async () => {
        const attempt = readEvmAttempt();
        if (!attempt) return "idle";
        // An unreadable record never heals by polling; the buyer is told once.
        if (attempt.unreadable) {
          setError(i18n.t("ui.evmPaymentRecovery.yourSavedPaymentCouldNot"));
          return "stop";
        }
        // An unpaid quote this browser never handed to a wallet has no chain
        // progress to poll. A failing log read would hold `busy` and the pay
        // button would give up before opening the wallet.
        if (locallyUnsentEvmAttempt(attempt) && attempt.intent) return "idle";
        if (busy.current) return "inflight";
        busy.current = true;
        try {
          const state = await recover(attempt);
          if (state !== "pending") {
            clearPendingPaymentPrompt();
            return "idle";
          }
          return isSentEvmAttempt(attempt) ? "inflight" : "idle";
        } catch (error) {
          clearPendingPaymentPrompt();
          setError(messageFor(error));
          return "error";
        } finally {
          busy.current = false;
        }
      }),
    [clearPendingPaymentPrompt, recover],
  );

  const pay = useEvmPaymentAction({
    busy,
    dispatch,
    recover,
    setLoading,
    setError,
    setStage,
    setQuote,
  });
  const retrySaveOrder = () => {
    void checkPendingBeforeSwitch();
  };
  return {
    loading,
    error,
    eligibilityStatus: null,
    stage,
    // Non-null while a payment is in progress, like usePaymentFlow's paymentStage.
    paymentStage: loading ? (evmPaymentStage(stage) ?? "preparing") : null,
    recordingOrder,
    completedOrder,
    orderRecordFailed,
    txSignature: completedOrder?.txSignature || null,
    checkoutQuote: quote,
    pendingPaymentActions,
    canCancelPendingPayment,
    cancelUnsentPendingPayment,
    clearPendingPaymentPrompt,
    pay,
    checkBeforeSwitch: checkPendingBeforeSwitch,
    retrySaveOrder,
    showError: setError,
    // The quote belongs to the cart it was priced for.
    clearQuote: () => setQuote(null),
    reset: () => {
      setError(null);
      setStage(null);
      setCompletedOrder(null);
      setQuote(null);
    },
  };
}
