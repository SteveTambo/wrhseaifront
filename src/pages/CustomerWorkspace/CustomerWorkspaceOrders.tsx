import { useEffect, useMemo, useState } from "react";
import { Alert, Button, CircularProgress, Skeleton } from "@mui/material";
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
import { http } from "../../api/httpClient";
import { fetchProduct, fetchStore } from "../../api/marketplaceApi";
import { buildPaymentExplorerUrl } from "../../lib/paymentExplorer";
import { buildReceiptPdf, isStaleBuildError } from "../../lib/orderPdf";
import { savePdf } from "../../lib/savePdf";
import { singleAmountTotals } from "../../lib/orderTotals";
import { showToast } from "../../lib/toastStore";
import "./CustomerPurchases.scss";

type BuyerOrderItem = {
  productId?: number | string;
  title?: string;
  type?: string;
  size?: string;
  quantity?: number | string;
  unitPriceUsdc?: number | string;
  amountUsdc?: number | string;
  productImage?: string | null;
  productHref?: string | null;
};

type OrderDisplayProduct = {
  key: string;
  productId: number | null;
  lookupDetails: boolean;
  title: string;
  image: string | null;
  href: string | null;
  size?: string;
};

type BuyerDeliveryLocation = {
  address: string | null;
  city: string | null;
  province: string | null;
  country: string | null;
};

type BuyerOrder = {
  id: number;
  type: "PURCHASE" | "DONATION";
  items: unknown;
  totalAmount: string | number | null;
  paymentMethod: string | null;
  paymentChain: string;
  txSignature: string | null;
  storeName: string | null;
  deliveryLocation: BuyerDeliveryLocation | null;
  status: "PLACED" | "DELIVERED";
  createdAt: string;
  deliveredAt: string | null;
  tickets: Array<{ id: string }>;
};

type BuyerPage<T> = {
  data: T[];
  page: number;
  pageSize: number;
  totalCount: number;
};

const PAGE_SIZE = 20;

function errorMessage(error: unknown) {
  if (typeof error !== "object" || error === null) return null;
  const response = "response" in error ? error.response : null;
  if (typeof response === "object" && response !== null && "data" in response) {
    const data = response.data;
    if (
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
    )
      return data.message;
  }
  return error instanceof Error ? error.message : null;
}

function errorStatus(error: unknown) {
  if (typeof error !== "object" || error === null || !("response" in error))
    return null;
  const response = error.response;
  return typeof response === "object" &&
    response !== null &&
    "status" in response &&
    typeof response.status === "number"
    ? response.status
    : null;
}

function formatAmount(value: BuyerOrder["totalAmount"]) {
  const amount = Number(value);
  return Number.isFinite(amount) ? `${amount.toFixed(2)} USDC` : "—";
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

function formatDeliveryLocation(location: BuyerDeliveryLocation | null) {
  if (!location) return null;
  const parts = [
    location.address,
    location.city,
    location.province,
    location.country,
  ]
    .map((part) => part?.trim() || "")
    .filter(Boolean);
  return parts.length ? parts.join(", ") : null;
}

function orderDisplayProducts(items: unknown): OrderDisplayProduct[] {
  if (!Array.isArray(items)) return [];
  return items.flatMap((value, index) => {
    if (typeof value !== "object" || value === null || Array.isArray(value))
      return [];
    const item = value as BuyerOrderItem;
    const title = item.title?.trim();
    if (!title) return [];
    const rawProductId = Number(item.productId);
    const productId =
      Number.isSafeInteger(rawProductId) && rawProductId > 0
        ? rawProductId
        : null;
    const href =
      typeof item.productHref === "string" &&
      /^\/product\/\d+$/.test(item.productHref)
        ? item.productHref
        : null;
    return [
      {
        key: `${item.productId ?? title}-${index}`,
        productId,
        lookupDetails:
          productId !== null && !Object.hasOwn(item, "productHref"),
        title,
        image: item.productImage?.trim() || null,
        href,
        ...(item.size?.trim() ? { size: item.size.trim() } : {}),
      },
    ];
  });
}

function receiptItems(items: unknown, fallbackTitle: string) {
  if (!Array.isArray(items)) return [];
  return items.flatMap((value) => {
    if (typeof value !== "object" || value === null) return [];
    const item = value as BuyerOrderItem;
    const title =
      item.title?.trim() || (item.type === "donation" ? fallbackTitle : "");
    const quantity = Number(
      item.quantity ?? (item.type === "donation" ? 1 : NaN),
    );
    const unitPriceUsdc = Number(item.unitPriceUsdc ?? item.amountUsdc);
    if (
      !title ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      !Number.isFinite(unitPriceUsdc) ||
      unitPriceUsdc < 0
    )
      return [];
    return [
      {
        title,
        ...(item.size ? { size: item.size } : {}),
        quantity,
        unitPriceUsdc,
      },
    ];
  });
}

export default function CustomerWorkspaceOrders() {
  const { t } = useTranslation();
  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [productDetails, setProductDetails] = useState<
    Record<
      number,
      { image: string | null; href: string; storeName: string | null }
    >
  >({});
  const [productDetailsError, setProductDetailsError] = useState(false);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<
    number | null
  >(null);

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

  const productLookupIds = useMemo(() => {
    const ids = new Set<number>();
    for (const order of orders) {
      for (const product of orderDisplayProducts(order.items)) {
        if (product.lookupDetails && product.productId !== null)
          ids.add(product.productId);
      }
    }
    return [...ids];
  }, [orders]);

  useEffect(() => {
    if (productLookupIds.length === 0) {
      setProductDetailsError(false);
      return;
    }
    const controller = new AbortController();
    let active = true;
    setProductDetailsError(false);

    void Promise.allSettled(
      productLookupIds.map(async (id) => {
        try {
          const product = await fetchProduct(id, { signal: controller.signal });
          return {
            id,
            image: product.img?.trim() || null,
            href: `/product/${id}`,
            tenantSlug: product.tenantSlug || null,
          };
        } catch (lookupError) {
          if (errorStatus(lookupError) === 404) return null;
          throw lookupError;
        }
      }),
    ).then(async (results) => {
      if (!active) return;
      let failed = false;
      const products = results.flatMap((result) => {
        if (result.status === "rejected") {
          failed = true;
          return [];
        }
        return result.value ? [result.value] : [];
      });
      const tenantSlugs = [
        ...new Set(
          products
            .map((product) => product.tenantSlug)
            .filter((slug): slug is string => Boolean(slug)),
        ),
      ];
      const storeResults = await Promise.allSettled(
        tenantSlugs.map(async (tenantSlug) => {
          try {
            const store = await fetchStore(tenantSlug);
            return { tenantSlug, storeName: store?.name || null };
          } catch (lookupError) {
            if (errorStatus(lookupError) === 404) return null;
            throw lookupError;
          }
        }),
      );
      if (!active) return;
      const storeNames = new Map<string, string | null>();
      for (const result of storeResults) {
        if (result.status === "rejected") {
          failed = true;
        } else if (result.value) {
          storeNames.set(result.value.tenantSlug, result.value.storeName);
        }
      }
      const resolved: Record<
        number,
        { image: string | null; href: string; storeName: string | null }
      > = {};
      for (const product of products) {
        resolved[product.id] = {
          image: product.image,
          href: product.href,
          storeName: product.tenantSlug
            ? (storeNames.get(product.tenantSlug) ?? null)
            : null,
        };
      }
      setProductDetails((previous) => ({ ...previous, ...resolved }));
      setProductDetailsError(failed);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [productLookupIds, reload]);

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

      {loading && (
        <div
          className="customerPurchasesLoading"
          role="status"
          aria-label={t("customerWorkspace.ordersLoading")}
          aria-busy="true"
        >
          <div
            className="customerPurchaseList customerOrderSkeletonList"
            aria-hidden="true"
          >
            {Array.from({ length: 3 }, (_, index) => (
              <article
                className="customerPurchaseCard customerOrderCard customerOrderSkeleton"
                key={index}
              >
                <div className="customerPurchaseCardTop customerOrderCardTop">
                  <div className="customerOrderSkeletonTitle">
                    <Skeleton variant="circular" width={32} height={32} />
                    <Skeleton variant="text" width={112} height={30} />
                  </div>
                  <Skeleton variant="rounded" width={92} height={32} />
                </div>
                <div className="customerOrderProduct">
                  <Skeleton variant="rounded" width={72} height={72} />
                  <div className="customerOrderProductInfo">
                    <div className="customerOrderProductHeading">
                      <Skeleton
                        variant="text"
                        width={index === 1 ? "42%" : "54%"}
                        height={24}
                      />
                      <Skeleton variant="rounded" width={104} height={28} />
                    </div>
                    <Skeleton variant="text" width={58} height={18} />
                  </div>
                </div>
                <div className="customerOrderMetrics customerOrderSkeletonMetrics">
                  {Array.from({ length: 4 }, (_, metricIndex) => (
                    <div key={metricIndex}>
                      <Skeleton variant="text" width="64%" height={16} />
                      <Skeleton variant="text" width="52%" height={18} />
                    </div>
                  ))}
                </div>
                <div className="customerOrderActions">
                  <Skeleton variant="rounded" width={154} height={32} />
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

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
          {orders.map((order) => {
            const deliveryLocation = formatDeliveryLocation(
              order.deliveryLocation,
            );
            const products = orderDisplayProducts(order.items).map(
              (product) => {
                const fallback =
                  product.productId === null
                    ? undefined
                    : productDetails[product.productId];
                return {
                  ...product,
                  image: product.image || fallback?.image || null,
                  href: product.href || fallback?.href || null,
                };
              },
            );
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
            const isDownloading = downloadingReceiptId === order.id;
            return (
              <article
                className="customerPurchaseCard customerOrderCard"
                key={order.id}
              >
                <div className="customerPurchaseCardTop customerOrderCardTop">
                  <div>
                    <h2 className="customerOrderTitle">
                      <span
                        className="customerOrderTitleIcon"
                        aria-hidden="true"
                      >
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
                        <img
                          src={product.image}
                          alt=""
                          loading="lazy"
                          decoding="async"
                        />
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
                            <div
                              className="customerOrderProductImage"
                              aria-hidden="true"
                            >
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
                          <span>
                            {t("customerWorkspace.transactionSignature")}
                          </span>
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
                    disabled={downloadingReceiptId !== null}
                    onClick={() => void downloadReceipt(order)}
                  >
                    {isDownloading
                      ? t("customerWorkspace.downloadingReceipt")
                      : t("customerWorkspace.downloadReceipt")}
                  </Button>
                </div>
              </article>
            );
          })}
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
