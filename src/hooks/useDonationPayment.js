import { useRef, useState } from "react";
import { Connection, Transaction } from "@solana/web3.js";
import { makePaymentsRequest } from "../makePaymentsRequest";
import { createPaymentIntent } from "../createPaymentIntent";
import { getPaymentErrorMessage } from "../lib/paymentError";
import { recordOrder } from "../api/storeApi";
import { showToast } from "../lib/toastStore";
import { requestWalletBalanceRefresh } from "../lib/walletBalanceEvents";
import {
  getSolanaClusterConfig,
  getSolanaWsEndpoint,
} from "../lib/solanaCluster";
import {
  getStoredWalletId,
  clearStoredWallet,
  ensureConnected,
} from "../walletProviders";

const MAX_BLOCKHASH_RETRIES = 2;
const PAYMENT_METHOD = "USDC";

function isBlockhashExpiredError(err) {
  return /blockhash not found|block height exceeded/i.test(err?.message || "");
}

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

  const ensureIntentAndEligibility = async (walletAddress) => {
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

      const response = await makePaymentsRequest.get(
        `/webthree/check-aml-eligibility?intentId=${currentIntentId}&wallet=${walletAddress}`,
      );
      if (!response.data?.eligible) {
        showError("This wallet is not eligible to complete this transaction.");
        return null;
      }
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
      const currentIntentId = await ensureIntentAndEligibility(walletAddress);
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
      const { orderId, transaction: serializedTransaction } =
        buildResponse.data;

      let signature;
      for (let attempt = 0; ; attempt += 1) {
        const transaction = Transaction.from(
          Buffer.from(serializedTransaction, "base64"),
        );
        if (attempt > 0) {
          const { blockhash } =
            await solanaConnection.getLatestBlockhash("confirmed");
          transaction.recentBlockhash = blockhash;
        }

        let signedTransaction;
        try {
          signedTransaction = await provider.signTransaction(transaction);
        } catch (signErr) {
          showError(
            signErr.code === 4001
              ? "Transaction cancelled."
              : "Could not sign the transaction. Please try again.",
          );
          return false;
        }

        try {
          signature = await solanaConnection.sendRawTransaction(
            signedTransaction.serialize(),
            { skipPreflight: false, maxRetries: 3 },
          );
          await solanaConnection.confirmTransaction(signature, "confirmed");
          break;
        } catch (sendErr) {
          if (
            isBlockhashExpiredError(sendErr) &&
            attempt < MAX_BLOCKHASH_RETRIES
          ) {
            showToast("That approval took a little long. Retrying…", "info");
            continue;
          }
          throw sendErr;
        }
      }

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
        showError("Payment could not be verified. Please contact support.");
        return false;
      }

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
      console.error("Donation payment error:", err);
      showError(
        err.response?.data?.message ||
          err.response?.data?.error?.message ||
          "Payment failed. Please try again.",
      );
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
