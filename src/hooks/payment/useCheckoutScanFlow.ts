import { recordOrder } from "../../api/storeApi";
import i18n from "../../i18n";
import useCheckoutScan from "../useCheckoutScan";
import type { PendingCheckoutScan } from "../../lib/checkoutScan";
import type { CompletedOrder } from "./types";

type ScanPayment = {
  signature: string;
  walletAddress: string;
  verification: Record<string, unknown>;
};

type Dependencies = {
  submissionRef: { current: boolean };
  setLoading: (value: boolean) => void;
  showError: (message: string) => void;
  setEligibilityApproved: () => void;
  completeConfirmedCheckout: (order: CompletedOrder) => Promise<boolean>;
};

export function useCheckoutScanFlow(dependencies: Dependencies) {
  return useCheckoutScan({
    submissionRef: dependencies.submissionRef,
    setLoading: dependencies.setLoading,
    showError: dependencies.showError,
    onPaid: async (pending: PendingCheckoutScan, payment: ScanPayment) => {
      dependencies.setEligibilityApproved();
      const paidAmount = Number(payment.verification.totalPaid);
      return dependencies.completeConfirmedCheckout({
        ...pending.order,
        date: new Date(pending.order.date),
        txSignature: payment.signature,
        walletAddress: payment.walletAddress,
        ...(Number.isFinite(paidAmount) && paidAmount > 0
          ? { paidAmount }
          : {}),
      });
    },
    recoverPaid: async (pending: PendingCheckoutScan) => {
      const saved = (await recordOrder({
        checkoutToken: pending.checkoutToken,
        externalOrderId: pending.intentId,
        productIds: pending.order.items.map((item) => item.productId),
        items: pending.order.items,
      })) as { txSignature?: string; walletAddress?: string };
      if (!saved.txSignature || !saved.walletAddress)
        throw new Error(
          i18n.t("ui.useCheckoutScanFlow.orderSettlementIsStillFinalizing"),
        );
      return {
        signature: saved.txSignature,
        walletAddress: saved.walletAddress,
        verification: { success: true },
      };
    },
  });
}
