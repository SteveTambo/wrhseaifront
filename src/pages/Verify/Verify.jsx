import React from "react";
import { useTranslation } from "../../i18n";
import { Link, useLocation, useParams } from "react-router-dom";
import "./Verify.scss";

// Landing page for ticket QRs (/verify/:code) and collection QRs
// (/collect/:code).
//
// It never redeems and never says whether a code is valid. Buyers often
// scan their own ticket, which must not use it up, and the URL is public,
// so validating here would let anyone test guessed codes. It just shows
// the code and links the merchant to the logged-in screen that acts on it.
const HREFS = {
  ticket: /** @param {string} code */ (code) =>
    `/account/team/tickets?code=${encodeURIComponent(code)}`,
  order: /** @param {string} code */ (code) =>
    `/account/team/orders?code=${encodeURIComponent(code)}`,
};

/** @param {{ variant?: "ticket" | "order" }} props */
const Verify = ({ variant = "ticket" }) => {
  const { code } = useParams();
  const location = useLocation();
  const { t } = useTranslation();
  const copy =
    variant === "order"
      ? {
          stamp: t("verify.order.stamp"),
          heading: t("verify.order.heading"),
          lead: t("verify.order.lead"),
          codeLabel: t("verify.order.codeLabel"),
          action: t("verify.order.action"),
          href: HREFS.order,
          note: t("verify.order.note"),
        }
      : {
          stamp: t("verify.ticket.stamp"),
          heading: t("verify.ticket.heading"),
          lead: t("verify.ticket.lead"),
          codeLabel: t("verify.ticket.codeLabel"),
          action: t("verify.ticket.action"),
          href: HREFS.ticket,
          note: t("verify.ticket.note"),
        };
  const eventDate = new URLSearchParams(location.search).get("date");
  // The server renders this page with the request's query string, in its own
  // locale and time zone. Hydrate with a fixed format, then show the visitor's.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const eventDateLabel = eventDate
    ? mounted
      ? new Date(eventDate).toLocaleDateString()
      : new Date(eventDate).toLocaleDateString("en-US", { timeZone: "UTC" })
    : null;

  return (
    <div className="verifyPage">
      <div className="verifyCard">
        <div className="verifyHeader">
          <span className="verifyWordmark">WRHSE</span>
          <span className="verifyAdmit">{copy.stamp}</span>
        </div>

        <div className="verifyBody">
          <h1>{copy.heading}</h1>
          <p className="verifyLead">{copy.lead}</p>

          <span className="verifyCodeLabel">{copy.codeLabel}</span>
          <code className="verifyCode">{code}</code>

          {variant === "ticket" && eventDateLabel && (
            <p className="verifyEventDate">
              {t("verify.eventDate", { date: eventDateLabel })}
            </p>
          )}

          <div className="verifyActions">
            {/* Merchant link; requires login. Carries the code so it doesn't need
                retyping. */}
            <Link
              to={copy.href(code || "")}
              className="verifyBtn verifyBtn--primary"
            >
              {copy.action}
            </Link>
            <Link to="/" className="verifyBtn verifyBtn--ghost">
              {t("verify.goHome")}
            </Link>
          </div>

          <p className="verifyNote">{copy.note}</p>
        </div>
      </div>
    </div>
  );
};

export default Verify;
