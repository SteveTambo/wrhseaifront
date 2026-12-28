import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { buildPaymentExplorerUrl } from "../../lib/paymentExplorer";
import { formatUsdc } from "../../lib/money";
import {
  deliveryAddressOf,
  escrowUsdc,
  itemsSummaryOf,
  oversoldSummaryOf,
} from "./ordersListUtils";

import type { MerchantOrder } from "./ordersListUtils";

interface OrdersTableProps {
  orders: MerchantOrder[];
  teamAccess: boolean;
  showScannedBy: boolean;
  onResolve: (
    order: MerchantOrder,
    resolution: "FULFILLED" | "REFUNDED",
  ) => void;
}

function OrderRow(props: {
  order: MerchantOrder;
  teamAccess: boolean;
  showScannedBy: boolean;
  onResolve: OrdersTableProps["onResolve"];
}) {
  const { t } = useTranslation();
  const { order, teamAccess, showScannedBy, onResolve } = props;
  const escrowLabel =
    order.settlementMode !== "escrow"
      ? null
      : order.escrowStatus === "release_pending"
        ? t("merchant.ordersTable.escrowPending")
        : order.escrowStatus === "partially_released"
          ? t("merchant.ordersTable.escrowPartial")
          : order.escrowStatus === "released"
            ? t("merchant.ordersTable.escrowReleased")
            : order.escrowStatus === "refunded"
              ? t("merchant.ordersTable.escrowRefunded")
              : order.escrowStatus === "timed_out"
                ? t("merchant.ordersTable.escrowTimedOut")
                : t("merchant.ordersTable.escrowHeld");
  return (
    <tr key={order.id}>
      <td
        className="storeSetupOrderCol"
        data-label={t("merchant.ordersTable.order")}
      >
        <div className="storeSetupOrderId">{order.externalOrderId}</div>
        <div className="storeSetupOrderMeta">
          {new Date(order.createdAt ?? "").toLocaleString()}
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
                ? t("merchant.ordersTable.oversold")
                : order.oversoldResolution === "REFUNDED"
                  ? t("merchant.ordersTable.oversoldRefunded")
                  : t("merchant.ordersTable.oversoldFulfilled")}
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
                  {t("merchant.ordersTable.fulfilled")}
                </button>
                <button
                  type="button"
                  onClick={() => onResolve(order, "REFUNDED")}
                >
                  {t("merchant.ordersTable.refunded")}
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
      <td
        className="storeSetupTitleCol"
        data-label={t("merchant.ordersTable.customer")}
      >
        <div>{order.customerName || t("merchant.ordersTable.notProvided")}</div>
        {order.customerEmail && (
          <div className="storeSetupOrderMeta">{order.customerEmail}</div>
        )}
        {/* Older orders may have no address. */}
        {deliveryAddressOf(order) && (
          <div className="storeSetupOrderMeta">{deliveryAddressOf(order)}</div>
        )}
      </td>
      {showScannedBy && (
        <td
          className="storeSetupScannedByCol"
          data-label={t("merchant.ordersTable.scannedBy")}
        >
          {order.scannedBy ||
            (order.type !== "DONATION" && order.status === "DELIVERED"
              ? t("merchant.ordersTable.notRecorded")
              : "—")}
        </td>
      )}
      <td
        className="storeSetupPriceCol"
        data-label={t("merchant.ordersTable.total")}
      >
        {order.totalAmount != null
          ? `$${formatUsdc(order.totalAmount)}`
          : "N/A"}
        {escrowLabel && (
          <div className="storeSetupOrderMeta">{escrowLabel}</div>
        )}
        {escrowLabel && escrowUsdc(order.escrowHeldUnits) && (
          <div className="storeSetupOrderMeta">
            {t("merchant.ordersTable.escrowHeld")} ·{" "}
            {escrowUsdc(order.escrowHeldUnits)}
          </div>
        )}
        {escrowLabel && escrowUsdc(order.escrowReleasedUnits) && (
          <div className="storeSetupOrderMeta">
            {t("merchant.ordersTable.escrowReleasedAmount")} ·{" "}
            {escrowUsdc(order.escrowReleasedUnits)}
          </div>
        )}
      </td>
      <td className="storeSetupTypeCol" data-label="">
        <span
          className={`storeSetupTypeBadge storeSetupStatusBadge--${(order.status ?? "").toLowerCase()}`}
        >
          {order.type === "DONATION"
            ? t("merchant.ordersTable.donation")
            : order.status === "DELIVERED"
              ? t("merchant.ordersTable.delivered")
              : t("merchant.ordersTable.placed")}
        </span>
      </td>
    </tr>
  );
}

function OrdersTable(props: OrdersTableProps) {
  const { t } = useTranslation();
  const { orders, teamAccess, showScannedBy, onResolve } = props;
  return (
    <table className="storeSetupTable storeSetupOrdersTable">
      <thead>
        <tr>
          <th className="storeSetupOrderCol">
            {t("merchant.ordersTable.order")}
          </th>
          <th className="storeSetupTitleCol">
            {t("merchant.ordersTable.customer")}
          </th>
          {showScannedBy && (
            <th className="storeSetupScannedByCol">
              {t("merchant.ordersTable.scannedBy")}
            </th>
          )}
          <th className="storeSetupPriceCol">
            {t("merchant.ordersTable.totalUsdc")}
          </th>
          <th className="storeSetupTypeCol">
            {t("merchant.ordersTable.status")}
          </th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order) => (
          <OrderRow
            key={order.id}
            order={order}
            teamAccess={teamAccess}
            showScannedBy={showScannedBy}
            onResolve={onResolve}
          />
        ))}
      </tbody>
    </table>
  );
}

export default OrdersTable;
