import { useState } from "react";
import i18n from "../../i18n";
import type { Dispatch, SetStateAction } from "react";
import { recordOrder } from "../../api/storeApi";
import type { OrderCreateInput } from "../../api/requestTypes";
import { asPaymentError } from "../../lib/paymentTypes";
import { clearPendingPayment } from "../../lib/pendingPayment";
import { verifyPaymentWithRetry } from "../../lib/verifyPaymentWithRetry";

export type DonationRecord = Extract<OrderCreateInput, { type: "donation" }> & {
  intentId: string;
  txSignature: string;
  walletAddress: string;
};

type Dependencies = {
  setLoading: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string | null>>;
  setTxSignature: Dispatch<SetStateAction<string | null>>;
  showError: (message: string) => void;
};

const delayedRecordMessage = () => i18n.t("donate.errors.recordDelayed");

export function useDonationOrderRecords(dependencies: Dependencies) {
  const [pendingRecord, setPendingRecord] = useState<DonationRecord | null>(
    null,
  );
  const [finalizing, setFinalizing] = useState(false);
  const [paidAmount, setPaidAmount] = useState<number | null>(null);

  const recordDonation = async (payload: DonationRecord): Promise<boolean> => {
    dependencies.setLoading(true);
    dependencies.setError(null);
    try {
      const verified = await verifyPaymentWithRetry({
        intentId: payload.intentId,
        signature: payload.txSignature,
        walletAddress: payload.walletAddress,
        paymentMethod: "USDC",
      });
      if (!verified.data.success)
        throw new Error(
          i18n.t(
            "ui.useDonationOrderRecords.paymentSettlementIsStillFinalizing",
          ),
        );
      clearPendingPayment("donation");
      setPaidAmount(Number(payload.amountUsdc));
      await recordOrder(payload);
      dependencies.setTxSignature(payload.txSignature);
      setPendingRecord(null);
      return true;
    } catch (recordError) {
      console.error("Could not record donation order:", {
        status: asPaymentError(recordError).response?.status,
      });
      dependencies.setTxSignature(payload.txSignature);
      setPendingRecord(payload);
      // wrhseapi's settlement consumer also records a paid donation.
      dependencies.showError(delayedRecordMessage());
      return false;
    } finally {
      dependencies.setLoading(false);
    }
  };

  const finalizeConfirmedDonation = async (payload: DonationRecord) => {
    setFinalizing(true);
    try {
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
      dependencies.setError(delayedRecordMessage());
    } finally {
      setFinalizing(false);
    }
  };

  return {
    pendingRecord,
    finalizing,
    paidAmount,
    setPendingRecord,
    recordDonation,
    finalizeConfirmedDonation,
    reset: () => {
      setPendingRecord(null);
      setFinalizing(false);
      setPaidAmount(null);
    },
  };
}
