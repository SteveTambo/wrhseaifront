import React from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import "./Verify.scss";

// Where a ticket QR points, and — via the "order" variant on /collect/:code
// — where a receipt's collection QR points too (see Cart.jsx's
// PUBLIC_SITE_URL).
//
// Deliberately does NOT redeem or collect, and deliberately does not report
// whether the code is valid. Two reasons, both about who reaches this page:
//
//   - The buyer is the most likely visitor. They scan their own ticket out
//     of curiosity on the way to the venue, and a page that admitted on
//     load would burn the ticket before they reached the door.
//   - It is a public URL with the code already in it. Anyone who
//     photographs a ticket over someone's shoulder can open it, so telling
//     it whether a code is real would turn this into an oracle for testing
//     guessed codes — and the redeem/collect endpoints are merchant-only
//     for exactly that reason.
//
// So it stays a dumb carrier: it shows the code, and hands the merchant a
// deliberate tap through to the authenticated screen where the state
// change actually happens.
//
// One component for both because the page's whole job — show a code, link
// through — is identical; only the words differ. Two near-identical pages
// would have drifted the first time one of them was touched.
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
            {/* The merchant's route in. Requires a login, so a buyer who
                taps it lands on the login screen rather than anything that
                could change their order's state. The code rides along so
                the stall doesn't retype 22 characters. */}
            <Link to={copy.href(code || "")} className="verifyBtn verifyBtn--primary">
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
