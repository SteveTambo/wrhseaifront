import { useCallback, useEffect, useRef } from "react";
import i18n from "../i18n";
import type { Connection } from "@solana/web3.js";
import type { PendingPayment } from "../lib/paymentTypes";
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
 */
export type PendingPaymentRecoveryOptions = {
  flow: "checkout" | "donation" | "intent";
  submissionRef: { current: boolean };
  /** shown when the earlier payment went through */
  completedMessage: string;
  /** runs when the earlier payment went through, with its saved record, to clear or finish what it paid for */
  onCompleted?: (payment: PendingPayment | null) => void;
  /** resets the flow's state after an expired or failed payment */
  onDiscard: () => void;
  /** for background checks */
  setError: (message: string) => void;
  /** for the pre-payment check; defaults to setError */
  showError?: (message: string) => void;
  connection?: Connection;
  /** only payments saved by this owner are resolved */
  owner?: string;
};

export default function usePendingPaymentRecovery(
  options: PendingPaymentRecoveryOptions,
) {
  // Latest options, so the interval set up on mount never uses stale callbacks.
  const optionsRef = useRef(options);
  optionsRef.current = options;

  // The outcome of a recovery check, or "pending" when the payment is still
  // unresolved.
  const settle = useCallback(
    (
      state: Awaited<ReturnType<typeof recoverPendingPayment>>,
      report: (message: string) => void,
      payment: PendingPayment | null = null,
    ): boolean | "pending" => {
      const { completedMessage, onCompleted, onDiscard } = optionsRef.current;
      if (state === "completed") {
        requestWalletBalanceRefresh();
        report(completedMessage);
        onCompleted?.(payment);
        return false;
      }
      if (state === "expired" || state === "failed") {
        onDiscard();
        // Checkout continues on this same attempt. Donations and fee payments
        // still stop and explain, because those screens have no second step.
        if (optionsRef.current.flow === "checkout") return true;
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
        if (optionsRef.current.submissionRef.current && state !== "completed")
          return;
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
