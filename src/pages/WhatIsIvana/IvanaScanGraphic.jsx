import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { useReveal } from "../WhatIsWrhse/Reveal";

// A stylised QR code, not a payable one: fixed finder squares plus modules
// from a seeded generator, so it looks the same on every render and never
// encodes anything. The graphic's caption says so.
const QR_SIZE = 25;
function qrPaths() {
  /** @param {number} r @param {number} c */
  const inFinder = (r, c) =>
    (r < 8 && c < 8) ||
    (r < 8 && c > QR_SIZE - 9) ||
    (r > QR_SIZE - 9 && c < 8);
  let seed = 20261008;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  let modules = "";
  for (let r = 0; r < QR_SIZE; r += 1) {
    for (let c = 0; c < QR_SIZE; c += 1) {
      if (inFinder(r, c)) continue;
      if (next() > 0.52) modules += `M${c} ${r}h1v1h-1z`;
    }
  }
  return modules;
}
const QR_MODULES = qrPaths();

/** @param {{x: number, y: number}} props */
function QrFinder({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="7" height="7" fill="var(--color-ink)" />
      <rect x="1" y="1" width="5" height="5" fill="var(--color-paper)" />
      <rect x="2" y="2" width="3" height="3" fill="var(--color-ink)" />
    </g>
  );
}

/** @param {{qr: number, cell: number}} props */
function MerchantScreen({ qr, cell }) {
  const { t } = useTranslation();
  return (
    <>
      <g>
        <rect
          x="20"
          y="34"
          width="244"
          height="256"
          rx="16"
          fill="var(--color-surface-neutral)"
          stroke="var(--color-ink)"
          strokeWidth="2"
        />
        <text
          x="142"
          y="62"
          textAnchor="middle"
          fill="var(--color-ink)"
          fontSize="12"
          fontWeight="800"
          letterSpacing="1.6"
        >
          CHECKOUT
        </text>

        <g transform="translate(68 88)">
          <rect
            x="-10"
            y="-10"
            width={qr + 20}
            height={qr + 20}
            rx="12"
            fill="var(--color-paper)"
            stroke="var(--color-border)"
          />
          <g transform={`scale(${cell})`}>
            <path d={QR_MODULES} fill="var(--color-ink)" />
            <QrFinder x={0} y={0} />
            <QrFinder x={QR_SIZE - 7} y={0} />
            <QrFinder x={0} y={QR_SIZE - 7} />
          </g>
          {/* A scan line sweeping the code. */}
          <rect
            className="wivScanBeam"
            x="-10"
            y="0"
            width={qr + 20}
            height="3"
            rx="1.5"
            fill="var(--color-accent)"
          />
        </g>

        <text
          x="142"
          y="272"
          textAnchor="middle"
          fill="var(--color-ink)"
          fontSize="14"
          fontWeight="800"
        >
          {t("pagesText.ivanaScanGraphic.scanToPay17640")}
        </text>
      </g>
    </>
  );
}

function BuyerPhone() {
  const { t } = useTranslation();
  return (
    <>
      <g>
        <rect
          x="334"
          y="22"
          width="206"
          height="290"
          rx="28"
          fill="var(--color-ink)"
        />
        <rect
          x="344"
          y="34"
          width="186"
          height="266"
          rx="20"
          fill="var(--color-paper)"
        />
        <rect
          x="408"
          y="40"
          width="58"
          height="6"
          rx="3"
          fill="var(--color-border)"
        />

        <g className="wivScanPrompt">
          <text
            x="437"
            y="92"
            textAnchor="middle"
            fill="var(--color-ink-muted)"
            fontSize="10.5"
            fontWeight="700"
          >
            {t("pagesText.ivanaScanGraphic.payWrhse")}
          </text>
          <text
            x="437"
            y="126"
            textAnchor="middle"
            fill="var(--color-ink)"
            fontSize="26"
            fontWeight="900"
          >
            176.40
          </text>
          <text
            x="437"
            y="146"
            textAnchor="middle"
            fill="var(--color-ink-muted)"
            fontSize="11"
            fontWeight="700"
          >
            USDC
          </text>
          <rect
            className="wivScanApprove"
            x="364"
            y="232"
            width="146"
            height="44"
            rx="22"
            fill="var(--color-accent)"
          />
          <text
            x="437"
            y="260"
            textAnchor="middle"
            fill="var(--color-paper)"
            fontSize="14"
            fontWeight="800"
          >
            {t("pagesText.ivanaScanGraphic.approve")}
          </text>
        </g>

        {/* Paid. Appears after the approval has played. */}
        <g className="wivScanDone">
          <rect
            x="344"
            y="34"
            width="186"
            height="266"
            rx="20"
            fill="var(--color-paper)"
          />
          <circle cx="437" cy="132" r="38" fill="var(--color-success)" />
          <path
            d="M419 133l13 13 24-26"
            fill="none"
            stroke="var(--color-paper)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x="437"
            y="206"
            textAnchor="middle"
            fill="var(--color-ink)"
            fontSize="16"
            fontWeight="800"
          >
            {t("pagesText.ivanaScanGraphic.paid")}
          </text>
          <text
            x="437"
            y="226"
            textAnchor="middle"
            fill="var(--color-ink-muted)"
            fontSize="12"
          >
            {t("pagesText.ivanaScanGraphic.orderConfirmed")}
          </text>
        </g>
      </g>
    </>
  );
}

// The in-person flow on one screen: a code on the merchant's display, a
// phone that scans it, and the approval that settles the order. It plays
// once when it scrolls into view, over content that reads without it.
function ScanGraphic() {
  const { t } = useTranslation();
  const [ref, shown] = useReveal({ threshold: 0.35 });
  const stageRef = /** @type {React.RefObject<HTMLDivElement>} */ (ref);
  const qr = 148;
  const cell = qr / QR_SIZE;

  return (
    <div ref={stageRef} className={`wivScan${shown ? " isPlaying" : ""}`}>
      <svg
        className="wivScanSvg"
        viewBox="0 0 560 360"
        role="img"
        aria-label={t("pagesText.ivanaScanGraphic.anIllustrationOfScanTo")}
      >
        <rect width="560" height="360" rx="24" fill="var(--color-paper)" />

        {/* The merchant's screen. */}
        <MerchantScreen qr={qr} cell={cell} />

        {/* The hop from screen to phone. */}
        <g>
          <path
            className="wivScanHop"
            d="M272 160 C 300 160, 296 160, 322 160"
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="2.5"
            strokeDasharray="4 6"
            strokeLinecap="round"
          />
          <path
            d="M316 152l10 8-10 8"
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x="298"
            y="140"
            textAnchor="middle"
            fill="var(--color-accent)"
            fontSize="9.5"
            fontWeight="800"
            letterSpacing="0.6"
          >
            {t("pagesText.ivanaScanGraphic.solanaPay")}
          </text>
        </g>

        {/* The buyer's phone. */}
        <BuyerPhone />

        <text
          x="280"
          y="346"
          textAnchor="middle"
          fill="var(--color-ink-faint)"
          fontSize="12"
        >
          {t("pagesText.ivanaScanGraphic.illustrationTheCodeShownIs")}
        </text>
      </svg>
    </div>
  );
}

export { ScanGraphic };
