import { Button, CircularProgress } from "@mui/material";
import { Link } from "react-router-dom";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import FavoriteBorderOutlinedIcon from "@mui/icons-material/FavoriteBorderOutlined";
import ArrowForwardOutlinedIcon from "@mui/icons-material/ArrowForwardOutlined";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import ScheduleOutlinedIcon from "@mui/icons-material/ScheduleOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { buildPaymentExplorerUrl } from "../../lib/paymentExplorer";
import {
  formatAmount,
  formatDate,
  formatDeliveryLocation,
  orderDisplayProducts,
  type BuyerOrder,
  type BuyerOrderProductDetails,
} from "./customerOrders.helpers";

type Props = {
  order: BuyerOrder;
  productDetails: Record<number, BuyerOrderProductDetails>;
  isDownloading: boolean;
  receiptBusy: boolean;
  onDownloadReceipt: (order: BuyerOrder) => void;
};

export default function CustomerOrderCard({
  order,
  productDetails,
  isDownloading,
  receiptBusy,
  onDownloadReceipt,
}: Props) {
  const { t } = useTranslation();
  const deliveryLocation = formatDeliveryLocation(order.deliveryLocation);
  const products = orderDisplayProducts(order.items).map((product) => {
    const fallback =
      product.productId === null
        ? undefined
        : productDetails[product.productId];
    return {
      ...product,
      image: product.image || fallback?.image || null,
      href: product.href || fallback?.href || null,
    };
  });
  const fallbackStoreName = orderDisplayProducts(order.items)
    .map((product) =>
      product.productId === null
        ? null
        : (productDetails[product.productId]?.storeName ?? null),
    )
    .find((storeName): storeName is string => Boolean(storeName));
  const explorerUrl = order.txSignature
    ? buildPaymentExplorerUrl(order.txSignature, order.paymentChain)
    : null;

  return (
    <article className="customerPurchaseCard customerOrderCard">
      <div className="customerPurchaseCardTop customerOrderCardTop">
        <div>
          <h2 className="customerOrderTitle">
            <span className="customerOrderTitleIcon" aria-hidden="true">
              {order.type === "DONATION" ? (
                <FavoriteBorderOutlinedIcon />
              ) : (
                <ShoppingBagOutlinedIcon />
              )}
            </span>
            <span className="customerOrderTitleText">
              {t("customerWorkspace.orderNumber", { id: order.id })}
            </span>
          </h2>
        </div>
        <strong className="customerPurchaseAmount customerOrderAmount">
          {formatAmount(order.totalAmount)}
        </strong>
      </div>
      {products.length > 0 && (
        <div className="customerOrderProducts">
          {products.map((product) => {
            const thumbnail = product.image ? (
              <img src={product.image} alt="" loading="lazy" decoding="async" />
            ) : (
              <ImageOutlinedIcon aria-hidden="true" />
            );
            return (
              <div className="customerOrderProduct" key={product.key}>
                {product.href ? (
                  <Link
                    className="customerOrderProductImage"
                    to={product.href}
                    aria-label={`${product.title}: ${t(
                      "customerWorkspace.viewProduct",
                    )}`}
                  >
                    {thumbnail}
                  </Link>
                ) : (
                  <div className="customerOrderProductImage" aria-hidden="true">
                    {thumbnail}
                  </div>
                )}
                <div className="customerOrderProductInfo">
                  <div className="customerOrderProductHeading">
                    <strong className="customerOrderProductName">
                      {product.title}
                    </strong>
                    {product.href && (
                      <Link
                        className="customerOrderProductLink"
                        to={product.href}
                      >
                        {t("customerWorkspace.viewProduct")}
                        <ArrowForwardOutlinedIcon aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                  {product.size && (
                    <span className="customerOrderProductSize">
                      {product.size}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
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
      {(order.txSignature || deliveryLocation) && (
        <dl className="customerOrderExtras">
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
      <div className="customerOrderActions">
        <Button
          variant="outlined"
          size="small"
          startIcon={
            isDownloading ? (
              <CircularProgress size={16} />
            ) : (
              <FileDownloadOutlinedIcon />
            )
          }
          disabled={receiptBusy}
          onClick={() => onDownloadReceipt(order)}
        >
          {isDownloading
            ? t("customerWorkspace.downloadingReceipt")
            : t("customerWorkspace.downloadReceipt")}
        </Button>
      </div>
    </article>
  );
}
