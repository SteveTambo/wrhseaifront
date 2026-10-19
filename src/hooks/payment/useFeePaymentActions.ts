import { apiErrorMessage } from "../../lib/apiErrorMessage";
import type {
  FeePaymentDetails,
  FeeIntent,
  FeePaymentMethod,
  FeeProcessingStep,
  HeldFee,
} from "./feePaymentTypes";
import useFeeScan from "../useFeeScan";
import useIntentPayment from "./useIntentPayment";
import { savePaidPublicationFee } from "../../lib/paidPublicationFee";

interface FeePaymentActionOptions {
  paymentMode: "wallet" | "scan";
  paymentMethod: FeePaymentMethod;
  setPaymentMethod: (method: FeePaymentMethod) => void;
  walletAddress: string | null;
  idempotencyKey: string | null;
  setIdempotencyKey: (key: string | null) => void;
  setProcessing: (step: FeeProcessingStep | null) => void;
  busy: boolean;
  scanFlow: ReturnType<typeof useFeeScan>;
  paymentFlow: ReturnType<typeof useIntentPayment>;
  owner: string;
  makeIntent: (idempotencyKey: string) => Promise<FeeIntent>;
  holdAlreadyPaid: (intentId: string) => void;
  holdPaidFee: (fee: HeldFee) => void;
  releaseIntent: (intentId: string | null) => void;
  replaceIntent: (intentId: string) => void;
  finish: (fee: HeldFee) => Promise<void>;
  setError: (message: string | null) => void;
  messages: {
    paymentStart: string;
    paidUpdateFailure: string;
    retryUpdateFailure: string;
  };
  onPaymentConfirmed?: (fee: HeldFee, details: FeePaymentDetails) => void;
}

export default function useFeePaymentActions({
  paymentMode,
  paymentMethod,
  setPaymentMethod,
  walletAddress,
  idempotencyKey,
  setIdempotencyKey,
  setProcessing,
  busy,
  scanFlow,
  paymentFlow,
  owner,
  makeIntent,
  holdAlreadyPaid,
  holdPaidFee,
  releaseIntent,
  replaceIntent,
  finish,
  setError,
  messages,
  onPaymentConfirmed,
}: FeePaymentActionOptions) {
  const pay = async () => {
    if (busy) return;
    setError(null);
    if (paymentMode === "scan" || scanFlow.hasPendingScan()) {
      await scanFlow.pay(async () => {
        const key = idempotencyKey || crypto.randomUUID();
        setIdempotencyKey(key);
        const intent = await makeIntent(key);
        if (intent.alreadyPaid) {
          holdAlreadyPaid(intent.intentId);
          return null;
        }
        return intent;
      }, paymentMethod);
      return;
    }

    setProcessing("preparing");
    let paidSignature: string | null = null;
    let paidIntentId: string | null = null;
    try {
      const key = idempotencyKey || crypto.randomUUID();
      setIdempotencyKey(key);
      const intent = await makeIntent(key);
      if (intent.alreadyPaid) {
        holdAlreadyPaid(intent.intentId);
        return;
      }
      paidIntentId = intent.intentId;
      setProcessing("wallet");
      const result = await paymentFlow.payIntent({
        intentId: intent.intentId,
        walletAddress,
        paymentMethod,
      });
      if (!result || !result.success) {
        releaseIntent(paidIntentId);
        return;
      }

      paidSignature = result.signature;
      const fee = { intentId: intent.intentId, txSignature: result.signature };
      savePaidPublicationFee(fee, owner);
      onPaymentConfirmed?.(fee, { paymentMethod, walletAddress });
      setProcessing("verifying");
      await finish(fee);
    } catch (caught) {
      if (paidSignature && paidIntentId) {
        const fee = { intentId: paidIntentId, txSignature: paidSignature };
        holdPaidFee(fee);
        setError(apiErrorMessage(caught, messages.paidUpdateFailure));
      } else {
        releaseIntent(paidIntentId);
        setError(apiErrorMessage(caught, messages.paymentStart));
      }
    } finally {
      setProcessing(null);
    }
  };

  const retryUpdate = async (paidFee: HeldFee | null) => {
    if (!paidFee || busy) return;
    setError(null);
    setProcessing("verifying");
    try {
      await finish(paidFee);
    } catch (caught) {
      setError(apiErrorMessage(caught, messages.retryUpdateFailure));
    } finally {
      setProcessing(null);
    }
  };

  const newCode = async () => {
    if (!scanFlow.scan) return;
    const releasedIntentId = scanFlow.scan.intentId;
    const method = scanFlow.scan.paymentMethod;
    if (!(await scanFlow.newCode())) return;
    const key = crypto.randomUUID();
    setIdempotencyKey(key);
    setPaymentMethod(method);
    replaceIntent(releasedIntentId);
    await scanFlow.pay(async () => {
      const intent = await makeIntent(key);
      if (intent.alreadyPaid) {
        holdAlreadyPaid(intent.intentId);
        return null;
      }
      return intent;
    }, method);
  };

  // Voids the QR (when the payment service agrees); the next payment gets a
  // fresh intent.
  const cancelScanPayment = async () => {
    if (await scanFlow.cancelPayment()) setIdempotencyKey(crypto.randomUUID());
  };

  return { pay, retryUpdate, newCode, cancelScanPayment };
}
