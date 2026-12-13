import { Button, CircularProgress } from "@mui/material";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import FavoriteBorderOutlinedIcon from "@mui/icons-material/FavoriteBorderOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  formatAmount,
  formatDeliveryLocation,
  orderDisplayProducts,
  type BuyerOrder,
  type BuyerOrderProductDetails,
} from "./customerOrders.helpers";
import CustomerOrderProductList from "./CustomerOrderProductList";
import CustomerOrderSummary from "./CustomerOrderSummary";
import { buildPaymentExplorerUrl } from "../../lib/paymentExplorer";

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
      {products.length > 0 && <CustomerOrderProductList products={products} />}
      <CustomerOrderSummary
        order={order}
        fallbackStoreName={fallbackStoreName}
        deliveryLocation={deliveryLocation}
        explorerUrl={explorerUrl}
      />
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
