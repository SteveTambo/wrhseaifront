import { useEffect, useState } from "react";
import { Alert, Button } from "@mui/material";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { http } from "../../api/httpClient";
import CustomerOrderCard from "./CustomerOrderCard";
import CustomerOrderSkeleton from "./CustomerOrderSkeleton";
import {
  errorMessage,
  PAGE_SIZE,
  receiptItems,
  type BuyerOrder,
  type BuyerPage,
} from "./customerOrders.helpers";
import { buildReceiptPdf, isStaleBuildError } from "../../lib/orderPdf";
import { savePdf } from "../../lib/savePdf";
import { singleAmountTotals } from "../../lib/orderTotals";
import { showToast } from "../../lib/toastStore";
import { useBuyerOrderProductDetails } from "./useBuyerOrderProductDetails";
import "./CustomerPurchases.scss";

export default function CustomerWorkspaceOrders() {
  const { t } = useTranslation();
  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<
    number | null
  >(null);
  const { productDetails, productDetailsError } = useBuyerOrderProductDetails(
    orders,
    reload,
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    http
      .get<BuyerPage<BuyerOrder>>("/orders/mine", {
        params: { page, pageSize: PAGE_SIZE },
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!Array.isArray(data.data) || !Number.isInteger(data.totalCount))
          throw new Error(t("customerWorkspace.ordersLoadError"));
        if (!active) return;
        setOrders(data.data);
        setTotalCount(data.totalCount);
      })
      .catch((requestError) => {
        if (!active || controller.signal.aborted) return;
        setError(
          errorMessage(requestError) || t("customerWorkspace.ordersLoadError"),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [page, reload, t]);

  const downloadReceipt = async (order: BuyerOrder) => {
    setDownloadingReceiptId(order.id);
    try {
      const amount = Number(order.totalAmount);
      if (!Number.isFinite(amount) || amount <= 0)
        throw new Error("Order amount is unavailable");
      const isDonation = order.type === "DONATION";
      const totals = singleAmountTotals(amount, { vat: !isDonation });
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

  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <main className="customerPurchases" aria-labelledby="customer-orders-title">
      <header className="customerPurchasesHeader">
        <span className="customerPurchasesIcon" aria-hidden="true">
          <ShoppingBagOutlinedIcon />
        </span>
        <div>
          <h1 id="customer-orders-title">
            {t("customerWorkspace.ordersTitle")}
          </h1>
          <p>{t("customerWorkspace.ordersIntro")}</p>
        </div>
      </header>

      {loading && <CustomerOrderSkeleton />}

      {error && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => setReload((value) => value + 1)}
            >
              {t("customerWorkspace.retry")}
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {productDetailsError && (
        <Alert
          severity="warning"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => setReload((value) => value + 1)}
            >
              {t("customerWorkspace.retry")}
            </Button>
          }
        >
          {t("customerWorkspace.productDetailsLoadError")}
        </Alert>
      )}

      {!loading && !error && orders.length === 0 && (
        <div className="customerPurchasesEmpty">
          <h2>{t("customerWorkspace.ordersEmptyTitle")}</h2>
          <p>{t("customerWorkspace.ordersEmpty")}</p>
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="customerPurchaseList">
          {orders.map((order) => (
            <CustomerOrderCard
              key={order.id}
              order={order}
              productDetails={productDetails}
              isDownloading={downloadingReceiptId === order.id}
              receiptBusy={downloadingReceiptId !== null}
              onDownloadReceipt={downloadReceipt}
            />
          ))}
        </div>
      )}

      {!loading && !error && totalCount > PAGE_SIZE && (
        <nav
          className="customerPurchasePagination"
          aria-label={t("customerWorkspace.pagination")}
        >
          <Button
            variant="outlined"
            disabled={page <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            {t("customerWorkspace.previousPage")}
          </Button>
          <span>{t("customerWorkspace.pageOf", { page, pageCount })}</span>
          <Button
            variant="outlined"
            disabled={page >= pageCount}
            onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
          >
            {t("customerWorkspace.nextPage")}
          </Button>
        </nav>
      )}
    </main>
  );
}
