import type { Dispatch, SetStateAction } from "react";
import { recordOrder } from "../../api/storeApi";
import { asPaymentError } from "../../lib/paymentTypes";
import { clearPendingPayment } from "../../lib/pendingPayment";
import { verifyPaymentWithRetry } from "../../lib/verifyPaymentWithRetry";
import { USDC_TO_HBX_RATE } from "../../lib/orderTotals";
import { requestWalletBalanceRefresh } from "../../lib/walletBalanceEvents";
import { clearCinemaCheckoutAttempt } from "../../lib/cinemaCheckoutAttempt";
import type {
  CompletedOrder,
  ConfirmedPayment,
  SavedOrderDetails,
} from "./types";

type Dependencies = {
  completedOrder: CompletedOrder | null;
  setCompletedOrder: Dispatch<SetStateAction<CompletedOrder | null>>;
  setRecordingOrder: Dispatch<SetStateAction<boolean>>;
  setOrderRecordFailed: Dispatch<SetStateAction<boolean>>;
  setTxSignature: Dispatch<SetStateAction<string | null>>;
  setCheckoutQuote: Dispatch<
    SetStateAction<
      | import("../../createPaymentIntent").PaymentIntentResponse["breakdown"]
      | null
    >
  >;
  resetCart: () => void;
};

export function useOrderRecording({
  completedOrder,
  setCompletedOrder,
  setRecordingOrder,
  setOrderRecordFailed,
  setTxSignature,
  setCheckoutQuote,
  resetCart,
}: Dependencies) {
  const saveCompletedOrder = async (
    order: CompletedOrder | null,
    { manageBusy = true }: { manageBusy?: boolean } = {},
  ): Promise<boolean> => {
    if (!order) return false;
    if (manageBusy) setRecordingOrder(true);
    setOrderRecordFailed(false);
    try {
      const saved = (await recordOrder({
        checkoutToken: order.checkoutToken,
        productIds: order.items.map((item) => item.productId),
        items: order.items,
        customer: order.customer,
        totalAmount: order.totals.total,
        hbxRate: USDC_TO_HBX_RATE,
        paymentMethod: order.paymentMethod,
        walletAddress: order.walletAddress,
        externalOrderId: order.orderId,
        txSignature: order.txSignature,
      })) as SavedOrderDetails;
      setCompletedOrder((previous) =>
        previous
          ? {
              ...previous,
              tickets: saved?.tickets?.length
                ? saved.tickets
                : previous.tickets,
              collectionCode:
                saved?.collectionCode || previous.collectionCode || null,
              store: saved?.store || previous.store || null,
            }
          : previous,
      );
      return true;
    } catch (caughtError) {
      const error = asPaymentError(caughtError);
      console.error("Could not record order:", {
        status: error.response?.status,
      });
      setOrderRecordFailed(true);
      return false;
    } finally {
      if (manageBusy) setRecordingOrder(false);
    }
  };

  const finalizeConfirmedOrder = async (
    order: CompletedOrder,
    payment: ConfirmedPayment,
    alreadyVerified = false,
  ): Promise<boolean> => {
    setCompletedOrder(order);
    setRecordingOrder(true);
    setOrderRecordFailed(false);
    try {
      if (!alreadyVerified) {
        const verified = await verifyPaymentWithRetry(payment);
        if (!verified.data?.success) {
          throw new Error(
            verified.data?.message || "Payment settlement is still finalizing.",
          );
        }
      }
      // Keep the pending record until the order is saved, so a failed save
      // can still be retried or recovered on the next load.
      const saved = await saveCompletedOrder(order, { manageBusy: false });
      if (saved) clearPendingPayment("checkout");
      return saved;
    } catch (error) {
      console.warn(
        "Payment confirmed; order finalization will retry:",
        error instanceof Error ? error.message : String(error),
      );
      setOrderRecordFailed(true);
      return false;
    } finally {
      setRecordingOrder(false);
    }
  };

  const retrySaveOrder = (): void => {
    const order = completedOrder;
    if (!order) return;
    void finalizeConfirmedOrder(
      order,
      {
        intentId: order.intentId,
        signature: order.txSignature,
        walletAddress: order.walletAddress,
        paymentMethod: order.paymentMethod,
      },
      true,
    );
  };

  const completeConfirmedCheckout = (
    order: CompletedOrder,
    onSuccess?: () => void,
  ): Promise<boolean> => {
    clearCinemaCheckoutAttempt();
    setTxSignature(order.txSignature);
    setCheckoutQuote(null);
    setCompletedOrder(order);
    requestWalletBalanceRefresh();
    resetCart();
    onSuccess?.();
    return finalizeConfirmedOrder(
      order,
      {
        intentId: order.intentId,
        signature: order.txSignature,
        walletAddress: order.walletAddress,
        paymentMethod: order.paymentMethod,
      },
      true,
    );
  };

  return {
    saveCompletedOrder,
    finalizeConfirmedOrder,
    retrySaveOrder,
    completeConfirmedCheckout,
  };
}
