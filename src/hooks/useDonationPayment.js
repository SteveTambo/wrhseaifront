// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useEffect, useRef, useState } from "react";
import { Connection } from "@solana/web3.js";
import { makePaymentsRequest } from "../makePaymentsRequest";
import { createPaymentIntent } from "../createPaymentIntent";
import { getPaymentErrorMessage } from "../lib/paymentError";
import { recordOrder } from "../api/storeApi";
import { showToast } from "../lib/toastStore";
import { requestWalletBalanceRefresh } from "../lib/walletBalanceEvents";
import { signSendConfirm } from "../lib/signSendConfirm";
import { verifyPaymentWithRetry } from "../lib/verifyPaymentWithRetry";
import { recoverPendingPayment } from "../lib/recoverPendingPayment";
import {
  clearPendingPayment,
  readPendingPayment,
  savePendingPayment,
} from "../lib/pendingPayment";
import {
  getSolanaClusterConfig,
  getSolanaWsEndpoint,
} from "../lib/solanaCluster";
import {
  getStoredWalletId,
  clearStoredWallet,
  ensureConnected,
} from "../walletProviders";

const PAYMENT_METHOD = "USDC";

/** Handles donation intents, signing, verification, and record-only retries. */
export default function useDonationPayment({
  store,
  amount,
  customer,
  detectedCountry,
  validateForm,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [intentId, setIntentId] = useState(null);
  const [txSignature, setTxSignature] = useState(null);
  const [pendingRecord, setPendingRecord] = useState(null);
  const [finalizing, setFinalizing] = useState(false);
  const idempotencyKeyRef = useRef(null);
  const checkoutTokenRef = useRef(null);
  const intentFingerprintRef = useRef(null);
  const builtTransactionRef = useRef(null);
  const submissionRef = useRef(false);

  useEffect(() => {
    let active = true;
    let checking = false;
    const check = async () => {
      if (checking || submissionRef.current || !readPendingPayment("donation"))
        return;
      checking = true;
      try {
        const state = await recoverPendingPayment("donation");
        if (!active || submissionRef.current) return;
        if (state === "completed") {
          requestWalletBalanceRefresh();
          setError(
            "Your previous payment completed. Check your donations before paying again.",
          );
        } else if (state === "expired" || state === "failed") {
          setIntentId(null);
          idempotencyKeyRef.current = null;
          checkoutTokenRef.current = null;
          intentFingerprintRef.current = null;
          builtTransactionRef.current = null;
          setError(
            "The previous transaction did not complete. You can try paying again.",
          );
        }
      } finally {
        checking = false;
      }
    };
    void check();
    const timer = setInterval(() => void check(), 15_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const showError = (message) => {
    setError(message);
    showToast(message, "error");
  };

  const reset = () => {
    setError(null);
    setIntentId(null);
    setTxSignature(null);
    setPendingRecord(null);
    idempotencyKeyRef.current = null;
    checkoutTokenRef.current = null;
    intentFingerprintRef.current = null;
    builtTransactionRef.current = null;
  };

  const ensurePaymentIntent = async (walletAddress) => {
    try {
      let currentIntentId = intentId;
      const fingerprint = JSON.stringify({
        storeId: store.id,
        amount,
        customer,
        detectedCountry,
      });
      if (currentIntentId && intentFingerprintRef.current !== fingerprint) {
        currentIntentId = null;
        setIntentId(null);
        checkoutTokenRef.current = null;
        idempotencyKeyRef.current = null;
        builtTransactionRef.current = null;
      }
      if (!currentIntentId) {
        if (!idempotencyKeyRef.current) {
          idempotencyKeyRef.current = crypto.randomUUID();
        }
        const intent = await createPaymentIntent({
          customer: { ...customer, country: detectedCountry },
          lineItems: [
            {
              type: "donation",
              storeId: store.id,
              title: `Donation to ${store.name}`,
              unitPriceUsdc: amount,
              quantity: 1,
            },
          ],
          walletAddress,
          idempotencyKey: idempotencyKeyRef.current,
        });
        currentIntentId = intent.intentId;
        if (!intent.checkoutToken)
          throw new Error(
            "Checkout access was not returned. Refresh the app before paying.",
          );
        checkoutTokenRef.current = intent.checkoutToken;
        intentFingerprintRef.current = fingerprint;
        setIntentId(currentIntentId);
        if (intent.builtTransaction?.transaction) {
          builtTransactionRef.current = {
            intentId: currentIntentId,
            ...intent.builtTransaction,
          };
        }
      }

      // The transaction builder performs AML screening before payment.
      return currentIntentId;
    } catch (err) {
      setIntentId(null);
      idempotencyKeyRef.current = null;
      checkoutTokenRef.current = null;
      intentFingerprintRef.current = null;
      builtTransactionRef.current = null;
      showError(getPaymentErrorMessage(err));
      return null;
    }
  };

  const recordDonation = async (payload) => {
    setLoading(true);
    setError(null);
    try {
      const verified = await verifyPaymentWithRetry({
        intentId: payload.intentId,
        signature: payload.txSignature,
        walletAddress: payload.walletAddress,
        paymentMethod: PAYMENT_METHOD,
      });
      if (!verified.data?.success)
        throw new Error("Payment settlement is still finalizing.");
      clearPendingPayment("donation");
      await recordOrder(payload);
      setTxSignature(payload.txSignature);
      setPendingRecord(null);
      return true;
    } catch (recordErr) {
      console.error("Could not record donation order:", {
        status: recordErr.response?.status,
      });
      setTxSignature(payload.txSignature);
      setPendingRecord(payload);
      showError(
        "Your donation was paid, but we could not record it yet. Do not pay again. Use Retry recording donation.",
      );
      return false;
    } finally {
      setLoading(false);
    }
  };

  const finalizeConfirmedDonation = async (
    payload,
    alreadyVerified = false,
  ) => {
    setFinalizing(true);
    try {
      if (!alreadyVerified) {
        const verified = await verifyPaymentWithRetry({
          intentId: payload.intentId,
          signature: payload.txSignature,
          walletAddress: payload.walletAddress,
          paymentMethod: PAYMENT_METHOD,
        });
        if (!verified.data?.success)
          throw new Error("Payment settlement is still finalizing.");
      }
      clearPendingPayment("donation");
      await recordOrder(payload);
      setPendingRecord(null);
    } catch (error) {
      console.warn(
        "Donation confirmed; order finalization will retry:",
        error?.message,
      );
      setPendingRecord(payload);
      setError(
        "Your donation was paid, but we could not record it yet. Finalization will retry; do not pay again.",
      );
    } finally {
      setFinalizing(false);
    }
  };

  const pay = async (walletAddress) => {
    if (readPendingPayment("donation")) {
      const recovery = await recoverPendingPayment("donation");
      if (recovery === "expired" || recovery === "failed") {
        setIntentId(null);
        idempotencyKeyRef.current = null;
        checkoutTokenRef.current = null;
        intentFingerprintRef.current = null;
        builtTransactionRef.current = null;
        showError(
          "The previous transaction did not complete. You can try paying again.",
        );
        return false;
      }
      if (recovery === "completed") {
        requestWalletBalanceRefresh();
        showError(
          "Your previous payment completed. Check your donations before paying again.",
        );
        return false;
      }
      if (recovery !== "none") {
        showError(
          "A previous payment is still being checked. Please wait before trying again.",
        );
        return false;
      }
    }
    const formError = validateForm();
    if (formError) {
      showError(formError);
      return false;
    }

    const walletId = getStoredWalletId();
    if (!walletId || !walletAddress) {
      showError("Please connect your wallet first.");
      return false;
    }

    if (submissionRef.current) return false;
    submissionRef.current = true;

    setLoading(true);
    setError(null);

    let provider;
    let signatureToVerify = null;
    try {
      provider = await ensureConnected(walletId, walletAddress);
    } catch (err) {
      if (
        err.message === "wallet_account_mismatch" ||
        err.message === "wallet_not_installed"
      ) {
        clearStoredWallet();
      }
      showError(
        err.message === "wallet_account_mismatch"
          ? "Your wallet's active account has changed. Please reconnect and try again."
          : "Please connect your wallet first.",
      );
      setLoading(false);
      submissionRef.current = false;
      return false;
    }

    try {
      // Route imports and SSR do not need a payment RPC connection.
      const solanaRpc = getSolanaClusterConfig().rpc;
      const solanaConnection = new Connection(solanaRpc, {
        commitment: "confirmed",
        wsEndpoint: getSolanaWsEndpoint(solanaRpc),
      });
      const currentIntentId = await ensurePaymentIntent(walletAddress);
      if (!currentIntentId) return false;

      let built = builtTransactionRef.current;
      const reusedBuild = built?.intentId === currentIntentId;
      if (!reusedBuild) {
        const buildResponse = await makePaymentsRequest.post(
          "/webthree/build-payment-transaction",
          {
            intentId: currentIntentId,
            walletAddress,
            paymentMethod: PAYMENT_METHOD,
            feeMode: "buyer",
          },
        );
        built = {
          intentId: currentIntentId,
          ...buildResponse.data,
        };
        builtTransactionRef.current = built;
      }
      const { orderId, transaction: serializedTransaction } = built;

      const result = await signSendConfirm(
        solanaConnection,
        provider,
        serializedTransaction,
        {
          onSignature: (signature, latestBlockhash) =>
            savePendingPayment("donation", {
              intentId: currentIntentId,
              signature,
              lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
              checkoutToken: checkoutTokenRef.current,
              walletAddress,
              paymentMethod: PAYMENT_METHOD,
            }),
          onRetry: () =>
            showToast("That approval took a little long. Retrying…", "info"),
        },
      );
      const { signature } = result;
      builtTransactionRef.current = null;

      signatureToVerify = signature;
      const verifyResponse = await verifyPaymentWithRetry({
        intentId: currentIntentId,
        signature,
        walletAddress,
        paymentMethod: PAYMENT_METHOD,
      });
      if (!verifyResponse.data?.success) {
        showError(
          "Your payment may have been sent and is still being checked. Please do not pay again yet.",
        );
        return false;
      }
      const orderPayload = {
        intentId: currentIntentId,
        checkoutToken: checkoutTokenRef.current,
        externalOrderId: orderId,
        type: "donation",
        storeId: store.id,
        amountUsdc: amount,
        paymentMethod: PAYMENT_METHOD,
        walletAddress,
        txSignature: signature,
        customer: { ...customer, country: detectedCountry },
      };
      setTxSignature(signature);
      setPendingRecord(orderPayload);
      requestWalletBalanceRefresh();
      void finalizeConfirmedDonation(orderPayload, true);
      return true;
    } catch (err) {
      console.error("Donation payment error:", {
        status: err.response?.status,
        code: err.code,
      });
      if (signatureToVerify) {
        showError(
          "Your payment may have been sent and is still being checked. Please do not pay again yet.",
        );
      } else if (err.code === "SOLANA_TRANSACTION_FAILED") {
        clearPendingPayment("donation");
        showError(
          "The transaction failed on the Solana network. No payment was completed.",
        );
      } else if (err.code === 4001) {
        showError("Transaction cancelled.");
      } else if (err.paymentStage === "sign") {
        showError("Could not sign the transaction. Please try again.");
      } else if (err.paymentStage === "blockhash") {
        showError("That approval took too long. Please try again.");
      } else {
        showError(
          err.response?.data?.message ||
            err.response?.data?.error?.message ||
            "Payment failed. Please try again.",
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
    txSignature,
    pendingRecord,
    finalizing,
    pay,
    recordDonation,
    reset,
  };
}
