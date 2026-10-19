import React from "react";
import { buildPaymentExplorerUrl } from "../../lib/paymentExplorer";
import { formatUsdc } from "../../lib/money";
import {
  deliveryAddressOf,
  itemsSummaryOf,
  oversoldSummaryOf,
} from "./ordersListUtils";

/** @typedef {any} MerchantOrder */
/** @param {{order: MerchantOrder, teamAccess: boolean, onResolve: (order: MerchantOrder, resolution: "FULFILLED" | "REFUNDED") => void}} props */
function OrderRow(props) {
  const { order, teamAccess, onResolve } = props;
  return (
    <tr key={order.id}>
      <td className="storeSetupOrderCol" data-label="Order">
        <div className="storeSetupOrderId">{order.externalOrderId}</div>
        <div className="storeSetupOrderMeta">
          {new Date(order.createdAt).toLocaleString()}
        </div>
        <div className="storeSetupOrderItems">
          {itemsSummaryOf(order.items)}
        </div>
        {order.oversoldAt && (
          <div
            className={`storeSetupOrderOversold${order.oversoldResolvedAt ? " isResolved" : ""}`}
          >
            <strong>
              {!order.oversoldResolvedAt
                ? "Oversold"
                : order.oversoldResolution === "REFUNDED"
                  ? "Oversold · refunded"
                  : "Oversold · fulfilled"}
            </strong>
            <span>{oversoldSummaryOf(order)}</span>
            {order.oversoldNote && (
              <span className="storeSetupOrderOversoldNote">
                {order.oversoldNote}
              </span>
            )}
            {!teamAccess && !order.oversoldResolvedAt && (
              <div className="storeSetupOrderOversoldActions">
                <button
                  type="button"
                  onClick={() => onResolve(order, "FULFILLED")}
                >
                  Fulfilled
                </button>
                <button
                  type="button"
                  onClick={() => onResolve(order, "REFUNDED")}
                >
                  Refunded
                </button>
              </div>
            )}
          </div>
        )}
        {order.txSignature && (
          <div className="storeSetupOrderTx" title={order.txSignature}>
            Tx:{" "}
            <a
              href={
                buildPaymentExplorerUrl(
                  order.txSignature,
                  order.paymentChain,
                ) || undefined
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              {order.txSignature.slice(0, 12)}…{order.txSignature.slice(-6)}
            </a>
          </div>
        )}
      </td>
      <td className="storeSetupTitleCol" data-label="Customer">
        <div>{order.customerName || "Not provided"}</div>
        {order.customerEmail && (
          <div className="storeSetupOrderMeta">{order.customerEmail}</div>
        )}
        {/* Older orders may have no address. */}
        {deliveryAddressOf(order) && (
          <div className="storeSetupOrderMeta">{deliveryAddressOf(order)}</div>
        )}
      </td>
      <td className="storeSetupPriceCol" data-label="Total">
        {order.totalAmount != null
          ? `$${formatUsdc(order.totalAmount)}`
          : "N/A"}
      </td>
      <td className="storeSetupTypeCol" data-label="">
        <span
          className={`storeSetupTypeBadge storeSetupStatusBadge--${order.status.toLowerCase()}`}
        >
          {order.type === "DONATION"
            ? "Donation"
            : order.status === "DELIVERED"
              ? "Delivered"
              : "Placed"}
        </span>
      </td>
    </tr>
  );
}

/** @param {{orders: MerchantOrder[], teamAccess: boolean, onResolve: (order: MerchantOrder, resolution: "FULFILLED" | "REFUNDED") => void}} props */
function OrdersTable(props) {
  const { orders, teamAccess, onResolve } = props;
  return (
    <table className="storeSetupTable storeSetupOrdersTable">
      <thead>
        <tr>
          <th className="storeSetupOrderCol">Order</th>
          <th className="storeSetupTitleCol">Customer</th>
          <th className="storeSetupPriceCol">Total (USDC)</th>
          <th className="storeSetupTypeCol">Status</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order) => (
          <OrderRow
            key={order.id}
            order={order}
            teamAccess={teamAccess}
            onResolve={onResolve}
          />
        ))}
      </tbody>
    </table>
  );
}

export default OrdersTable;
