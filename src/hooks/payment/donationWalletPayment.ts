import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { makePaymentsRequest } from "../../makePaymentsRequest";
import { showToast } from "../../lib/toastStore";
import { toBuiltPaymentTransaction } from "../../lib/paymentTypes";
import type { BuiltPaymentTransaction } from "../../lib/paymentTypes";
import { requestWalletBalanceRefresh } from "../../lib/walletBalanceEvents";
import { createSolanaConnection } from "../../lib/solanaConnection";
import {
  connectPaymentWallet,
  walletConnectionFailureMessage,
} from "./walletConnection";
import { handleDonationPaymentError } from "./donationPaymentErrors";
import type { DonationRecord } from "./useDonationOrderRecords";
import { executeSolanaIntentPayment } from "./executeSolanaIntentPayment";

const PAYMENT_METHOD = "USDC";
type Dependencies = {
  store: { id: string | number };
  amount: number;
  customer: Record<string, string | undefined>;
  detectedCountry: string | undefined;
  validateForm: () => string | null | undefined;
  submissionRef: MutableRefObject<boolean>;
  checkBeforePaying: () => Promise<boolean>;
  showError: (message: string) => void;
  setError: Dispatch<SetStateAction<string | null>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setTxSignature: Dispatch<SetStateAction<string | null>>;
  intent: {
    ensure: (walletAddress: string | undefined) => Promise<string | null>;
    setIntentId: Dispatch<SetStateAction<string | null>>;
    idempotencyKeyRef: MutableRefObject<string | null>;
    checkoutTokenRef: MutableRefObject<string | null>;
    intentFingerprintRef: MutableRefObject<string | null>;
    builtTransactionRef: MutableRefObject<BuiltPaymentTransaction | null>;
  };
  scanFlow: { hasPendingScan: () => boolean; resumeScan: () => void };
  records: {
    setPendingRecord: (payload: DonationRecord) => void;
    finalizeConfirmedDonation: (
      payload: DonationRecord,
      alreadyVerified?: boolean,
    ) => Promise<void>;
  };
};

export function createDonationWalletPayment(dependencies: Dependencies) {
  return async (walletAddress: string | null | undefined): Promise<boolean> => {
    const {
      store,
      amount,
      customer,
      detectedCountry,
      submissionRef,
      intent,
      records,
      scanFlow,
    } = dependencies;
    if (scanFlow.hasPendingScan()) {
      scanFlow.resumeScan();
      return false;
    }
    if (!(await dependencies.checkBeforePaying())) return false;
    const formError = dependencies.validateForm();
    if (formError) {
      dependencies.showError(formError);
      return false;
    }
    if (!walletAddress) {
      dependencies.showError("Please connect your wallet first.");
      return false;
    }
    if (submissionRef.current) return false;
    submissionRef.current = true;
    dependencies.setLoading(true);
    dependencies.setError(null);

    let signatureToVerify: string | null = null;
    let attemptedIntentId: string | null = null;
    let registrationRefused = false;
    try {
      let provider;
      try {
        provider = await connectPaymentWallet(walletAddress);
      } catch (caught) {
        dependencies.showError(walletConnectionFailureMessage(caught));
        return false;
      }
      if (!provider) {
        dependencies.showError("Please connect your wallet first.");
        return false;
      }

      // Route imports and SSR do not need a payment RPC connection.
      const solanaConnection = await createSolanaConnection();
      const currentIntentId = await intent.ensure(walletAddress);
      if (!currentIntentId) return false;
      attemptedIntentId = currentIntentId;

      let built = intent.builtTransactionRef.current;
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
        intent.builtTransactionRef.current = built;
      }
      const { orderId, transaction: serializedTransaction } = built;
      if (!orderId)
        throw new Error("The payment service returned no order reference.");
      const checkoutToken = intent.checkoutTokenRef.current;
      if (!checkoutToken)
        throw new Error(
          "Checkout access was not returned. Refresh the app before paying.",
        );

      const { confirmation, verification } = await executeSolanaIntentPayment({
        connection: solanaConnection,
        provider,
        transaction: serializedTransaction,
        flow: "donation",
        intentId: currentIntentId,
        walletAddress,
        paymentMethod: PAYMENT_METHOD,
        checkoutToken,
        onRegistrationRefused: (refused) => {
          registrationRefused = refused;
        },
        onSigned: ({ signature }) => {
          intent.builtTransactionRef.current = null;
          signatureToVerify = signature;
        },
        onRetry: () =>
          showToast("That approval took a little long. Retrying…", "info"),
      });
      const { signature } = confirmation;
      if (!verification.data.success) {
        dependencies.showError(
          "Your payment may have been sent and is still being checked. Please do not pay again yet.",
        );
        return false;
      }

      const payload: DonationRecord = {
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
      dependencies.setTxSignature(signature);
      records.setPendingRecord(payload);
      requestWalletBalanceRefresh();
      void records.finalizeConfirmedDonation(payload);
      return true;
    } catch (caught) {
      await handleDonationPaymentError(
        caught,
        { signatureToVerify, attemptedIntentId, registrationRefused },
        {
          setIntentId: intent.setIntentId,
          idempotencyKeyRef: intent.idempotencyKeyRef,
          checkoutTokenRef: intent.checkoutTokenRef,
          intentFingerprintRef: intent.intentFingerprintRef,
          builtTransactionRef: intent.builtTransactionRef,
          showError: dependencies.showError,
        },
      );
      return false;
    } finally {
      dependencies.setLoading(false);
      submissionRef.current = false;
    }
  };
}
