import { formatUsdc } from "../../lib/money";
import i18n from "../../i18n";
import "../../i18n/lazy";

/** One line of an order: a product, or a donation with no product. */
export interface MerchantOrderItem {
  type?: string;
  amountUsdc?: unknown;
  quantity?: number | string;
  title?: string | null;
  productId?: string | number | null;
  size?: string | null;
}

/** A line of an order that was sold beyond the store's stock. */
export interface OversoldLine {
  ordered?: number | string;
  title?: string | null;
  productId?: string | number | null;
  available?: number | string;
  size?: string;
}

/** The order fields the merchant orders screens read. */
export interface MerchantOrder {
  id?: string | number;
  externalOrderId?: string;
  createdAt?: string | null;
  deliveredAt?: string | null;
  customerName?: string | null;
  customerEmail?: string | null;
  deliveryAddress?: string | null;
  deliveryCity?: string | null;
  deliveryProvince?: string | null;
  deliveryCountry?: string | null;
  items?: MerchantOrderItem[];
  oversoldItems?: OversoldLine[];
  oversoldAt?: string | null;
  oversoldResolvedAt?: string | null;
  oversoldResolution?: string | null;
  oversoldNote?: string | null;
  txSignature?: string | null;
  paymentChain?: string;
  settlementMode?: string;
  escrowStatus?: string | null;
  escrowHeldUnits?: string | null;
  escrowReleasedUnits?: string | null;
  totalAmount?: number | string | null;
  status?: string;
  type?: string;
  scannedBy?: string | null;
}

export function escrowUsdc(units: string | null | undefined) {
  if (!units || !/^[0-9]+$/.test(units)) return null;
  const value = BigInt(units);
  const fraction = String(value % 1000000n)
    .padStart(6, "0")
    .replace(/0+$/, "");
  return `${value / 1000000n}${fraction ? `.${fraction}` : ""} USDC`;
}

// Scan result colours, shared with TicketsList: green collected, amber
// already handed over (check it), red not our order.
const resultTone = {
  collected: "admitted",
  already: "used",
  unknown: "unknown",
  error: "error",
};

const deliveryAddressOf = (o: MerchantOrder) =>
  [o.deliveryAddress, o.deliveryCity, o.deliveryProvince, o.deliveryCountry]
    .filter(Boolean)
    .join(", ");

// "2× Tote, 1× Cap". Donation orders carry one { type: "donation",
// amountUsdc } line with no product, title or quantity.
const itemsSummaryOf = (items: MerchantOrderItem[] | undefined) =>
  (Array.isArray(items) ? items : [])
    .map((it) =>
      it?.type === "donation"
        ? i18n.t("merchantMsg.donationOf", {
            amount: formatUsdc(it.amountUsdc),
          })
        : `${it.quantity}× ${it.title || `#${it.productId}`}${it.size ? i18n.t("merchantMsg.sizeSuffix", { size: it.size }) : ""}`,
    )
    .join(", ");

// "Paid for 2× Tote, 1 left": what an oversold order took that the store
// didn't have (wrhseapi lib/stock.ts).
const oversoldSummaryOf = (o: MerchantOrder) =>
  (Array.isArray(o.oversoldItems) ? o.oversoldItems : [])
    .map((line: OversoldLine) =>
      i18n.t("merchantMsg.paidFor", {
        ordered: line.ordered,
        title: `${line.title || `#${line.productId}`}${line.size ? i18n.t("merchantMsg.sizeSuffix", { size: line.size }) : ""}`,
        available: line.available,
      }),
    )
    .join("; ");

export { resultTone, deliveryAddressOf, itemsSummaryOf, oversoldSummaryOf };
