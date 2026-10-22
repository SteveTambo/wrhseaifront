import { useCallback, useEffect, useRef } from "react";
import i18n from "../i18n";
import { recoverPendingPayment } from "../lib/recoverPendingPayment";
import { readPendingPayment } from "../lib/pendingPayment";
import { requestWalletBalanceRefresh } from "../lib/walletBalanceEvents";

const RECHECK_MS = 15_000;
// Read when shown, so a language switch after load still applies.
const failedMessage = () =>
  i18n.t("ui.usePendingPaymentRecovery.thePreviousTransactionDidNot");
const stillCheckingMessage = () =>
  i18n.t("ui.usePendingPaymentRecovery.aPreviousPaymentIsStill");

/**
 * Resolves a payment left pending by an earlier attempt (navigation, reload,
 * or a lost response), while the browser session storage survives.
 *
 * Checks on mount and every 15 seconds while a pending payment exists,
 * skipping while `submissionRef` says a payment is in progress. Returns
 * `checkBeforePaying()`, which resolves true when it's safe to start a new
 * payment.
 *
 * @param {object} options
 * @param {"checkout"|"donation"|"intent"} options.flow
 * @param {{ current: boolean }} options.submissionRef
 * @param {string} options.completedMessage shown when the earlier payment went through
 * @param {(payment: import("../lib/paymentTypes").PendingPayment|null) => void} [options.onCompleted] runs when the earlier payment went through, with its saved record, to clear or finish what it paid for
 * @param {() => void} options.onDiscard resets the flow's state after an expired or failed payment
 * @param {(message: string) => void} options.setError for background checks
 * @param {(message: string) => void} [options.showError] for the pre-payment check; defaults to setError
 * @param {import("@solana/web3.js").Connection} [options.connection]
 * @param {string} [options.owner] only payments saved by this owner are resolved
 */
export default function usePendingPaymentRecovery(options) {
  // Latest options, so the interval set up on mount never uses stale callbacks.
  const optionsRef = useRef(options);
  optionsRef.current = options;

  // The outcome of a recovery check, or "pending" when the payment is still
  // unresolved.
  const settle = useCallback(
    /**
     * @param {Awaited<ReturnType<typeof recoverPendingPayment>>} state
     * @param {(message: string) => void} report
     * @param {import("../lib/paymentTypes").PendingPayment|null} [payment] the record that was resolved
     * @returns {boolean|"pending"}
     */
    (state, report, payment = null) => {
      const { completedMessage, onCompleted, onDiscard } = optionsRef.current;
      if (state === "completed") {
        onCompleted?.(payment);
        requestWalletBalanceRefresh();
        report(completedMessage);
        return false;
      }
      if (state === "expired" || state === "failed") {
        onDiscard();
        report(failedMessage());
        return false;
      }
      return state === "none" ? true : "pending";
    },
    [],
  );

  useEffect(() => {
    let active = true;
    let checking = false;
    const check = async () => {
      const { flow, connection, submissionRef, owner } = optionsRef.current;
      const pending = readPendingPayment(flow, owner);
      if (checking || submissionRef.current || !pending) return;
      checking = true;
      try {
        const state = await recoverPendingPayment(flow, connection, owner);
        if (!active) {
          // The check clears the saved payment as it resolves it, so the
          // flow must still hear that it completed even though nobody is
          // left to show a message; otherwise what it paid for is lost.
          if (state === "completed") optionsRef.current.onCompleted?.(pending);
          return;
        }
        if (optionsRef.current.submissionRef.current) return;
        settle(state, optionsRef.current.setError, pending);
      } finally {
        checking = false;
      }
    };
    void check();
    const timer = setInterval(() => void check(), RECHECK_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [settle]);

  return useCallback(async () => {
    const {
      flow,
      connection,
      setError,
      showError = setError,
      owner,
    } = optionsRef.current;
    const pending = readPendingPayment(flow, owner);
    if (!pending) return true;
    const outcome = settle(
      await recoverPendingPayment(flow, connection, owner),
      showError,
      pending,
    );
    if (outcome === "pending") {
      showError(stillCheckingMessage());
      return false;
    }
    return outcome;
  }, [settle]);
}
