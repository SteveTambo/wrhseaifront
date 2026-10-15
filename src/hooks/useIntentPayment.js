import { useRef, useState } from "react";
import { createSolanaConnection } from "../lib/solanaConnection";
import { signSendConfirm } from "../lib/signSendConfirm";
import { verifyPaymentWithRetry } from "../lib/verifyPaymentWithRetry";
import { isIntentUnpaid } from "../lib/intentUnpaid";
import { clearPendingPayment, savePendingPayment } from "../lib/pendingPayment";
import { savePaidPublicationFee } from "../lib/paidPublicationFee";
import usePendingPaymentRecovery from "./usePendingPaymentRecovery";
import { makePaymentsRequest } from "../makePaymentsRequest";
import { getPaymentErrorMessage } from "../lib/paymentError";
import { asPaymentError, toBuiltPaymentTransaction } from "../lib/paymentTypes";
import { showToast } from "../lib/toastStore";
import { requestWalletBalanceRefresh } from "../lib/walletBalanceEvents";
import {
  clearStoredWallet,
  ensureConnected,
  getStoredWalletId,
} from "../walletProviders";

/** @typedef {import("../lib/paymentTypes").BuiltPaymentTransaction} BuiltPaymentTransaction */

/**
 * Pays an existing payment intent (the store publication fee).
 * payIntent resolves `{ success: true, signature }`, or false with `error` set.
 *
 * `owner` (see publicationFeeOwner) keeps one account's saved attempt from
 * being resolved or shown to another account in the same tab.
 *
 * @param {{ owner?: string }} [options]
 */
export default function useIntentPayment({ owner } = {}) {
  const builtTransactionRef = useRef(
    /** @type {BuiltPaymentTransaction|null} */ (null),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(/** @type {string|null} */ (null));
  // Set when a payment that was sent earlier is found completed on a later
  // check (a reload, or a verification response that was lost). The caller
  // finishes what it paid for; this hook has no way to.
  const [recovered, setRecovered] = useState(
    /** @type {{ intentId: string, txSignature: string }|null} */ (null),
  );
  // An intent the payment service refused to build again because its first
  // build response never reached us, while it is still unpaid. Paying it is
  // no longer possible, so the caller should ask for a fresh one.
  const [staleIntent, setStaleIntent] = useState(
    /** @type {string|null} */ (null),
  );
  // The wallet and currency the cached build was made for. A build is bound
  // to both by the payment service, so one made for another pair is useless.
  const builtForRef = useRef(/** @type {string|null} */ (null));
  const submissionRef = useRef(false);

  const checkBeforePaying = usePendingPaymentRecovery({
    flow: "intent",
    owner,
    submissionRef,
    completedMessage:
      "Your previous payment completed. Check its status before paying again.",
    onCompleted: (payment) => {
      builtTransactionRef.current = null;
      if (payment?.intentId && payment?.signature) {
        const fee = {
          intentId: payment.intentId,
          txSignature: payment.signature,
        };
        // Saved here rather than by the caller: this still runs when the page
        // that started the check has gone, and the pending record is already
        // cleared by then.
        savePaidPublicationFee(fee, owner);
        setRecovered(fee);
      }
    },
    onDiscard: () => {
      builtTransactionRef.current = null;
    },
    setError,
  });

  /**
   * @param {{ intentId: string, walletAddress: string|null, paymentMethod?: "USDC"|"HBX" }} input
   * @returns {Promise<{ success: true, signature: string }|false>}
   */
  const payIntent = async ({
    intentId,
    walletAddress,
    paymentMethod = "USDC",
  }) => {
    setError(null);
    if (!(await checkBeforePaying())) return false;
    if (!intentId || !walletAddress) {
      setError("Please connect your wallet first.");
      return false;
    }

    const walletId = getStoredWalletId();
    if (!walletId) {
      setError("Please connect your wallet first.");
      return false;
    }

    if (submissionRef.current) return false;
    submissionRef.current = true;

    setLoading(true);
    let provider;
    let confirmationUnknown = false;
    let buildRefused = false;
    let registrationRefused = false;
    try {
      provider = await ensureConnected(walletId, walletAddress);
    } catch (caught) {
      const error = asPaymentError(caught);
      if (
        error.message === "wallet_account_mismatch" ||
        error.message === "wallet_not_installed"
      ) {
        clearStoredWallet();
      }
      setError(
        error.message === "wallet_account_mismatch"
          ? "Your wallet's active account has changed. Please reconnect and try again."
          : "Please connect your wallet first.",
      );
      setLoading(false);
      submissionRef.current = false;
      return false;
    }

    try {
      let built = builtTransactionRef.current;
      const builtFor = `${intentId}|${walletAddress}|${paymentMethod}`;
      if (
        !built ||
        built.intentId !== intentId ||
        builtForRef.current !== builtFor
      ) {
        let buildRes;
        try {
          buildRes = await makePaymentsRequest.post(
            "/webthree/build-payment-transaction",
            {
              intentId,
              walletAddress,
              paymentMethod,
              feeMode: "buyer",
            },
          );
        } catch (buildError) {
          buildRefused = asPaymentError(buildError).response?.status === 400;
          throw buildError;
        }
        built = toBuiltPaymentTransaction(intentId, buildRes.data);
        builtTransactionRef.current = built;
        builtForRef.current = builtFor;
      }
      const { transaction: serializedTransaction } = built;
      const result = await signSendConfirm(
        // Built per attempt, as the other payment flows do: a cached promise
        // would keep a failed import (a stale chunk after a deploy) failing
        // until reload.
        await createSolanaConnection(),
        provider,
        serializedTransaction,
        {
          onRejected: () => clearPendingPayment("intent", owner),
          onSignature: async (signature, latestBlockhash) => {
            try {
              await makePaymentsRequest.post(
                "/webthree/register-payment-attempt",
                {
                  intentId,
                  signature,
                  blockhash: latestBlockhash.blockhash,
                  lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
                  walletAddress,
                  paymentMethod,
                },
              );
            } catch (registerError) {
              // Registration comes before the broadcast, so a refusal means
              // nothing was sent.
              registrationRefused =
                asPaymentError(registerError).response?.status === 400;
              throw registerError;
            }
            savePendingPayment("intent", {
              owner,
              intentId,
              signature,
              lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
              walletAddress,
              paymentMethod,
            });
          },
          onRetry: () =>
            showToast("That approval took a little long. Retrying…", "info"),
        },
      );
      const { signature } = result;
      confirmationUnknown = !result.confirmed;
      builtTransactionRef.current = null;

      const verifyRes = await verifyPaymentWithRetry({
        intentId,
        signature,
        walletAddress,
        paymentMethod,
      });
      if (!verifyRes.data.success) {
        setError(
          confirmationUnknown
            ? "Your payment may have been sent and is still being checked. Please do not pay again yet."
            : verifyRes.data.message ||
                "Payment could not be verified. Please try again.",
        );
        return false;
      }
      clearPendingPayment("intent", owner);
      requestWalletBalanceRefresh();
      return { success: true, signature };
    } catch (caught) {
      const error = asPaymentError(caught);
      console.error("Application fee payment error:", {
        status: error.response?.status,
        code: error.code,
      });
      if (
        (buildRefused || registrationRefused) &&
        (await isIntentUnpaid(intentId))
      ) {
        // Nothing was broadcast (a refused build hands over no transaction, and
        // registration comes before the send) and the intent is unpaid, so a
        // fresh one is safe.
        builtTransactionRef.current = null;
        setStaleIntent(intentId);
        setError(
          "That payment attempt can't be continued. Press Pay again to start a fresh one.",
        );
      } else if (confirmationUnknown) {
        setError(
          "Your payment may have been sent and is still being checked. Please do not pay again yet.",
        );
      } else if (error.code === "SOLANA_TRANSACTION_FAILED") {
        clearPendingPayment("intent", owner);
        setError(
          "The transaction failed on the Solana network. No payment was completed.",
        );
      } else if (error.code === 4001) {
        setError("Transaction cancelled.");
      } else if (error.paymentStage === "sign") {
        setError("Could not sign the transaction. Please try again.");
      } else if (error.paymentStage === "blockhash") {
        setError("That approval took too long. Please try again.");
      } else {
        setError(
          getPaymentErrorMessage(
            /** @type {import("axios").AxiosError} */ (
              /** @type {unknown} */ (error)
            ),
          ),
        );
      }
      return false;
    } finally {
      setLoading(false);
      submissionRef.current = false;
    }
  };

  return {
    loading,
    error,
    payIntent,
    recovered,
    staleIntent,
    checkBeforePaying,
  };
}
