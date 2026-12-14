import FavoriteBorderOutlinedIcon from "@mui/icons-material/FavoriteBorderOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import ScheduleOutlinedIcon from "@mui/icons-material/ScheduleOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { formatDate } from "./customerOrders.helpers";

export default function CustomerOrderSummary({
  order,
  fallbackStoreName,
  deliveryLocation,
  explorerUrl,
}: {
  order: {
    type: "PURCHASE" | "DONATION";
    storeName: string | null;
    createdAt: string;
    status: "PLACED" | "DELIVERED";
    deliveredAt: string | null;
    tickets: Array<{ id: string }>;
    txSignature: string | null;
  };
  fallbackStoreName: string | undefined;
  deliveryLocation: string | null;
  explorerUrl: string | null;
}) {
  const { t } = useTranslation();

  return (
    <>
      {order.type === "DONATION" && (
        <div className="customerOrderDonation">
          <FavoriteBorderOutlinedIcon aria-hidden="true" />
          <span>{t("customerWorkspace.donation")}</span>
        </div>
      )}
      <dl className="customerPurchaseDetails customerOrderMetrics">
        <div>
          <dt className="customerOrderLabel">
            <StorefrontOutlinedIcon aria-hidden="true" />
            <span>{t("customerWorkspace.store")}</span>
          </dt>
          <dd>{order.storeName || fallbackStoreName || "—"}</dd>
        </div>
        <div>
          <dt className="customerOrderLabel">
            <CalendarMonthOutlinedIcon aria-hidden="true" />
            <span>{t("customerWorkspace.orderDate")}</span>
          </dt>
          <dd>{formatDate(order.createdAt)}</dd>
        </div>
        <div>
          <dt className="customerOrderLabel">
            {order.status === "DELIVERED" ? (
              <CheckCircleOutlineRoundedIcon aria-hidden="true" />
            ) : (
              <ScheduleOutlinedIcon aria-hidden="true" />
            )}
            <span>{t("customerWorkspace.orderStatus")}</span>
          </dt>
          <dd
            className={`customerOrderStatus ${
              order.status === "DELIVERED"
                ? "customerOrderStatus--delivered"
                : ""
            }`}
          >
            {order.status === "DELIVERED"
              ? t("customerWorkspace.orderDelivered")
              : t("customerWorkspace.orderPlaced")}
          </dd>
        </div>
        <div>
          <dt className="customerOrderLabel">
            <ConfirmationNumberOutlinedIcon aria-hidden="true" />
            <span>{t("customerWorkspace.ticketsInOrder")}</span>
          </dt>
          <dd>{order.tickets.length}</dd>
        </div>
      </dl>
      {(order.txSignature || deliveryLocation || order.deliveredAt) && (
        <dl className="customerOrderExtras">
          {order.status === "DELIVERED" && order.deliveredAt && (
            <div>
              <dt className="customerOrderLabel">
                <CheckCircleOutlineRoundedIcon aria-hidden="true" />
                <span>{t("customerWorkspace.orderDeliveredOn")}</span>
              </dt>
              <dd>
                <time dateTime={order.deliveredAt}>
                  {formatDate(order.deliveredAt)}
                </time>
              </dd>
            </div>
          )}
          {order.txSignature && (
            <div className="customerOrderExtra">
              <dt className="customerOrderLabel">
                <OpenInNewOutlinedIcon aria-hidden="true" />
                <span>{t("customerWorkspace.transactionSignature")}</span>
              </dt>
              <dd>
                {explorerUrl ? (
                  <a
                    className="customerOrderSignature"
                    href={explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={order.txSignature}
                  >
                    {order.txSignature}
                  </a>
                ) : (
                  <code className="customerOrderSignature">
                    {order.txSignature}
                  </code>
                )}
              </dd>
            </div>
          )}
          {deliveryLocation && (
            <div className="customerOrderExtra">
              <dt className="customerOrderLabel">
                <LocationOnOutlinedIcon aria-hidden="true" />
                <span>{t("customerWorkspace.deliveryLocation")}</span>
              </dt>
              <dd>{deliveryLocation}</dd>
            </div>
          )}
        </dl>
      )}
    </>
  );
}
