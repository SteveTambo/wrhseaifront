import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import i18n from "../../i18n";
import { buildPaymentTransaction } from "../../lib/checkout/buildPaymentTransaction";
import { showToast } from "../../lib/toastStore";
import {
  asPaymentError,
  type BuiltPaymentTransaction,
} from "../../lib/paymentTypes";
import { isIntentBuildRefusal } from "./walletPaymentErrors";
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
      dependencies.showError(i18n.t("donate.errors.connectWallet"));
      return false;
    }
    if (submissionRef.current) return false;
    submissionRef.current = true;
    dependencies.setLoading(true);
    dependencies.setError(null);

    let signatureToVerify: string | null = null;
    let attemptedIntentId: string | null = null;
    let registrationRefused = false;
    let buildRefused = false;
    try {
      let provider;
      try {
        provider = await connectPaymentWallet(walletAddress);
      } catch (caught) {
        dependencies.showError(walletConnectionFailureMessage(caught));
        return false;
      }
      if (!provider) {
        dependencies.showError(i18n.t("donate.errors.connectWallet"));
        return false;
      }

      // Route imports and SSR do not need a payment RPC connection.
      const solanaConnection = await createSolanaConnection();
      const currentIntentId = await intent.ensure(walletAddress);
      if (!currentIntentId) return false;
      attemptedIntentId = currentIntentId;

      let built = intent.builtTransactionRef.current;
      if (!built || built.intentId !== currentIntentId) {
        try {
          built = await buildPaymentTransaction({
            intentId: currentIntentId,
            walletAddress,
            paymentMethod: PAYMENT_METHOD,
          });
        } catch (buildError) {
          // Refused for the intent itself (not the wallet's funds): the next
          // attempt needs a fresh intent, not this one again.
          buildRefused = isIntentBuildRefusal(asPaymentError(buildError));
          throw buildError;
        }
        intent.builtTransactionRef.current = built;
      }
      const { orderId, transaction: serializedTransaction } = built;
      if (!orderId) throw new Error(i18n.t("donate.errors.noOrderReference"));
      const checkoutToken = intent.checkoutTokenRef.current;
      if (!checkoutToken)
        throw new Error(i18n.t("donate.errors.checkoutAccessMissing"));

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
        onRetry: () => showToast(i18n.t("donate.errors.approvalRetry"), "info"),
      });
      const { signature } = confirmation;
      if (!verification.data.success) {
        dependencies.showError(i18n.t("donate.errors.mayHaveBeenSent"));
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
        {
          signatureToVerify,
          attemptedIntentId,
          registrationRefused,
          buildRefused,
        },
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
