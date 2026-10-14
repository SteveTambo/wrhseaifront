// @ts-nocheck
import React from "react";
import { formatHbx } from "../../lib/money";

// The app's screens redrawn in HTML/CSS instead of screenshots: sharp at
// any density, light to load, and easy to keep current.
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
const QR_MODULES = 25;
const QR_FINDER = 7;

function qrPattern() {
  const inFinder = (x, y) =>
    (x < QR_FINDER && y < QR_FINDER) ||
    (x >= QR_MODULES - QR_FINDER && y < QR_FINDER) ||
    (x < QR_FINDER && y >= QR_MODULES - QR_FINDER);

  const cells = [];
  let seed = 0x2f6e2b1;
  for (let y = 0; y < QR_MODULES; y += 1) {
    for (let x = 0; x < QR_MODULES; x += 1) {
      if (inFinder(x, y)) continue;
      // xorshift keeps it cheap, deterministic, and visually noisy enough.
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      if ((seed & 3) === 0) cells.push([x, y]);
    }
  }
  return cells;
}

const QR_CELLS = qrPattern();

// Finder square: outer ring and solid centre.
function QrFinder({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="7" height="7" fill="var(--color-ink)" />
      <rect x="1" y="1" width="5" height="5" fill="var(--color-paper)" />
      <rect x="2" y="2" width="3" height="3" fill="var(--color-ink)" />
    </g>
  );
}

// The admission PDF as generated by Cart.jsx: header, event, ticket
// number, buyer, date, QR, then code and order id.
// Events are red and black; cinema tickets are purple and black (the same
// palettes as the printed PDF in lib/orderPdf.js).
const TICKET_VARIANTS = {
  event: {
    label: "EVENT · ADMIT ONE",
    accent: "var(--color-primary)",
    light: "var(--color-profile-tone-69)",
    deep: "var(--color-profile-tone-70)",
    band: "#0a0a0a",
    aria: "An example WRHSE admission ticket: a black EVENT ADMIT ONE header with a red rule above the event name, the ticket holder, a QR code in a red frame, and the ticket code printed underneath.",
    title: "Habix WRHSE Giveaway",
    lines: ["Ticket 1 of 1", "MIRVKI FOREVER", "9/6/2026, 1:37 PM"],
  },
  cinema: {
    label: "CINEMA · ADMIT ONE",
    accent: "var(--color-cinema-purple)",
    light: "var(--color-cinema-violet)",
    deep: "var(--color-cinema-deep)",
    band: "var(--color-cinema-black)",
    plate: "var(--color-cinema-tint)",
    aria: "An example WRHSE cinema ticket: a black CINEMA ADMIT ONE header with a purple rule above the film name, a plate with the screen, time and venue, a QR code in a purple frame, and the ticket code printed underneath.",
    title: "Midnight Reel",
    lines: [
      "Sat 8:30 PM · Africa/Nairobi",
      "Screen 2 · Kenyatta Avenue",
      "Ticket 1 of 2 · ADA WANJIRU",
    ],
  },
};

function TicketGraphic({ variant = "event" }) {
  const v = TICKET_VARIANTS[variant];
  return (
    <svg
      className="wiwTicketSvg"
      viewBox="0 0 300 420"
      role="img"
      aria-label={v.aria}
    >
      <rect width="300" height="420" rx="10" fill="var(--color-paper)" />

      {/* Header */}
      <path
        d="M0 10a10 10 0 0 1 10-10h280a10 10 0 0 1 10 10v46H0z"
        fill={v.band}
      />
      <rect y="56" width="300" height="4" fill={v.accent} />
      <text
        x="22"
        y="36"
        fill="var(--color-paper)"
        fontSize="19"
        fontWeight="800"
        letterSpacing="0.5"
      >
        WRHSE
      </text>
      <text
        x="278"
        y="34"
        fill={v.light}
        fontSize="10.5"
        fontWeight="700"
        textAnchor="end"
      >
        {v.label}
      </text>

      {/* Title + details; a cinema ticket sets the screening on a plate. */}
      <text x="22" y="92" fill={v.deep} fontSize="15" fontWeight="800">
        {v.title}
      </text>
      {v.plate && (
        <rect x="14" y="101" width="272" height="60" rx="8" fill={v.plate} />
      )}
      {v.lines.map((line, i) => (
        <text
          key={line}
          x="22"
          y={119 + i * 17}
          fill={v.plate ? v.deep : "#8a8a8a"}
          fontSize="10.5"
        >
          {line}
        </text>
      ))}

      {/* QR code, 25 modules at 6px, centred */}
      <g transform="translate(75 176)">
        <rect
          x="-9"
          y="-9"
          width="168"
          height="168"
          rx="6"
          fill="none"
          stroke={v.accent}
          strokeWidth="2.5"
        />
        <rect
          x="-6"
          y="-6"
          width="162"
          height="162"
          fill="var(--color-paper)"
        />
        <g transform="scale(6)">
          <QrFinder x={0} y={0} />
          <QrFinder x={QR_MODULES - QR_FINDER} y={0} />
          <QrFinder x={0} y={QR_MODULES - QR_FINDER} />
          {QR_CELLS.map(([x, y]) => (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="1"
              height="1"
              fill="var(--color-ink)"
            />
          ))}
        </g>
      </g>

      <text
        x="150"
        y="358"
        fill="#6b6b6b"
        fontSize="10"
        textAnchor="middle"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
      >
        _n3bI_nuYXeuBn9NJxmcXg
      </text>
      <text x="150" y="376" fill="#9a9a9a" fontSize="8.5" textAnchor="middle">
        Order 527610ab-65f9-4143-82e0-8c1c514ab8f8
      </text>

      <line
        x1="22"
        y1="392"
        x2="278"
        y2="392"
        stroke="#ececec"
        strokeDasharray="3 3"
      />
      <text x="150" y="408" fill="#9a9a9a" fontSize="9" textAnchor="middle">
        Valid for one admission. Scannable at the door.
      </text>
    </svg>
  );
}

function TeamScanGraphic() {
  return (
    <svg
      className="wiwTeamScanSvg"
      viewBox="0 0 560 300"
      role="img"
      aria-label="A store owner sharing ticket-scanning access with two team members whose phones verify guests through WRHSE."
    >
      <rect width="560" height="300" rx="24" fill="var(--color-paper)" />
      <path
        d="M160 142h240"
        stroke="var(--color-line)"
        strokeWidth="3"
        strokeDasharray="8 8"
      />
      <path
        d="M386 132l18 10-18 10"
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <g transform="translate(34 48)">
        <rect width="126" height="190" rx="18" fill="var(--color-ink)" />
        <rect x="8" y="8" width="110" height="174" rx="12" fill="#f4efe7" />
        <circle cx="63" cy="55" r="24" fill="var(--color-accent)" />
        <circle cx="55" cy="51" r="4" fill="var(--color-paper)" />
        <circle cx="72" cy="51" r="4" fill="var(--color-paper)" />
        <path
          d="M49 64c8 8 20 8 28 0"
          fill="none"
          stroke="var(--color-paper)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <text
          x="63"
          y="112"
          textAnchor="middle"
          fill="var(--color-ink)"
          fontSize="13"
          fontWeight="800"
        >
          OWNER
        </text>
        <text x="63" y="132" textAnchor="middle" fill="#777" fontSize="10">
          My Team
        </text>
        <rect
          x="25"
          y="148"
          width="76"
          height="18"
          rx="9"
          fill="var(--color-accent)"
        />
        <text
          x="63"
          y="161"
          textAnchor="middle"
          fill="var(--color-paper)"
          fontSize="9"
          fontWeight="700"
        >
          ADD SCANNERS
        </text>
      </g>

      <g transform="translate(214 76)">
        <rect width="112" height="166" rx="17" fill="var(--color-ink)" />
        <rect x="7" y="7" width="98" height="152" rx="11" fill="#e9f0ed" />
        <rect
          x="24"
          y="28"
          width="64"
          height="64"
          rx="8"
          fill="var(--color-paper)"
          stroke="var(--color-accent)"
          strokeWidth="3"
        />
        <path
          d="M39 44h13v13H39zm21 0h13v13H60zM39 65h13v13H39zm21 0h13v13H60z"
          fill="var(--color-ink)"
        />
        <text
          x="56"
          y="116"
          textAnchor="middle"
          fill="var(--color-ink)"
          fontSize="11"
          fontWeight="800"
        >
          SCAN
        </text>
        <text x="56" y="133" textAnchor="middle" fill="#777" fontSize="9">
          Team member
        </text>
      </g>

      <g transform="translate(414 76)">
        <rect width="112" height="166" rx="17" fill="var(--color-ink)" />
        <rect x="7" y="7" width="98" height="152" rx="11" fill="#e9f0ed" />
        <circle cx="56" cy="58" r="28" fill="var(--color-accent)" />
        <path
          d="M42 58l9 9 19-21"
          fill="none"
          stroke="var(--color-paper)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text
          x="56"
          y="116"
          textAnchor="middle"
          fill="var(--color-ink)"
          fontSize="11"
          fontWeight="800"
        >
          VERIFIED
        </text>
        <text x="56" y="133" textAnchor="middle" fill="#777" fontSize="9">
          One ticket, one entry
        </text>
      </g>

      <text
        x="280"
        y="34"
        textAnchor="middle"
        fill="var(--color-ink)"
        fontSize="15"
        fontWeight="900"
      >
        A shared door team
      </text>
    </svg>
  );
}

// The receipt as generated by Cart.jsx, in the same order. Text is a
// little larger than true scale so it stays readable at 300px wide.
function ReceiptGraphic() {
  const qrSize = 80;
  const qrTop = 292;
  const grey = "#8a8a8a";

  return (
    <svg
      className="wiwTicketSvg"
      viewBox="0 0 300 420"
      role="img"
      aria-label="An example WRHSE receipt: the order details, items and total, and beneath them a collection block with a QR code and the collection code printed beside it."
    >
      <rect width="300" height="420" rx="10" fill="var(--color-paper)" />

      <text x="22" y="34" fill="#0a0a0a" fontSize="15" fontWeight="800">
        WRHSE Receipt
      </text>

      <text x="22" y="52" fill={grey} fontSize="7.5">
        Order: 527610ab-65f9-4143-82e0-8c1c514ab8f8
      </text>
      <text x="22" y="63" fill={grey} fontSize="7.5">
        Date: 9/6/2026, 1:37 PM
      </text>
      <text x="22" y="74" fill={grey} fontSize="7.5">
        Paid with: USDC
      </text>

      <text x="22" y="94" fill="#0a0a0a" fontSize="9.5" fontWeight="700">
        Billed to
      </text>
      <text x="22" y="107" fill={grey} fontSize="7.5">
        MIRVKI FOREVER
      </text>
      <text x="22" y="118" fill={grey} fontSize="7.5">
        12 Riverside Dr, Nairobi, Kenya
      </text>

      <text x="22" y="140" fill="#0a0a0a" fontSize="9.5" fontWeight="700">
        Items
      </text>
      <text x="22" y="154" fill="#3a3a3a" fontSize="7.5">
        2x Oversized Crew Neck
      </text>
      <text x="278" y="154" fill="#3a3a3a" fontSize="7.5" textAnchor="end">
        $90.00
      </text>
      <text x="22" y="166" fill="#3a3a3a" fontSize="7.5">
        1x Tailored shirt
      </text>
      <text x="278" y="166" fill="#3a3a3a" fontSize="7.5" textAnchor="end">
        $60.00
      </text>

      <line x1="22" y1="176" x2="278" y2="176" stroke="#ececec" />

      <text x="22" y="190" fill={grey} fontSize="7.5">
        Subtotal
      </text>
      <text x="278" y="190" fill={grey} fontSize="7.5" textAnchor="end">
        $150.00
      </text>
      <text x="22" y="202" fill={grey} fontSize="7.5">
        VAT (16%)
      </text>
      <text x="278" y="202" fill={grey} fontSize="7.5" textAnchor="end">
        $24.00
      </text>
      <text x="22" y="214" fill={grey} fontSize="7.5">
        Transaction fee (1.6%)
      </text>
      <text x="278" y="214" fill={grey} fontSize="7.5" textAnchor="end">
        $2.40
      </text>
      <text x="22" y="230" fill="#0a0a0a" fontSize="9.5" fontWeight="700">
        Total
      </text>
      <text
        x="278"
        y="230"
        fill="#0a0a0a"
        fontSize="9.5"
        fontWeight="700"
        textAnchor="end"
      >
        $176.40 USDC
      </text>

      <text x="22" y="250" fill="#b0b0b0" fontSize="6.5">
        Transaction signature: 4vJ2r9QpX7mLd3s8Kb1tYcNw6HfZ
      </text>
      <text x="22" y="260" fill="#b0b0b0" fontSize="6.5">
        https://solscan.io/tx/4vJ2r9QpX7mLd3s8Kb1tYcNw6HfZ
      </text>

      <text x="22" y="282" fill="#0a0a0a" fontSize="11" fontWeight="800">
        Collecting in person
      </text>
      <text x="22" y="294" fill={grey} fontSize="7.5">
        Show this to the seller when you pick your order up.
      </text>

      {/* Scaled to qrSize so the finder squares stay square. */}
      <g transform={`translate(22 ${qrTop + 8})`}>
        <g transform={`scale(${qrSize / QR_MODULES})`}>
          <QrFinder x={0} y={0} />
          <QrFinder x={QR_MODULES - QR_FINDER} y={0} />
          <QrFinder x={0} y={QR_MODULES - QR_FINDER} />
          {QR_CELLS.map(([x, y]) => (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="1"
              height="1"
              fill="var(--color-ink)"
            />
          ))}
        </g>
      </g>

      <text x={22 + qrSize + 14} y={qrTop + 42} fill={grey} fontSize="7.5">
        Collection code
      </text>
      <text
        x={22 + qrSize + 14}
        y={qrTop + 55}
        fill="#0a0a0a"
        fontSize="8"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
      >
        hQ7xK2mPz9Lv4Nc8
      </text>
    </svg>
  );
}

// A pinned store among other apps. Only its tile has a real logo and name.
const HOME_SLOTS = 12;
const PINNED_SLOT = 5;

function HomeScreenGraphic() {
  return (
    <Phone
      className="wiwPhone--home"
      label="A storefront pinned to a phone's home screen, beside the other apps"
    >
      <div className="wiwHomeGrid" aria-hidden="true">
        {Array.from({ length: HOME_SLOTS }, (_, i) =>
          i === PINNED_SLOT ? (
            <span key={i} className="wiwHomeCell wiwHomeCell--pinned">
              <span className="wiwHomeIcon">
                <TagGlyph className="wiwHomeGlyph" />
              </span>
              <span className="wiwHomeName">Habix</span>
            </span>
          ) : (
            <span key={i} className="wiwHomeCell">
              <span className="wiwHomeIcon" />
              <span className="wiwHomeLabel" />
            </span>
          ),
        )}
      </div>

      {/* The dock makes it read as a home screen. */}
      <div className="wiwHomeDock" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} className="wiwHomeIcon" />
        ))}
      </div>
    </Phone>
  );
}

// Matches the code: see lib/storeManifest.js and hooks/useAppManifest.js.
// Nothing is downloaded; the pin links to the live page.
const PIN_STEPS = [
  {
    title: "Open the store you want",
    body: "A public storefront you found on the marketplace, or a private one someone sent you a link to. Either works. A private store pins by its own link and stays as unlisted afterwards as it was before.",
  },
  {
    title: "Add it to your home screen",
    body: "On an iPhone that's the Share button, then Add to Home Screen. On Android the browser offers Install outright. There is no App Store listing to find and nothing to download. The button in the footer walks you through whichever one you're on.",
  },
  {
    title: "The icon is the store's own",
    body: "Its logo, its name, not WRHSE's. Pin three storefronts and you get three separate icons, because each store hands the browser its own app description rather than sharing the marketplace's.",
  },
  {
    title: "It opens straight into that store",
    body: "Full screen, no address bar, on the store's own shelves rather than the marketplace front page. The rest of WRHSE is still one tap away. The cart, checkout and every other store stay inside the same window.",
  },
];

// The admission flow, matching what the code does.
const DOOR_STEPS = [
  {
    title: "List the event",
    body: "Open a storefront in the Events area and add the ticket like any other listing. Mark where the sale has got to, whether early bird, advance, or sold out, and change it as the night fills up.",
  },
  {
    title: "Tickets mint themselves",
    body: "When someone pays, the tickets are created on the server, one per seat: an order for four produces four separate codes, not one pass counted four times. Nothing is issued from the buyer's browser, so a request can't ask for free admissions.",
  },
  {
    title: "The buyer gets a printable pass",
    body: "An A6 PDF, one page per seat, each with its own QR and the code printed underneath. They can screenshot it, print it, or forward a single page to whoever they're bringing.",
  },
  {
    title: "Your phone is the scanner",
    body: "Open Tickets in your dashboard and scan the QR with any camera. If the print is poor or the light is bad, type the code instead. The same check runs either way.",
  },
  {
    title: "One yes or no",
    body: "First scan admits and stamps who admitted it. A second scan of the same ticket is refused as already used, and a code you never issued comes back as unknown rather than being quietly waved through.",
  },
];

// Goods pickup: the code is created with the order, appears on the
// receipt and email, and POST /orders/collect/:code marks it collected.
// Cinema. Matches docs/CINEMA.md and the code: lib/cinema.ts (screening
// fields), lib/cinemaReservations.ts (held places), the door's screening
// selection and the cancellation panel. Keep in step.
const CINEMA_STEPS = [
  {
    title: "List each screening",
    body: "Choose Cinema in Store Setup, then add one listing per showing: the film, the auditorium, the venue address and time zone, when it starts and ends, when sales close, the admission window and the number of places. Times are read in the venue's own time zone, whatever the browser's.",
  },
  {
    title: "Places are held while someone pays",
    body: "It's general admission with a fixed capacity. When a buyer starts checkout their places are held, and the database refuses to hold or sell more than the room has, even when two buyers go for the last seat at once. Places held for a payment that never lands are given back.",
  },
  {
    title: "One screening per checkout",
    body: "A ticket order is for a single screening. Snacks and drinks are Food listings, bought in their own order with their own collection QR, so tickets are never held up waiting for popcorn.",
  },
  {
    title: "A purple and black pass for every seat",
    body: "An A5 PDF, one page per seat, each with its own QR and code and the film, time, screen and venue printed on it. Event tickets are red and black, so the door can tell the two apart.",
  },
  {
    title: "Choose the screening, then scan",
    body: "At the door, pick tonight's screening in Tickets and scan. A ticket for another screening is refused, and so is one outside the admission window. Each ticket admits once, and tickets from a refunded order stop working.",
  },
  {
    title: "If a screening is cancelled",
    body: "Before it starts and before anyone has been admitted, cancel it from the screening's edit screen. Sales and admission stop and every buyer is emailed. You refund from your own wallet and record the transaction, because WRHSE never holds anyone's money.",
  },
];

const COLLECT_STEPS = [
  {
    title: "Every order gets a collection code",
    body: "Created with the order itself, on the server, the moment the payment settles. One per order, with the same 128 bits of randomness as an event ticket because it does the same job.",
  },
  {
    title: "It's on the buyer's receipt",
    body: "The receipt PDF carries it as a QR, with the code printed beside it for a cracked screen or a scanner that won't focus. It's in the confirmation email too, so closing the tab doesn't lose it.",
  },
  {
    title: "Your phone is the counter",
    body: "Open Orders in your dashboard and scan. The order comes up with the buyer's name and what they bought, so you know what you're handing over before you hand it over.",
  },
  {
    title: "The scan is what marks it collected",
    body: 'First scan hands it over and stamps the moment. A second scan of the same order says it\'s already been collected and tells you exactly when. That settles "I never got it" on the spot rather than leaving it to be argued about later.',
  },
  {
    title: "No scan, no handover",
    body: "There's no button to mark an order collected by hand. The only way an order changes hands on WRHSE is a scan of the buyer's own code. The record can't be filled in after the fact by anyone.",
  },
];

// Public stores are reviewed and listed in area directories. Private
// stores are auto-approved, unlisted, and reachable by share link. Both
// use the same checkout.
const PUBLIC_STORE_POINTS = [
  {
    title: "Listed in marketplace areas",
    body: "A public store appears in Fashion, Merchandise, Accessories, Beauty, Food, Cinema or Events alongside every other approved storefront. Buyers browsing the marketplace can find it without a direct link.",
  },
  {
    title: "Reviewed before it goes live",
    body: "Because buyers pay merchants directly with no escrow to fall back on, every public store is vetted first. It stays invisible until that review clears. That is the only real protection a buyer has before money changes hands.",
  },
  {
    title: "The same checkout, the same fees",
    body: "Going public keeps the same checkout and 1.6% transaction fee on sales, plus a 150 USDC annual public store fee, paid when you apply to be listed and each year you stay listed. The fee covers the review for public listings; the difference is discoverability.",
  },
];

const PRIVATE_STORE_POINTS = [
  {
    title: "Only people with your link can see it",
    body: "A private store is never shown in any area directory and never appears in search. It's reachable exclusively via the unique link WRHSE generates for it. Share that link and whoever has it can browse and buy.",
  },
  {
    title: "No review queue",
    body: "Private stores are approved automatically and have no annual public store fee. There's no wait. Set up the profile, flip the toggle, and the link is live. Useful for a wholesale client list, a sample sale, or a soft launch before you're ready to go public.",
  },
  {
    title: "Switching to public starts a fresh review",
    body: "Moving a private store into the public marketplace deliberately resets its status to pending and routes it through the same vetting as any other new public store. A private approval doesn't carry over.",
  },
];

const ASSISTANT_POINTS = [
  {
    title: "It answers the buying questions",
    body: "How payment works, which wallets connect, where it ships, what happens if something arrives wrong.",
  },
  {
    title: "It finds listings",
    body: "Ask for something in the catalogue, such as a garment, a print, or a ticket, and it comes back with the listings, each one a tap from its page.",
  },
  {
    title: "No account needed",
    body: "It's there before you sign in or connect anything. Every question is answered on its own, with no history kept on either side.",
  },
];

// Matches merchantAssistant: answers come from the store's own records,
// never guesses or other stores' data.
const MERCHANT_ASSISTANT_POINTS = [
  {
    title: "It checks tickets and orders",
    body: "Scan a code or paste one in and it tells you whether it's been used or collected, and when. The answer comes straight from your store's own records, not a guess.",
  },
  {
    title: "It knows your numbers",
    body: '"How many orders today" or "tickets sold for <event>" get a real count back. Revenue too, filtered by today, yesterday, this week or this month.',
  },
  {
    title: "The same chat, a different mode",
    body: "There's nothing extra to install. Sign in with a registered storefront and the assistant on every page switches to yours automatically.",
  },
];

export {
  Phone,
  PIN_STEPS,
  DOOR_STEPS,
  CINEMA_STEPS,
  COLLECT_STEPS,
  PUBLIC_STORE_POINTS,
  PRIVATE_STORE_POINTS,
  ASSISTANT_POINTS,
  MERCHANT_ASSISTANT_POINTS,
  TagGlyph,
  CurrencyGraphic,
  DISCOVERY,
  WALLET_HANDOFF,
  TicketGraphic,
  TeamScanGraphic,
  ReceiptGraphic,
  HomeScreenGraphic,
};
