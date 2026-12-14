import { useEffect, useState } from "react";
import { Alert, Button, CircularProgress, Skeleton } from "@mui/material";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { http } from "../../api/httpClient";
import { config } from "../../config";
import "./CustomerPurchases.scss";

type BuyerTicket = {
  id: string;
  code: string;
  productTitle: string;
  eventDate: string;
  redeemedAt: string | null;
  admissionKind: string | null;
  seat: string | null;
  status: "VALID" | "REDEEMED";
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

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

function BuyerTicketCard({ ticket }: { ticket: BuyerTicket }) {
  const { t } = useTranslation();
  const [qr, setQr] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [showTicketCode, setShowTicketCode] = useState(false);

  useEffect(() => {
    let active = true;
    setQr(null);
    setQrError(false);
    const verifyUrl = `${config.publicSiteUrl}/verify/${encodeURIComponent(ticket.code)}?date=${encodeURIComponent(ticket.eventDate)}`;
    import("qrcode")
      .then(({ default: QRCode }) =>
        QRCode.toDataURL(verifyUrl, {
          width: 240,
          margin: 2,
          errorCorrectionLevel: "M",
        }),
      )
      .then((image) => {
        if (active) setQr(image);
      })
      .catch(() => {
        if (active) setQrError(true);
      });
    return () => {
      active = false;
    };
  }, [ticket.code, ticket.eventDate]);

  return (
    <article className="customerPurchaseCard customerTicketCard">
      <div className="customerTicketInfo">
        <div className="customerPurchaseCardTop">
          <div>
            <h2>{ticket.productTitle}</h2>
            <p>{formatDate(ticket.eventDate)}</p>
          </div>
          <span
            className={`customerTicketStatus customerTicketStatus--${ticket.status.toLowerCase()}`}
          >
            {ticket.status === "REDEEMED"
              ? t("customerWorkspace.ticketRedeemed")
              : t("customerWorkspace.ticketValid")}
          </span>
        </div>
        {ticket.status === "REDEEMED" && ticket.redeemedAt && (
          <p className="customerTicketAdmittedAt">
            <span>{t("customerWorkspace.ticketAdmittedOn")}</span>
            <time dateTime={ticket.redeemedAt}>
              {formatDate(ticket.redeemedAt)}
            </time>
          </p>
        )}
        {ticket.seat && (
          <p className="customerTicketSeat">
            {t("customerWorkspace.ticketSeat", { seat: ticket.seat })}
          </p>
        )}
        <div>
          <div className="customerTicketCodeHeading">
            <span className="customerTicketCodeLabel">
              {t("customerWorkspace.ticketCode")}
            </span>
            <Button
              type="button"
              size="small"
              className="customerTicketRevealButton"
              aria-pressed={showTicketCode}
              onClick={() => setShowTicketCode((visible) => !visible)}
            >
              {showTicketCode
                ? t("customerWorkspace.hideTicketCode")
                : t("customerWorkspace.showTicketCode")}
            </Button>
          </div>
          <code
            className="customerTicketCode"
            aria-label={
              showTicketCode
                ? ticket.code
                : t("customerWorkspace.ticketCodeHidden")
            }
          >
            {showTicketCode ? ticket.code : "••••••••"}
          </code>
        </div>
      </div>
      <div className="customerTicketQr">
        {qr ? (
          <img
            src={qr}
            className={`customerTicketQrImage${showQr ? "" : " customerTicketQrImage--blurred"}`}
            alt={
              showQr
                ? t("customerWorkspace.ticketQrAlt", {
                    title: ticket.productTitle,
                  })
                : ""
            }
            aria-hidden={!showQr}
          />
        ) : qrError ? (
          <p role="status">{t("customerWorkspace.ticketQrError")}</p>
        ) : (
          <div className="customerTicketQrLoading" role="status">
            <CircularProgress size={22} />
            <span>{t("customerWorkspace.ticketQrLoading")}</span>
          </div>
        )}
        {qr && (
          <Button
            type="button"
            size="small"
            variant={showQr ? "text" : "contained"}
            className={`customerTicketQrToggle${showQr ? "" : " customerTicketQrToggle--overlay"}`}
            aria-pressed={showQr}
            onClick={() => setShowQr((visible) => !visible)}
          >
            {showQr
              ? t("customerWorkspace.hideQr")
              : t("customerWorkspace.showQr")}
          </Button>
        )}
      </div>
    </article>
  );
}

function CustomerTicketsSkeleton() {
  const { t } = useTranslation();

  return (
    <div
      className="customerPurchaseList customerTicketSkeletonList"
      role="status"
      aria-label={t("customerWorkspace.ticketsLoading")}
      aria-busy="true"
    >
      {Array.from({ length: 3 }, (_, index) => (
        <article
          className="customerPurchaseCard customerTicketCard customerTicketSkeleton"
          key={index}
          aria-hidden="true"
        >
          <div className="customerTicketInfo">
            <div className="customerPurchaseCardTop">
              <div>
                <Skeleton
                  variant="text"
                  width={index === 1 ? 152 : 184}
                  height={26}
                />
                <Skeleton variant="text" width={104} height={18} />
              </div>
              <Skeleton variant="rounded" width={68} height={25} />
            </div>
            <div>
              <Skeleton variant="text" width={94} height={16} />
              <Skeleton variant="rounded" width={112} height={26} />
            </div>
          </div>
          <div className="customerTicketQr">
            <Skeleton variant="rounded" width="100%" height={120} />
          </div>
        </article>
      ))}
    </div>
  );
}

export default function CustomerWorkspaceTickets() {
  const { t } = useTranslation();
  const [tickets, setTickets] = useState<BuyerTicket[]>([]);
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
      .get<BuyerPage<BuyerTicket>>("/tickets/mine", {
        params: { page, pageSize: PAGE_SIZE },
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!Array.isArray(data.data) || !Number.isInteger(data.totalCount))
          throw new Error(t("customerWorkspace.ticketsLoadError"));
        if (!active) return;
        setTickets(data.data);
        setTotalCount(data.totalCount);
      })
      .catch((requestError) => {
        if (!active || controller.signal.aborted) return;
        setError(
          errorMessage(requestError) || t("customerWorkspace.ticketsLoadError"),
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
    <main
      className="customerPurchases"
      aria-labelledby="customer-tickets-title"
    >
      <header className="customerPurchasesHeader">
        <span className="customerPurchasesIcon" aria-hidden="true">
          <ConfirmationNumberOutlinedIcon />
        </span>
        <div>
          <h1 id="customer-tickets-title">
            {t("customerWorkspace.ticketsTitle")}
          </h1>
          <p>{t("customerWorkspace.ticketsIntro")}</p>
        </div>
      </header>

      {loading && <CustomerTicketsSkeleton />}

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

      {!loading && !error && tickets.length === 0 && (
        <div className="customerPurchasesEmpty">
          <h2>{t("customerWorkspace.ticketsEmptyTitle")}</h2>
          <p>{t("customerWorkspace.ticketsEmpty")}</p>
        </div>
      )}

      {!loading && !error && tickets.length > 0 && (
        <div className="customerPurchaseList">
          {tickets.map((ticket) => (
            <BuyerTicketCard
              key={`${ticket.id}:${ticket.code}:${ticket.eventDate}`}
              ticket={ticket}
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
