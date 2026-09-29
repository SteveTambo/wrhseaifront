import React from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import "./Verify.scss";

// Landing page for ticket QRs (/verify/:code) and collection QRs
// (/collect/:code).
//
// It never redeems and never says whether a code is valid. Buyers often
// scan their own ticket, which must not use it up, and the URL is public,
// so validating here would let anyone test guessed codes. It just shows
// the code and links the merchant to the logged-in screen that acts on it.
const COPY = {
  ticket: {
    stamp: "ADMIT ONE",
    heading: "Admission ticket",
    lead: "Show this screen, or the QR on your downloaded ticket, at the door.",
    codeLabel: "Ticket code",
    action: "Admit this ticket",
    /** @param {string} code */
    href: (code) => `/account/store/tickets?code=${encodeURIComponent(code)}`,
    note: "Admitting is for the event's organiser and needs their login. Each ticket admits one person, once.",
  },
  order: {
    stamp: "COLLECTION",
    heading: "Order collection",
    lead: "Show this screen, or the QR on your receipt, when you pick your order up.",
    codeLabel: "Collection code",
    action: "Mark this order collected",
    /** @param {string} code */
    href: (code) => `/account/store/orders?code=${encodeURIComponent(code)}`,
    note: "Marking an order collected is for the seller and needs their login. It can only be done once.",
  },
};

/** @param {{ variant?: "ticket" | "order" }} props */
const Verify = ({ variant = "ticket" }) => {
  const { code } = useParams();
  const location = useLocation();
  const copy = COPY[variant] || COPY.ticket;
  const eventDate = new URLSearchParams(location.search).get("date");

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

          {variant === "ticket" && eventDate && (
            <p className="verifyEventDate">
              Event date: {new Date(eventDate).toLocaleDateString()}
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
              Go to WRHSE
            </Link>
          </div>

          <p className="verifyNote">{copy.note}</p>
        </div>
      </div>
    </div>
  );
};

export default Verify;
