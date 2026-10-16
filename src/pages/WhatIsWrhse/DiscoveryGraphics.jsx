import React from "react";
import { formatHbx } from "../../lib/money";

/** @param {{children: React.ReactNode, className?: string, label?: string}} props */
function Phone({ children, className = "", label }) {
  return (
    <div
      className={`wiwPhone ${className}`.trim()}
      role="img"
      aria-label={label}
    >
      <div className="wiwPhoneScreen">
        <div className="wiwPhoneBar" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        {children}
      </div>
    </div>
  );
}

function TagGlyph({ className = "" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20.6 13.1l-7.5 7.5a2 2 0 0 1-2.8 0l-7-7a2 2 0 0 1-.6-1.4V4.5a1.5 1.5 0 0 1 1.5-1.5h7.7a2 2 0 0 1 1.4.6l7.3 7.3a2 2 0 0 1 0 2.2z" />
      <circle cx="7.8" cy="7.8" r="1.3" />
    </svg>
  );
}

/** @param {{rate: number}} props */
function CurrencyGraphic({ rate }) {
  const rateLabel =
    rate > 0 ? `1 USDC = ${formatHbx(rate)} HBX` : "Rate set at checkout";

  return (
    <div
      className="wiwCurrencyGraphic"
      role="img"
      aria-label={`Payment conversion: ${rateLabel}`}
    >
      <div className="wiwCurrencyOrbit wiwCurrencyOrbit--hbx">
        <span className="wiwCurrencySymbol">H</span>
        <small>HBX</small>
      </div>
      <div className="wiwCurrencyExchange" aria-hidden="true">
        <span className="wiwCurrencyLine" />
        <strong>&harr;</strong>
        <span className="wiwCurrencyLine" />
      </div>
      <div className="wiwCurrencyOrbit wiwCurrencyOrbit--usdc">
        <span className="wiwCurrencySymbol">$</span>
        <small>USDC</small>
      </div>
      <div className="wiwCurrencyRate">{rateLabel}</div>
      <div
        className="wiwCurrencyTrail wiwCurrencyTrail--one"
        aria-hidden="true"
      />
      <div
        className="wiwCurrencyTrail wiwCurrencyTrail--two"
        aria-hidden="true"
      />
    </div>
  );
}

// Names the kinds of sellers WRHSE is for, not just clothing brands.
const DISCOVERY = [
  {
    title: "Fashion houses and labels",
    body: "A full collection or a handful of pieces. Set up a storefront, list what you're selling, and keep the margin a reseller would have taken.",
  },
  {
    title: "Tailors and workshops",
    body: "Made to order work and commissions belong here too. List what you offer, take the payment up front, and talk to the customer directly about the rest.",
  },
  {
    title: "Artists and creatives",
    body: "Prints, one of a kind pieces, editions, merch. Whether you're selling a run of a hundred or a single original, it works the same way.",
  },
  {
    title: "Events and ticketing",
    body: "Event companies and promoters sell tickets through the Events area, including gigs, listening parties and pop ups, with early bird, advance and sold out stages on each listing.",
  },
];

// Answers what buyers ask when they see "Open in Phantom" on a phone.
const WALLET_HANDOFF = [
  {
    title: "The wallet app, not an extension",
    body: "You need Phantom or Solflare installed on your phone: the link opens the wallet's own app, and without it there is nothing to open. What a phone doesn't have is the browser extension, and nothing injects a wallet into Safari or Chrome. WRHSE cannot detect a wallet even when the app is sitting right there. That is why the connect sheet offers to open WRHSE inside the wallet rather than showing it as already connected.",
  },
  {
    title: "A hand-off, not a redirect",
    body: "The link carries the page you're standing on into the wallet's own browser, where WRHSE loads normally and the wallet is right there. There's no trip back out to finish in the browser you started in. That is the part that usually breaks, because on iOS an installed WRHSE and Safari don't share a session.",
  },
  {
    title: "You finish inside the wallet",
    body: "Your cart, delivery details and total come with you. Connect, approve the transfer, and the order confirms on the same screen. The receipt and its Solscan link are waiting for you exactly as they would be on a laptop.",
  },
];

// Decorative QR, not a scannable one. Seeded rather than random so it's
// stable across renders and matches between server and client.

export { Phone, TagGlyph, CurrencyGraphic, DISCOVERY, WALLET_HANDOFF };
