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

/**
 * Owns the donation payment state machine. The dialog keeps form and step
 * state; this hook owns the payment intent, wallet signature, verification,
 * and record-only retry path so it cannot be accidentally duplicated by UI.
 */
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
  const idempotencyKeyRef = useRef(null);
  const checkoutTokenRef = useRef(null);
  const submissionRef = useRef(false);

  useEffect(() => {
    const pending = readPendingPayment("donation");
    if (!pending?.intentId || !pending?.signature) return;
    makePaymentsRequest
      .post("/webthree/verify-payment", {
        intentId: pending.intentId,
        signature: pending.signature,
        walletAddress: pending.walletAddress,
        paymentMethod: pending.paymentMethod,
      })
      .then((response) => {
        if (response.data?.success) {
          clearPendingPayment("donation");
          requestWalletBalanceRefresh();
        }
      })
      .catch(() => {});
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
  };

  const ensurePaymentIntent = async () => {
    try {
      let currentIntentId = intentId;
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
          idempotencyKey: idempotencyKeyRef.current,
        });
        currentIntentId = intent.intentId;
        if (!intent.checkoutToken)
          throw new Error(
            "Checkout access was not returned. Refresh the app before paying.",
          );
        checkoutTokenRef.current = intent.checkoutToken;
        setIntentId(currentIntentId);
      }

      // build-payment-transaction performs the authoritative AML check. Do
      // not make a second intent lookup and screening request before it.
      return currentIntentId;
    } catch (err) {
      showError(getPaymentErrorMessage(err));
      return null;
    }
  };

  const recordDonation = async (payload) => {
    setLoading(true);
    setError(null);
    try {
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

  const pay = async (walletAddress) => {
    if (readPendingPayment("donation")) {
      showError(
        "A previous payment is still being checked. Please wait before trying again.",
      );
      return false;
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
    let confirmationUnknown = false;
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
      const currentIntentId = await ensurePaymentIntent();
      if (!currentIntentId) return false;

      const buildResponse = await makePaymentsRequest.post(
        "/webthree/build-payment-transaction",
        {
          intentId: currentIntentId,
          walletAddress,
          paymentMethod: PAYMENT_METHOD,
          feeMode: "buyer",
        },
      );
      const {
        orderId,
        transaction: serializedTransaction,
        blockhash,
        lastValidBlockHeight,
      } = buildResponse.data;

      const result = await signSendConfirm(
        solanaConnection,
        provider,
        serializedTransaction,
        {
          initialBlockhash:
            typeof blockhash === "string" &&
            Number.isFinite(Number(lastValidBlockHeight))
              ? {
                  blockhash,
                  lastValidBlockHeight: Number(lastValidBlockHeight),
                }
              : undefined,
          onSignature: (signature) =>
            savePendingPayment("donation", {
              intentId: currentIntentId,
              signature,
              checkoutToken: checkoutTokenRef.current,
              walletAddress,
              paymentMethod: PAYMENT_METHOD,
            }),
          onRetry: () =>
            showToast("That approval took a little long. Retrying…", "info"),
        },
      );
      const { signature } = result;
      confirmationUnknown = !result.confirmed;

      const verifyResponse = await makePaymentsRequest.post(
        "/webthree/verify-payment",
        {
          intentId: currentIntentId,
          signature,
          walletAddress,
          paymentMethod: PAYMENT_METHOD,
        },
      );
      if (!verifyResponse.data?.success) {
        showError(
          confirmationUnknown
            ? "Your payment may have been sent and is still being checked. Please do not pay again yet."
            : "Payment could not be verified. Please contact support.",
        );
        return false;
      }
      clearPendingPayment("donation");

      requestWalletBalanceRefresh();

      await recordDonation({
        checkoutToken: checkoutTokenRef.current,
        externalOrderId: orderId,
        type: "donation",
        storeId: store.id,
        amountUsdc: amount,
        paymentMethod: PAYMENT_METHOD,
        walletAddress,
        txSignature: signature,
        customer: { ...customer, country: detectedCountry },
      });
      return true;
    } catch (err) {
      console.error("Donation payment error:", {
        status: err.response?.status,
        code: err.code,
      });
      if (confirmationUnknown) {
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
    pay,
    recordDonation,
    reset,
  };
}
