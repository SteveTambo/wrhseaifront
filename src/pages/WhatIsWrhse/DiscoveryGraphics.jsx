import React from "react";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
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
  const { t } = useTranslation();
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
        <strong>{t("pagesText.discoveryGraphics.harr")}</strong>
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
    title: i18n.t("pagesText.discoveryGraphics.fashionHousesAndLabels"),
    body: i18n.t("pagesText.discoveryGraphics.aFullCollectionOrA"),
  },
  {
    title: i18n.t("pagesText.discoveryGraphics.tailorsAndWorkshops"),
    body: i18n.t("pagesText.discoveryGraphics.madeToOrderWorkAnd"),
  },
  {
    title: i18n.t("pagesText.discoveryGraphics.artistsAndCreatives"),
    body: i18n.t("pagesText.discoveryGraphics.printsOneOfAKind"),
  },
  {
    title: i18n.t("pagesText.discoveryGraphics.eventsAndTicketing"),
    body: i18n.t("pagesText.discoveryGraphics.eventCompaniesAndPromotersSell"),
  },
];

// Answers what buyers ask when they see "Open in Phantom" on a phone.
const WALLET_HANDOFF = [
  {
    title: i18n.t("pagesText.discoveryGraphics.theWalletAppNotAn"),
    body: i18n.t("pagesText.discoveryGraphics.youNeedPhantomOrSolflare"),
  },
  {
    title: i18n.t("pagesText.discoveryGraphics.aHandOffNotA"),
    body: i18n.t("pagesText.discoveryGraphics.theLinkCarriesThePage"),
  },
  {
    title: i18n.t("pagesText.discoveryGraphics.youFinishInsideTheWallet"),
    body: i18n.t("pagesText.discoveryGraphics.yourCartDeliveryDetailsAnd"),
  },
];

// Decorative QR, not a scannable one. Seeded rather than random so it's
// stable across renders and matches between server and client.

export { Phone, TagGlyph, CurrencyGraphic, DISCOVERY, WALLET_HANDOFF };
