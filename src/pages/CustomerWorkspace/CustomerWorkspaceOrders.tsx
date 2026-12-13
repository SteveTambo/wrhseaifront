import { useEffect, useState } from "react";
import { Alert, Button, CircularProgress } from "@mui/material";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { http } from "../../api/httpClient";
import "./CustomerPurchases.scss";

type BuyerOrderItem = {
  title?: string;
  type?: string;
};

type BuyerOrder = {
  id: number;
  type: "PURCHASE" | "DONATION";
  items: unknown;
  totalAmount: string | number | null;
  paymentMethod: string | null;
  paymentChain: string;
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

function orderTitle(items: unknown, fallback: string) {
  if (!Array.isArray(items)) return fallback;
  const titles = items
    .map((item) =>
      typeof item === "object" && item !== null
        ? (item as BuyerOrderItem)
        : null,
    )
    .map((item) => item?.title || (item?.type === "donation" ? fallback : null))
    .filter((title): title is string => Boolean(title));
  return titles.length ? titles.join(", ") : fallback;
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

export default function CustomerWorkspaceOrders() {
  const { t } = useTranslation();
  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
        <div className="customerPurchasesLoading" role="status">
          <CircularProgress size={24} />
          <span>{t("customerWorkspace.ordersLoading")}</span>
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

      {!loading && !error && orders.length === 0 && (
        <div className="customerPurchasesEmpty">
          <h2>{t("customerWorkspace.ordersEmptyTitle")}</h2>
          <p>{t("customerWorkspace.ordersEmpty")}</p>
        </div>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="customerPurchaseList">
          {orders.map((order) => (
            <article className="customerPurchaseCard" key={order.id}>
              <div className="customerPurchaseCardTop">
                <div>
                  <h2>
                    {orderTitle(
                      order.items,
                      order.type === "DONATION"
                        ? t("customerWorkspace.donation")
                        : t("customerWorkspace.orderWithoutItems"),
                    )}
                  </h2>
                  <p>{t("customerWorkspace.orderNumber", { id: order.id })}</p>
                </div>
                <strong className="customerPurchaseAmount">
                  {formatAmount(order.totalAmount)}
                </strong>
              </div>
              <dl className="customerPurchaseDetails">
                <div>
                  <dt>{t("customerWorkspace.orderDate")}</dt>
                  <dd>{formatDate(order.createdAt)}</dd>
                </div>
                <div>
                  <dt>{t("customerWorkspace.orderStatus")}</dt>
                  <dd>
                    {order.status === "DELIVERED"
                      ? t("customerWorkspace.orderDelivered")
                      : t("customerWorkspace.orderPlaced")}
                  </dd>
                </div>
                <div>
                  <dt>{t("customerWorkspace.ticketsInOrder")}</dt>
                  <dd>{order.tickets.length}</dd>
                </div>
              </dl>
            </article>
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
