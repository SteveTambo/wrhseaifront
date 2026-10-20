import React from "react";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { useReveal } from "../WhatIsWrhse/Reveal";

// The receipt example on What is WRHSE, split into the legs IVANA builds.
const LEGS = [
  {
    key: "merchant",
    label: i18n.t("pagesText.ivanaSettlementGraphics.merchantWallet"),
    note: i18n.t("pagesText.ivanaSettlementGraphics.theStoreSOwnTreasury"),
    amount: 150,
  },
  {
    key: "vat",
    label: i18n.t("pagesText.ivanaSettlementGraphics.vat16"),
    note: i18n.t("pagesText.ivanaSettlementGraphics.straightToTheTaxAuthority"),
    amount: 24,
  },
  {
    key: "fee",
    label: i18n.t("pagesText.ivanaSettlementGraphics.platformFee16"),
    note: i18n.t("pagesText.ivanaSettlementGraphics.theMarketplaceSFeeWallet"),
    amount: 2.4,
  },
];
const LEGS_TOTAL = LEGS.reduce((sum, leg) => sum + leg.amount, 0);

// One Solana transaction carrying every leg from the buyer's wallet to
// its destination. IVANA sits above it: it writes the transaction and
// checks it afterwards, and none of the money passes through it.
/** @param {{t:import("i18next").TFunction}} props */
function SettlementBuyer({ t }) {
  return (
    <g>
      <rect
        x="16"
        y="238"
        width="116"
        height="64"
        rx="14"
        fill="var(--color-ink)"
      />
      <text
        x="74"
        y="266"
        textAnchor="middle"
        fill="var(--color-paper)"
        fontSize="12.5"
        fontWeight="800"
      >
        {t("pagesText.ivanaSettlementGraphics.buyerSWallet")}
      </text>
      <text
        x="74"
        y="284"
        textAnchor="middle"
        fill="var(--color-paper)"
        fontSize="10"
        opacity="0.7"
      >
        {t("pagesText.ivanaSettlementGraphics.signsOnce")}
      </text>
    </g>
  );
}

function SettlementGraphic() {
  const { t } = useTranslation();
  const destinations = [
    {
      y: 150,
      title: i18n.t("pagesText.ivanaSettlementGraphics.merchant"),
      amount: "$150.00",
    },
    { y: 214, title: "VAT", amount: "$24.00" },
    {
      y: 278,
      title: i18n.t("pagesText.ivanaSettlementGraphics.platformFee"),
      amount: "$2.40",
    },
    {
      y: 342,
      title: i18n.t("pagesText.ivanaSettlementGraphics.supplier"),
      amount: "if consignment",
      optional: true,
    },
  ];
  const buyer = { x: 132, y: 270 };

  return (
    <svg
      className="wivSettleSvg"
      viewBox="0 0 560 420"
      role="img"
      aria-label={t(
        "pagesText.ivanaSettlementGraphics.ivanaBuildsOneSolanaTransaction",
      )}
    >
      <rect width="560" height="420" rx="24" fill="var(--color-paper)" />

      {/* IVANA, above the transaction it writes. */}
      <g className="wivSettleEngine">
        <circle
          className="wivSettlePulse"
          cx="280"
          cy="58"
          r="34"
          fill="var(--color-accent-soft)"
        />
        <rect
          x="196"
          y="22"
          width="168"
          height="72"
          rx="16"
          fill="var(--color-accent)"
        />
        <text
          x="280"
          y="56"
          textAnchor="middle"
          fill="var(--color-paper)"
          fontSize="22"
          fontWeight="900"
          letterSpacing="3"
        >
          IVANA
        </text>
        <text
          x="280"
          y="77"
          textAnchor="middle"
          fill="var(--color-paper)"
          fontSize="10"
          fontWeight="700"
          opacity="0.85"
        >
          {t("pagesText.ivanaSettlementGraphics.buildsScreensVerifies")}
        </text>
      </g>
      <path
        className="wivSettleBuilds"
        d="M280 94v34"
        stroke="var(--color-accent)"
        strokeWidth="2"
        strokeDasharray="3 5"
      />

      {/* The single transaction. */}
      <rect
        x="168"
        y="128"
        width="232"
        height="262"
        rx="18"
        fill="var(--color-surface-neutral)"
        stroke="var(--color-border)"
        strokeDasharray="6 6"
      />
      <text
        x="284"
        y="150"
        textAnchor="middle"
        fill="var(--color-ink-muted)"
        fontSize="10"
        fontWeight="800"
        letterSpacing="1.2"
      >
        {t("pagesText.ivanaSettlementGraphics.oneSolanaTransaction")}
      </text>

      {/* Money paths: buyer straight to each destination. */}
      {destinations.map((dest) => (
        <path
          key={dest.title}
          className={`wivSettleFlow${dest.optional ? " wivSettleFlow--optional" : ""}`}
          d={`M${buyer.x} ${buyer.y} C 250 ${buyer.y}, 300 ${dest.y + 22}, 420 ${dest.y + 22}`}
          fill="none"
          stroke={dest.optional ? "var(--color-ink-faint)" : "var(--color-ink)"}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      ))}

      <SettlementBuyer t={t} />

      <SettlementDestinationCards destinations={destinations} />

      <text
        x="280"
        y="410"
        textAnchor="middle"
        fill="var(--color-ink-faint)"
        fontSize="10"
      >
        {t("pagesText.ivanaSettlementGraphics.noStopAtIvanaEach")}
      </text>
    </svg>
  );
}

/** @param {{destinations: Array<{y: number, title: string, amount: string, optional?: boolean}>}} props */
function SettlementDestinationCards({ destinations }) {
  return (
    <>
      {destinations.map((dest) => (
        <g key={dest.title} transform={`translate(420 ${dest.y})`}>
          <rect
            width="124"
            height="44"
            rx="12"
            fill="var(--color-paper)"
            stroke={dest.optional ? "var(--color-border)" : "var(--color-ink)"}
            strokeWidth="1.5"
            strokeDasharray={dest.optional ? "4 4" : undefined}
          />
          <text
            x="14"
            y="19"
            fill="var(--color-ink)"
            fontSize="11.5"
            fontWeight="800"
          >
            {dest.title}
          </text>
          <text
            x="14"
            y="34"
            fill={
              dest.optional ? "var(--color-ink-faint)" : "var(--color-accent)"
            }
            fontSize="10.5"
            fontWeight="700"
          >
            {dest.amount}
          </text>
        </g>
      ))}
    </>
  );
}

// The same example as a stacked bar, filled leg by leg once it's on screen.
function SplitGraphic() {
  const { t } = useTranslation();
  const [ref, shown] = useReveal({ threshold: 0.35 });
  const stageRef = /** @type {React.RefObject<HTMLDivElement>} */ (ref);

  return (
    <div
      ref={stageRef}
      className={`wivSplit${shown ? " isPlaying" : ""}`}
      role="img"
      aria-label={`A ${LEGS_TOTAL.toFixed(2)} USDC checkout split into its legs: ${LEGS.map((leg) => `${leg.label} ${leg.amount.toFixed(2)}`).join(", ")}.`}
    >
      <div className="wivSplitHead" aria-hidden="true">
        <span>{t("pagesText.ivanaSettlementGraphics.buyerApproves")}</span>
        <strong>{LEGS_TOTAL.toFixed(2)} USDC</strong>
      </div>

      <div className="wivSplitBar" aria-hidden="true">
        {LEGS.map((leg, i) => (
          <span
            key={leg.key}
            className={`wivSplitSeg wivSplitSeg--${leg.key}`}
            style={{
              flexGrow: leg.amount,
              animationDelay: `${150 + i * 260}ms`,
            }}
          />
        ))}
      </div>

      <ul className="wivSplitLegend" aria-hidden="true">
        {LEGS.map((leg, i) => (
          <li
            key={leg.key}
            className="wivSplitRow"
            style={{ animationDelay: `${300 + i * 260}ms` }}
          >
            <i className={`wivSplitSwatch wivSplitSeg--${leg.key}`} />
            <span className="wivSplitLabel">
              <b>{leg.label}</b>
              <em>{leg.note}</em>
            </span>
            <u>{leg.amount.toFixed(2)}</u>
          </li>
        ))}
      </ul>
    </div>
  );
}

export { SettlementGraphic, SplitGraphic };
