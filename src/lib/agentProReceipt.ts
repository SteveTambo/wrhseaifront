import i18n from "../i18n";
import {
  fetchMerchantAgentProReceipt,
  type MerchantAgentProReceipt,
} from "../api/merchantAgentApi";
import { buildReceiptPdf } from "./orderPdf";
import { savePdf } from "./savePdf";

// The receipt for the last Agent Pro payment, in the same layout as order and
// store fee receipts: the 5 USDC subscription, its VAT, the transaction fee
// and the total the merchant's wallet paid.
export function agentProReceiptOrder(receipt: MerchantAgentProReceipt) {
  return {
    orderId: receipt.intentId,
    date: receipt.paidAt ? new Date(receipt.paidAt) : new Date(),
    paymentMethod: receipt.paymentMethod || "USDC",
    txSignature: receipt.txSignature || undefined,
    customer: { name: i18n.t("fees.agentPro.receiptCustomer"), email: "" },
    items: [
      {
        quantity: 1,
        title: i18n.t("fees.agentPro.receiptItem"),
        unitPriceUsdc: receipt.netAmount,
      },
    ],
    totals: {
      subtotal: receipt.netAmount,
      vat: receipt.vatAmount,
      fee: receipt.transactionFee,
      total: receipt.total,
    },
  };
}

export async function downloadAgentProReceipt(
  receipt?: MerchantAgentProReceipt,
) {
  const payment = receipt || (await fetchMerchantAgentProReceipt());
  const pdf = await buildReceiptPdf(agentProReceiptOrder(payment));
  await savePdf(pdf.doc, pdf.filename);
}
