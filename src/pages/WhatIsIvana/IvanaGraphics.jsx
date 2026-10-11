// @ts-nocheck
import React from "react";
import { useReveal } from "../WhatIsWrhse/Reveal";

// Drawn like the What is WRHSE graphics: HTML/SVG rather than screenshots,
// and every animation is decorative over content that reads without it.

// A sample, not a real key. Same shape as IVANA's: 32 random bytes as
// base64url, 43 characters.
const SAMPLE_KEY = "Q3vR8kT1mZpX0aLw7NcY5eHbJ2sUdG9fKqV4tA6yW_o";
const SAMPLE_KEY_PREVIEW = `${SAMPLE_KEY.slice(0, 4)}••••••••••${SAMPLE_KEY.slice(-4)}`;

// The receipt example on What is WRHSE, split into the legs IVANA builds.
const LEGS = [
  {
    key: "merchant",
    label: "Merchant wallet",
    note: "The store's own treasury wallet",
    amount: 150,
  },
  {
    key: "vat",
    label: "VAT · 16%",
    note: "Straight to the tax authority's wallet",
    amount: 24,
  },
  {
    key: "fee",
    label: "Platform fee · 1.6%",
    note: "The marketplace's fee wallet",
    amount: 2.4,
  },
];
const LEGS_TOTAL = LEGS.reduce((sum, leg) => sum + leg.amount, 0);

// One Solana transaction carrying every leg from the buyer's wallet to
// its destination. IVANA sits above it: it writes the transaction and
// checks it afterwards, and none of the money passes through it.
function SettlementGraphic() {
  const destinations = [
    { y: 150, title: "Merchant", amount: "$150.00" },
    { y: 214, title: "VAT", amount: "$24.00" },
    { y: 278, title: "Platform fee", amount: "$2.40" },
    { y: 342, title: "Supplier", amount: "if consignment", optional: true },
  ];
  const buyer = { x: 132, y: 270 };

  return (
    <svg
      className="wivSettleSvg"
      viewBox="0 0 560 420"
      role="img"
      aria-label="IVANA builds one Solana transaction. The buyer signs it once, and it pays the merchant, the VAT and the platform fee, plus a supplier on consignment items, each straight to its own wallet. The money never passes through IVANA."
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
          builds · screens · verifies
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
        ONE SOLANA TRANSACTION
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

      {/* Buyer. */}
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
          Buyer&apos;s wallet
        </text>
        <text
          x="74"
          y="284"
          textAnchor="middle"
          fill="var(--color-paper)"
          fontSize="10"
          opacity="0.7"
        >
          signs once
        </text>
      </g>

      {/* Destinations. */}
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

      <text
        x="280"
        y="410"
        textAnchor="middle"
        fill="var(--color-ink-faint)"
        fontSize="10"
      >
        No stop at IVANA. Each leg lands in its own wallet.
      </text>
    </svg>
  );
}

// The same example as a stacked bar, filled leg by leg once it's on screen.
function SplitGraphic() {
  const [ref, shown] = useReveal({ threshold: 0.35 });

  return (
    <div
      ref={ref}
      className={`wivSplit${shown ? " isPlaying" : ""}`}
      role="img"
      aria-label={`A ${LEGS_TOTAL.toFixed(2)} USDC checkout split into its legs: ${LEGS.map((leg) => `${leg.label} ${leg.amount.toFixed(2)}`).join(", ")}.`}
    >
      <div className="wivSplitHead" aria-hidden="true">
        <span>Buyer approves</span>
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

// The key's journey: issued once on the IVANA dashboard's APIs page, then
// pasted into WRHSE's Payments setup, which keeps only a masked preview.
function KeyGraphic() {
  const [ref, shown] = useReveal({ threshold: 0.3 });

  return (
    <div
      ref={ref}
      className={`wivKeyStage${shown ? " isPlaying" : ""}`}
      role="img"
      aria-label="The IVANA dashboard's APIs page showing a newly issued tenant API key with a warning to save it now, and an arrow to WRHSE's Payments setup, where the pasted key is saved and shown only as a masked preview."
    >
      <div className="wivWindow" aria-hidden="true">
        <div className="wivWindowChrome">
          <i />
          <i />
          <i />
          <span>ivanabeta.habixgroup.top</span>
        </div>
        <div className="wivWindowBody wivDash">
          <ul className="wivDashNav">
            <li>Home</li>
            <li>Orders</li>
            <li>VAT</li>
            <li>Payouts</li>
            <li>Logs</li>
            <li className="isActive">APIs</li>
            <li>Wallets</li>
          </ul>
          <div className="wivDashMain">
            <strong className="wivDashTitle">APIs</strong>
            <span className="wivDashWarn">
              Save your tenant API key now. It won&apos;t be shown again.
            </span>
            <span className="wivDashLabel">Tenant API key</span>
            <span className="wivKeyField">
              <code className="wivKeyText">{SAMPLE_KEY}</code>
            </span>
            <span className="wivDashButtons">
              <b className="wivDashCopy">Copy</b>
              <b className="wivDashGhost">Rotate</b>
            </span>
          </div>
        </div>
      </div>

      <div className="wivKeyHop" aria-hidden="true">
        <span className="wivKeyHopRail">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M13 5.5l6.5 6.5L13 18.5" />
          </svg>
        </span>
        <span className="wivKeyHopNote">paste once</span>
      </div>

      <div className="wivWindow" aria-hidden="true">
        <div className="wivWindowChrome">
          <i />
          <i />
          <i />
          <span>www.wrhse.top/account/payments</span>
        </div>
        <div className="wivWindowBody wivPay">
          <strong className="wivPayTitle">
            Connect your store&apos;s payments
          </strong>
          <span className="wivDashLabel">Tenant API key</span>
          <span className="wivPayInput">
            <i className="wivPayDots">••••••••••••••••••••</i>
          </span>
          <b className="wivPaySave">Save key</b>
          <span className="wivPayDone">
            <i className="wivPayTick">&#10003;</i>
            <span>
              <b>Payments connected</b>
              <em>Key on file {SAMPLE_KEY_PREVIEW}</em>
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

// A stylised QR code, not a payable one: fixed finder squares plus modules
// from a seeded generator, so it looks the same on every render and never
// encodes anything. The graphic's caption says so.
const QR_SIZE = 25;
function qrPaths() {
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

function QrFinder({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="7" height="7" fill="var(--color-ink)" />
      <rect x="1" y="1" width="5" height="5" fill="var(--color-paper)" />
      <rect x="2" y="2" width="3" height="3" fill="var(--color-ink)" />
    </g>
  );
}

// The in-person flow on one screen: a code on the merchant's display, a
// phone that scans it, and the approval that settles the order. It plays
// once when it scrolls into view, over content that reads without it.
function ScanGraphic() {
  const [ref, shown] = useReveal({ threshold: 0.35 });
  const qr = 148;
  const cell = qr / QR_SIZE;

  return (
    <div ref={ref} className={`wivScan${shown ? " isPlaying" : ""}`}>
      <svg
        className="wivScanSvg"
        viewBox="0 0 560 360"
        role="img"
        aria-label="An illustration of scan to pay. A merchant's screen shows a Solana Pay code for a 176.40 USDC order. A buyer scans it with a phone, approves the payment in their wallet, and the order is marked paid. The code shown is an example, not a real one."
      >
        <rect width="560" height="360" rx="24" fill="var(--color-paper)" />

        {/* The merchant's screen. */}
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
            Scan to pay · 176.40 USDC
          </text>
        </g>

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
            SOLANA PAY
          </text>
        </g>

        {/* The buyer's phone. */}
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
              Pay WRHSE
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
              Approve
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
              Paid
            </text>
            <text
              x="437"
              y="226"
              textAnchor="middle"
              fill="var(--color-ink-muted)"
              fontSize="12"
            >
              Order confirmed
            </text>
          </g>
        </g>

        <text
          x="280"
          y="346"
          textAnchor="middle"
          fill="var(--color-ink-faint)"
          fontSize="12"
        >
          Illustration. The code shown is an example, not a payable one.
        </text>
      </svg>
    </div>
  );
}

const IVANA_POINTS = [
  {
    title: "A payment engine, not a wallet",
    body: "IVANA works out what a payment should be, builds it, and checks afterwards that it happened. It never holds a balance, a float or anybody's keys, so there is nothing sitting in it to lose.",
  },
  {
    title: "Many merchants, kept apart",
    body: "Every merchant is its own tenant, with its own wallets, its own API key and its own records. Marketplaces like WRHSE and Cradle plug in the same way, and one tenant can never read another's payments.",
  },
  {
    title: "Paid in what buyers already hold",
    body: "USDC, USDT or $HBX, approved from the buyer's own Solana wallet. Settlement takes seconds and costs a fraction of a cent in network fees. Buyers with Phantom can also pay in USDC on Base or Polygon.",
  },
  {
    title: "Every party paid in the same moment",
    body: "The merchant, the VAT, the platform fee and any consignment supplier each get their own leg of one transaction. Nobody waits on a payout run to receive their share.",
  },
];

// Matches ivanaservertenant's README "How a payment works": intent, AML
// check, build, verify, plus the reconciler. Keep in step.
const PAYMENT_STEPS = [
  {
    title: "Create an intent",
    body: "WRHSE's server sends IVANA the cart along with the merchant's tenant API key. IVANA prices it itself: items, VAT, the platform fee and any supplier payouts. It returns an intent that expires. From then on the intent ID is all the browser holds, and the key never leaves the server.",
  },
  {
    title: "Screen the wallet",
    body: "Before anything is built, the buyer's wallet is checked against the sanctioned-wallet blocklist. A match is refused, and the attempt is written to the merchant's AML log.",
  },
  {
    title: "Build the transaction",
    body: "One transfer leg per destination, paid to the wallets in the merchant's own IVANA settings rather than anything the browser sends. It comes back unsigned, with the buyer paying the network fee.",
  },
  {
    title: "Sign once",
    body: "The buyer approves the exact total in Phantom, Solflare or their Android wallet. That one signature moves every leg, and the transaction settles on Solana in seconds.",
  },
  {
    title: "Verify on chain",
    body: "IVANA re-reads the confirmed transaction and checks each leg's real balance change against the intent. Only then does WRHSE record the order. A signature can settle exactly one intent, never two.",
  },
];

// The setup path. Matches the dashboard (Wallets & mints, APIs with
// password-confirmed rotation) and AccountPayments.jsx on WRHSE.
// Matches ivanaservertenant's README "In person (Solana Pay)" and the
// checkout SDK's Solana Pay section. Keep in step.
const SCAN_STEPS = [
  {
    title: "Show the code",
    body: "Checkout shows a Solana Pay code for this exact order. Nothing is built until a wallet scans it, and a code pays its order once.",
  },
  {
    title: "Scan with a phone",
    body: "Phantom, Solflare or any wallet that supports Solana Pay reads the code and asks IVANA for the payment. The wallet shows the merchant's name before anything is signed.",
  },
  {
    title: "Approve in the wallet",
    body: "IVANA screens the scanning wallet and builds the same one-signature transaction as browser checkout, every leg included. The buyer approves it on their phone.",
  },
  {
    title: "Settled on chain",
    body: "The transaction carries a reference key derived from the order, so the screen finds it seconds after it confirms and IVANA checks every leg. If the screen has been closed, IVANA still settles it.",
  },
];

const SCAN_USES = [
  "Desktop checkout on WRHSE",
  "Market stalls",
  "Pop-up stores",
  "Event doors",
];

const SCAN_SNIPPET = `// Put this in a QR code
const url = checkout.solanaPayUrl(intentId, "USDC");

// Resolves once the buyer has paid and IVANA has verified it
const { signature } = await checkout.waitForSolanaPayment({
  intentId,
  paymentMethod: "USDC",
});`;

const KEY_STEPS = [
  {
    title: "Register your business on IVANA",
    body: "Sign up at ivanabeta.habixgroup.top with your business name and email, then confirm the address from the email IVANA sends. That creates your tenant.",
  },
  {
    title: "Set your treasury wallet",
    body: "Under Wallets & mints, add the Solana wallet your sales should settle to. Every wallet on that page has to be distinct. If you sell consignment items, set the supplier payout rate there too. Payments can't settle without a treasury wallet, so do this first. To accept USDC on Base and Polygon as well, add one EVM receiving address there too.",
  },
  {
    title: "Issue your tenant API key",
    body: "On the APIs page, issue the key and copy it straight away. It's shown exactly once: IVANA keeps only a hash of it, so even IVANA can't show it to you again. Put it in a password manager.",
  },
  {
    title: "Paste it into WRHSE",
    body: "Signed in to WRHSE, open Payments setup from the account menu and paste the key. WRHSE asks IVANA which tenant it belongs to, then stores it encrypted against your account. From then on it shows only a masked preview.",
  },
  {
    title: "Rotate whenever you need to",
    body: "Rotating on IVANA asks for your dashboard password. The old key stops working the moment the new one is issued, so paste the new key into WRHSE's Payments setup straight away.",
  },
];

const SAFEGUARDS = [
  {
    title: "Keys stored as hashes",
    body: "API keys are kept only as HMACs, and tenant secrets are encrypted at rest with AES-256-GCM. A copy of the database doesn't hand anyone a working key.",
  },
  {
    title: "Screened before it's built",
    body: "Every paying wallet passes the sanctioned-wallet blocklist before a transaction exists. Each blocked attempt is logged with the wallet, the reason, the source and the step where it was stopped.",
  },
  {
    title: "One signature, one order",
    body: "The database refuses to let one on-chain payment settle two intents. Replaying a transaction can't buy anything twice.",
  },
  {
    title: "Paid but tab closed?",
    body: "If a payment confirms on chain but the buyer leaves before it's verified, IVANA's reconciler finds and settles it, so a paid order isn't lost.",
  },
];

// Matches ivanaservertenant's evm/README and the storefront's EVM checkout
// (Phantom-only picker, USDC only). Keep in step.
const CHAIN_STEPS = [
  {
    title: "Connect Phantom",
    body: "Phantom holds a Solana account and an EVM account under one wallet. With Phantom connected, checkout offers Base and Polygon beside Solana. Solflare and the Android wallet stay on Solana.",
  },
  {
    title: "Pick a network",
    body: "Solana is selected by default. Choosing Base or Polygon connects Phantom's EVM account and switches it to that network. Those networks take USDC only, so $HBX is not offered there.",
  },
  {
    title: "Approve each share",
    body: "Each share is a standard USDC transfer from the buyer's wallet: the store, any supplier, the VAT and the platform fee. No custom contract is involved. Where the wallet can bundle the transfers, it asks once; otherwise it asks once per share.",
  },
  {
    title: "Checked transfer by transfer",
    body: "IVANA reads the token's own records and counts each transfer once, for one order only. If a payment stops part-way or arrives after the quote expired, no order is made and the merchant sees it as a refund to make.",
  },
];

const CHAIN_CHIPS = [
  "USDC only",
  "Base",
  "Polygon",
  "Phantom",
  "One 0x address",
];

const DASHBOARD_POINTS = [
  {
    title: "Home",
    body: "Revenue, transactions, VAT and unique buyers, with seven-day trends and your latest AML flags.",
  },
  {
    title: "Orders",
    body: "Every payment with its VAT, platform fee and supplier payouts, the network it was paid on, and a link to its transaction on that network's explorer.",
  },
  {
    title: "VAT and supplier payouts",
    body: "The settlement legs of each order, filterable by status, ready for your accountant.",
  },
  {
    title: "Logs and assistant",
    body: "Sanctioned-wallet flags and API request logs for your account, plus an assistant that answers setup questions.",
  },
];

export {
  SettlementGraphic,
  SplitGraphic,
  ScanGraphic,
  KeyGraphic,
  IVANA_POINTS,
  PAYMENT_STEPS,
  SCAN_STEPS,
  SCAN_USES,
  SCAN_SNIPPET,
  KEY_STEPS,
  SAFEGUARDS,
  CHAIN_STEPS,
  CHAIN_CHIPS,
  DASHBOARD_POINTS,
};
