// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useEffect, useRef, useState } from "react";
import { Connection } from "@solana/web3.js";
import { signSendConfirm } from "../lib/signSendConfirm";
import { verifyPaymentWithRetry } from "../lib/verifyPaymentWithRetry";
import {
  clearPendingPayment,
  readPendingPayment,
  savePendingPayment,
} from "../lib/pendingPayment";
import { makePaymentsRequest } from "../makePaymentsRequest";
import { getPaymentErrorMessage } from "../lib/paymentError";
import { showToast } from "../lib/toastStore";
import { requestWalletBalanceRefresh } from "../lib/walletBalanceEvents";
import {
  getSolanaClusterConfig,
  getSolanaWsEndpoint,
} from "../lib/solanaCluster";
import {
  clearStoredWallet,
  ensureConnected,
  getStoredWalletId,
} from "../walletProviders";

const solanaRpc = getSolanaClusterConfig().rpc;
const solanaConnection = new Connection(solanaRpc, {
  commitment: "confirmed",
  wsEndpoint: getSolanaWsEndpoint(solanaRpc),
});

export default function useIntentPayment() {
  const builtTransactionRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const submissionRef = useRef(false);

  useEffect(() => {
    const pending = readPendingPayment("intent");
    if (!pending?.intentId || !pending?.signature) return;
    verifyPaymentWithRetry({
      intentId: pending.intentId,
      signature: pending.signature,
      walletAddress: pending.walletAddress,
      paymentMethod: pending.paymentMethod,
    })
      .then((response) => {
        if (response.data?.success) {
          clearPendingPayment("intent");
          requestWalletBalanceRefresh();
        }
      })
      .catch(() => {});
  }, []);

  const payIntent = async ({
    intentId,
    walletAddress,
    paymentMethod = "USDC",
  }) => {
    setError(null);
    if (readPendingPayment("intent")) {
      setError(
        "A previous payment is still being checked. Please wait before trying again.",
      );
      return false;
    }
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
    try {
      provider = await ensureConnected(walletId, walletAddress);
    } catch (error) {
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
      const reusedBuild = built?.intentId === intentId;
      if (!reusedBuild) {
        const buildRes = await makePaymentsRequest.post(
          "/webthree/build-payment-transaction",
          {
            intentId,
            walletAddress,
            paymentMethod,
            feeMode: "buyer",
          },
        );
        built = { intentId, ...buildRes.data, freshBlockhash: true };
        builtTransactionRef.current = built;
      }
      const {
        transaction: serializedTransaction,
        blockhash,
        lastValidBlockHeight,
      } = built;
      const useInitialBlockhash = built.freshBlockhash === true;
      built.freshBlockhash = false;
      const result = await signSendConfirm(
        solanaConnection,
        provider,
        serializedTransaction,
        {
          initialBlockhash:
            useInitialBlockhash &&
            typeof blockhash === "string" &&
            Number.isFinite(Number(lastValidBlockHeight))
              ? {
                  blockhash,
                  lastValidBlockHeight: Number(lastValidBlockHeight),
                }
              : undefined,
          onSignature: (signature) =>
            savePendingPayment("intent", {
              intentId,
              signature,
              walletAddress,
              paymentMethod,
            }),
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
      if (!verifyRes.data?.success) {
        setError(
          confirmationUnknown
            ? "Your payment may have been sent and is still being checked. Please do not pay again yet."
            : verifyRes.data?.message ||
                "Payment could not be verified. Please try again.",
        );
        return false;
      }
      clearPendingPayment("intent");
      requestWalletBalanceRefresh();
      return { success: true, signature };
    } catch (error) {
      console.error("Application fee payment error:", {
        status: error.response?.status,
        code: error.code,
      });
      if (confirmationUnknown) {
        setError(
          "Your payment may have been sent and is still being checked. Please do not pay again yet.",
        );
      } else if (error.code === "SOLANA_TRANSACTION_FAILED") {
        clearPendingPayment("intent");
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
        setError(getPaymentErrorMessage(error));
      }
      return false;
    } finally {
      setLoading(false);
      submissionRef.current = false;
    }
  };

  return { loading, error, payIntent };
}
