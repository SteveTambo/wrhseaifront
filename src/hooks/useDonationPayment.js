import { useRef, useState } from "react";
import { createSolanaConnection } from "../lib/solanaConnection";
import { makePaymentsRequest } from "../makePaymentsRequest";
import { createPaymentIntent } from "../createPaymentIntent";
import { getPaymentErrorMessage } from "../lib/paymentError";
import { asPaymentError, toBuiltPaymentTransaction } from "../lib/paymentTypes";
import { recordOrder } from "../api/storeApi";
import { showToast } from "../lib/toastStore";
import { requestWalletBalanceRefresh } from "../lib/walletBalanceEvents";
import { signSendConfirm } from "../lib/signSendConfirm";
import { verifyPaymentWithRetry } from "../lib/verifyPaymentWithRetry";
import { isIntentUnpaid } from "../lib/intentUnpaid";
import { clearPendingPayment, savePendingPayment } from "../lib/pendingPayment";
import usePendingPaymentRecovery from "./usePendingPaymentRecovery";
import useCheckoutScan from "./useCheckoutScan";
import {
  paymentScanStorage,
  preparePaymentScan,
  recoverScanPayment,
} from "../lib/paymentScan";
import {
  getStoredWalletId,
  clearStoredWallet,
  ensureConnected,
} from "../walletProviders";

const PAYMENT_METHOD = "USDC";
const DELAYED_RECORD_MESSAGE =
  "Your donation was paid. Recording it is taking longer than usual, but it will be recorded automatically within a few minutes, so you can close this. Do not pay again.";

/** @typedef {import("../lib/paymentTypes").BuiltPaymentTransaction} BuiltPaymentTransaction */
/** @typedef {Extract<import("../api/requestTypes").OrderCreateInput, { type: "donation" }> & { intentId: string, txSignature: string, walletAddress: string }} DonationRecord */
/** @typedef {Omit<DonationRecord, "txSignature"|"walletAddress">} ScanDonationRecord */
/** @typedef {{ store: { id: string|number, name: string }, amount: number, customer: Record<string, string|undefined>, detectedCountry: string|undefined, validateForm: () => string|null|undefined, open?: boolean }} DonationInput */

/**
 * Handles donation intents, signing, verification, and record-only retries.
 * @param {DonationInput} input
 */
export default function useDonationPayment({
  store,
  amount,
  customer,
  detectedCountry,
  validateForm,
  open = true,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(/** @type {string|null} */ (null));
  const [intentId, setIntentId] = useState(/** @type {string|null} */ (null));
  const [txSignature, setTxSignature] = useState(
    /** @type {string|null} */ (null),
  );
  const [pendingRecord, setPendingRecord] = useState(
    /** @type {DonationRecord|null} */ (null),
  );
  const [finalizing, setFinalizing] = useState(false);
  const [paidAmount, setPaidAmount] = useState(
    /** @type {number|null} */ (null),
  );
  const idempotencyKeyRef = useRef(/** @type {string|null} */ (null));
  const checkoutTokenRef = useRef(/** @type {string|null} */ (null));
  const intentFingerprintRef = useRef(/** @type {string|null} */ (null));
  const builtTransactionRef = useRef(
    /** @type {BuiltPaymentTransaction|null} */ (null),
  );
  const submissionRef = useRef(false);

  /** @param {string} message */
  const showError = (message) => {
    setError(message);
    showToast(message, "error");
  };

  const checkBeforePaying = usePendingPaymentRecovery({
    flow: "donation",
    submissionRef,
    completedMessage:
      "Your previous payment completed. Check your donations before paying again.",
    onDiscard: () => {
      setIntentId(null);
      idempotencyKeyRef.current = null;
      checkoutTokenRef.current = null;
      intentFingerprintRef.current = null;
      builtTransactionRef.current = null;
    },
    setError,
    showError,
  });

  const reset = () => {
    scanFlow.cancelScan();
    setError(null);
    setIntentId(null);
    setTxSignature(null);
    setPaidAmount(null);
    setPendingRecord(null);
    idempotencyKeyRef.current = null;
    checkoutTokenRef.current = null;
    intentFingerprintRef.current = null;
    builtTransactionRef.current = null;
  };

  /**
   * @param {string|undefined} walletAddress
   * @param {{ amount: number, customer: Record<string, string|undefined>, detectedCountry: string|undefined }} [input] the donation to pay; the form's, unless a replacement QR re-uses the details of the code it replaces
   * @returns {Promise<string|null>}
   */
  const ensurePaymentIntent = async (
    walletAddress,
    input = { amount, customer, detectedCountry },
  ) => {
    try {
      let currentIntentId = intentId;
      const fingerprint = JSON.stringify({
        storeId: store.id,
        amount: input.amount,
        customer: input.customer,
        detectedCountry: input.detectedCountry,
        // The intent and its built transaction belong to one wallet.
        walletAddress,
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
          customer: { ...input.customer, country: input.detectedCountry },
          lineItems: [
            {
              type: "donation",
              storeId: store.id,
              title: `Donation to ${store.name}`,
              unitPriceUsdc: input.amount,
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
          builtTransactionRef.current = toBuiltPaymentTransaction(
            currentIntentId,
            intent.builtTransaction,
          );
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
      showError(
        getPaymentErrorMessage(
          /** @type {import("axios").AxiosError} */ (
            /** @type {unknown} */ (err)
          ),
        ),
      );
      return null;
    }
  };

  /** @param {DonationRecord} payload */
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
      if (!verified.data.success)
        throw new Error("Payment settlement is still finalizing.");
      clearPendingPayment("donation");
      setPaidAmount(Number(payload.amountUsdc));
      await recordOrder(payload);
      setTxSignature(payload.txSignature);
      setPendingRecord(null);
      return true;
    } catch (recordErr) {
      console.error("Could not record donation order:", {
        status: asPaymentError(recordErr).response?.status,
      });
      setTxSignature(payload.txSignature);
      setPendingRecord(payload);
      // wrhseapi's payment settlement consumer records paid donations from
      // the payment service's events, so closing the dialog is safe.
      showError(DELAYED_RECORD_MESSAGE);
      return false;
    } finally {
      setLoading(false);
    }
  };

  /** @param {DonationRecord} payload @param {boolean} [alreadyVerified] */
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
        if (!verified.data.success)
          throw new Error("Payment settlement is still finalizing.");
      }
      clearPendingPayment("donation");
      setPaidAmount(Number(payload.amountUsdc));
      await recordOrder(payload);
      setPendingRecord(null);
    } catch (error) {
      console.warn(
        "Donation confirmed; order finalization will retry:",
        asPaymentError(error).message,
      );
      setPendingRecord(payload);
      setError(DELAYED_RECORD_MESSAGE);
    } finally {
      setFinalizing(false);
    }
  };

  const scanScope = `donation:${store.id}`;
  const scanFlow = useCheckoutScan({
    scope: scanScope,
    enabled: open,
    storage:
      /** @type {ReturnType<typeof paymentScanStorage<ScanDonationRecord>>} */ (
        paymentScanStorage(scanScope)
      ),
    submissionRef,
    setLoading,
    showError,
    recoverPaid: recoverScanPayment,
    onPaid: (scan, payment) => {
      const payload = {
        ...scan.payload,
        txSignature: payment.signature,
        walletAddress: payment.walletAddress,
      };
      setTxSignature(payment.signature);
      setPaidAmount(Number(payload.amountUsdc));
      setPendingRecord(payload);
      requestWalletBalanceRefresh();
      void finalizeConfirmedDonation(payload, true);
    },
  });

  /**
   * @param {{ amount: number, customer: Record<string, string|undefined>, detectedCountry: string|undefined }} [input] see ensurePaymentIntent
   */
  const startDonationScan = (input = { amount, customer, detectedCountry }) =>
    scanFlow.startScan(async () => {
      const currentIntentId = await ensurePaymentIntent(undefined, input);
      if (!currentIntentId) return null;
      return preparePaymentScan(currentIntentId, PAYMENT_METHOD, {
        intentId: currentIntentId,
        checkoutToken: /** @type {string} */ (checkoutTokenRef.current),
        externalOrderId: currentIntentId,
        type: "donation",
        storeId: store.id,
        amountUsdc: input.amount,
        paymentMethod: PAYMENT_METHOD,
        customer: { ...input.customer, country: input.detectedCountry },
      });
    });

  const scanPay = async () => {
    if (submissionRef.current) return;
    setError(null);
    if (scanFlow.hasPendingScan()) {
      scanFlow.resumeScan();
      return;
    }
    if (!(await checkBeforePaying())) return;
    const formError = validateForm();
    if (formError) {
      showError(formError);
      return;
    }
    await startDonationScan();
  };

  // A replacement QR pays the same donation as the one it replaces. The form
  // may no longer hold it (closing the dialog clears the form but keeps a
  // pending code), so the saved snapshot is used rather than validating
  // whatever the form holds now.
  const newScan = async () => {
    const saved = scanFlow.scan?.payload;
    scanFlow.cancelScan();
    if (!(await scanFlow.releaseScan())) return;
    reset();
    if (!saved) {
      await scanPay();
      return;
    }
    if (!(await checkBeforePaying())) return;
    /** @type {Record<string, string|undefined>} */
    const details = { ...saved.customer };
    const country = details.country;
    delete details.country;
    await startDonationScan({
      amount: Number(saved.amountUsdc),
      customer: details,
      detectedCountry: country,
    });
  };

  /** @param {string|null|undefined} walletAddress @returns {Promise<boolean>} */
  const pay = async (walletAddress) => {
    if (scanFlow.hasPendingScan()) {
      scanFlow.resumeScan();
      return false;
    }
    if (!(await checkBeforePaying())) return false;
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
    /** @type {string|null} */
    let signatureToVerify = null;
    /** @type {string|null} */
    let attemptedIntentId = null;
    let registrationRefused = false;
    try {
      provider = await ensureConnected(walletId, walletAddress);
    } catch (caught) {
      const err = asPaymentError(caught);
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
      const solanaConnection = await createSolanaConnection();
      const currentIntentId = await ensurePaymentIntent(walletAddress);
      if (!currentIntentId) return false;
      attemptedIntentId = currentIntentId;

      let built = builtTransactionRef.current;
      if (!built || built.intentId !== currentIntentId) {
        const buildResponse = await makePaymentsRequest.post(
          "/webthree/build-payment-transaction",
          {
            intentId: currentIntentId,
            walletAddress,
            paymentMethod: PAYMENT_METHOD,
            feeMode: "buyer",
          },
        );
        built = toBuiltPaymentTransaction(currentIntentId, buildResponse.data);
        builtTransactionRef.current = built;
      }
      const { orderId, transaction: serializedTransaction } = built;
      // The order is saved under this id. Without it a paid donation could
      // only be recorded by the settlement consumer, so stop before signing.
      if (!orderId)
        throw new Error("The payment service returned no order reference.");
      const checkoutToken = checkoutTokenRef.current;
      if (!checkoutToken)
        throw new Error(
          "Checkout access was not returned. Refresh the app before paying.",
        );

      const result = await signSendConfirm(
        solanaConnection,
        provider,
        serializedTransaction,
        {
          onRejected: () => clearPendingPayment("donation"),
          onSignature: async (signature, latestBlockhash) => {
            try {
              await makePaymentsRequest.post(
                "/webthree/register-payment-attempt",
                {
                  intentId: currentIntentId,
                  signature,
                  blockhash: latestBlockhash.blockhash,
                  lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
                  walletAddress,
                  paymentMethod: PAYMENT_METHOD,
                },
              );
            } catch (registerError) {
              // Registration comes before the broadcast, so a refusal means
              // nothing was sent.
              registrationRefused =
                asPaymentError(registerError).response?.status === 400;
              throw registerError;
            }
            savePendingPayment("donation", {
              intentId: currentIntentId,
              signature,
              lastValidBlockHeight: latestBlockhash.lastValidBlockHeight,
              checkoutToken,
              walletAddress,
              paymentMethod: PAYMENT_METHOD,
            });
          },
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
      if (!verifyResponse.data.success) {
        showError(
          "Your payment may have been sent and is still being checked. Please do not pay again yet.",
        );
        return false;
      }
      /** @type {DonationRecord} */
      const orderPayload = {
        intentId: currentIntentId,
        checkoutToken,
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
    } catch (caught) {
      const err = asPaymentError(caught);
      console.error("Donation payment error:", {
        status: err.response?.status,
        code: err.code,
      });
      if (signatureToVerify) {
        showError(
          "Your payment may have been sent and is still being checked. Please do not pay again yet.",
        );
      } else if (
        registrationRefused &&
        attemptedIntentId &&
        (await isIntentUnpaid(attemptedIntentId))
      ) {
        // Expired or refused before anything was sent: the next press starts
        // a fresh intent instead of repeating the refusal.
        setIntentId(null);
        idempotencyKeyRef.current = null;
        checkoutTokenRef.current = null;
        intentFingerprintRef.current = null;
        builtTransactionRef.current = null;
        showError(
          "That payment attempt expired. Press Pay again to start a fresh one.",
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
    paidAmount,
    pendingRecord,
    finalizing,
    pay,
    recordDonation,
    reset,
    scan: scanFlow.scan,
    scanWaiting: scanFlow.scanWaiting,
    scanPay,
    newScan,
    cancelScan: scanFlow.cancelScan,
    resumeScan: scanFlow.resumeScan,
  };
}
