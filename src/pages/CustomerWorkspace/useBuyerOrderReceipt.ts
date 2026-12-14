import { useState } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { BuyerOrder } from "./customerOrders.helpers";
import { buildReceiptPdf, isStaleBuildError } from "../../lib/orderPdf";
import { savePdf } from "../../lib/savePdf";
import { singleAmountTotals } from "../../lib/orderTotals";
import { showToast } from "../../lib/toastStore";
import { receiptItems } from "./customerOrders.helpers";
import { http } from "../../api/httpClient";

export function useBuyerOrderReceipt() {
  const { t } = useTranslation();
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<
    number | null
  >(null);

  const downloadReceipt = async (order: BuyerOrder) => {
    setDownloadingReceiptId(order.id);
    try {
      const amount = Number(order.totalAmount);
      if (!Number.isFinite(amount) || amount <= 0)
        throw new Error("Order amount is unavailable");
      const isDonation = order.type === "DONATION";
      const totals = singleAmountTotals(amount, { vat: !isDonation });
      const collectionCode =
        order.type === "PURCHASE" && order.tickets.length === 0
          ? (
              await http.get<{
                data: { collectionCode: string | null };
              }>(`/orders/mine/${order.id}/collection-code`)
            ).data.data.collectionCode
          : null;
      const { doc, filename } = await buildReceiptPdf({
        orderId: order.id,
        date: new Date(order.createdAt),
        paymentMethod: order.paymentMethod || "USDC",
        txSignature: order.txSignature || undefined,
        paymentChain: order.paymentChain,
        customer: {
          address: order.deliveryLocation?.address,
          city: order.deliveryLocation?.city,
          province: order.deliveryLocation?.province,
          country: order.deliveryLocation?.country,
        },
        items: receiptItems(order.items, t("customerWorkspace.donation")),
        totals,
        collectionCode,
      });
      let result;
      try {
        result = await savePdf(doc, filename);
      } catch {
        showToast(t("ui.useCartPdf.couldNotSaveThePdf"), "error");
        return;
      }
      if (result === "retry") {
        showToast(t("ui.useCartPdf.yourFileIsReadyTap"), "info");
      }
    } catch (receiptError) {
      showToast(
        isStaleBuildError(receiptError)
          ? t("ui.useCartPdf.wrhseWasUpdatedWhileThis")
          : t("ui.useCartPdf.couldNotCreateThePdf"),
        "error",
        8000,
      );
    } finally {
      setDownloadingReceiptId(null);
    }
  };

  return { downloadingReceiptId, downloadReceipt };
}
