import { formatUsdc } from "../../lib/money";
import i18n from "../../i18n";
import "../../i18n/lazy";

// Scan result colours, shared with TicketsList: green collected, amber
// already handed over (check it), red not our order.
const resultTone = {
  collected: "admitted",
  already: "used",
  unknown: "unknown",
  error: "error",
};

/** @param {any} o */
const deliveryAddressOf = (o) =>
  [o.deliveryAddress, o.deliveryCity, o.deliveryProvince, o.deliveryCountry]
    .filter(Boolean)
    .join(", ");

// "2× Tote, 1× Cap". Donation orders carry one { type: "donation",
// amountUsdc } line with no product, title or quantity.
/** @param {any[]} items */
const itemsSummaryOf = (items) =>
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
/** @param {any} o */
const oversoldSummaryOf = (o) =>
  (Array.isArray(o.oversoldItems) ? o.oversoldItems : [])
    .map((/** @type {any} */ line) =>
      i18n.t("merchantMsg.paidFor", {
        ordered: line.ordered,
        title: line.title || `#${line.productId}`,
        available: line.available,
      }),
    )
    .join("; ");

export { resultTone, deliveryAddressOf, itemsSummaryOf, oversoldSummaryOf };
