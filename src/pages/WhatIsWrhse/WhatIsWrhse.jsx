import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./WhatIsWrhse.scss";

// The five markets checkout will actually accept a delivery address in
// the same module the delivery step uses, so this page can't drift from
// what a buyer is really allowed to do. Anywhere else, the Pay button
// never enables (see Cart.jsx's countryEligible).
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
} from "../../lib/deliveryLocations";
import useDocumentMeta from "../../hooks/useDocumentMeta";

// Reveals run off IntersectionObserver rather than a scroll handler: one
// callback as an element crosses into view, nothing executing per frame of
// a scroll. Each observer disconnects after it fires, so scrolling the
// whole page doesn't leave a pile of live observers behind.
//
// Resolves straight to visible when IntersectionObserver is missing, so an
// old WebView shows a plain page instead of a permanently blank one.
// minWebViewVersion is 80, but a stubbed-out or hardened WebView is not
// worth a white screen over.
function useReveal(options = {}) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShown(true);
        observer.disconnect();
      },
      // Fires a little way in, so things animate as they arrive rather
      // than after they're already sitting mid-screen.
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12, ...options },
    );

    observer.observe(node);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return [ref, shown];
}

// `delay` staggers siblings. The motion itself is CSS, and the
// reduced-motion rule in the stylesheet flattens all of it for anyone who
// has asked their OS for that.
function Reveal({ children, className = "", delay = 0, as: Tag = "div" }) {
  const [ref, shown] = useReveal();
  return (
    <Tag
      ref={ref}
      className={`wiwReveal ${shown ? "isVisible" : ""} ${className}`.trim()}
      style={delay ? { "--wiw-delay": `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  );
}

// The app's own furniture redrawn at mock scale. Everything inside is HTML
// and CSS rather than screenshots: it stays sharp at any density, costs
// nothing to download on a slow connection, and can't quietly go stale the
// next time the real screens change.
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
    rate > 0 ? `1 USDC = ${rate.toFixed(6)} HBX` : "Rate set at checkout";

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

// Deliberately names the trades rather than saying "independent brands"
// and leaving everyone else to wonder whether they count. WRHSE was built
// for local fashion houses, labels, tailors, studios, artists, creatives,
// and event companies and small businesses. Copy that only talks about
// clothing drops quietly tells four of those groups they are in the wrong place.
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

// The three things worth knowing about paying from a phone. Kept as copy
// rather than prose in the section because each one answers a question a
// buyer actually asks when the connect sheet says "Open in Phantom"
// instead of "Connect": why it says that even with Phantom installed, why
// it's a hand-off rather than a redirect, and what they'll find on the far
// side.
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

// A decorative stand-in for a real QR, not an encodable one. It exists to
// make the ticket read as a ticket at a glance. Deterministic (seeded, not
// Math.random) so it stays identical across renders and between server and
// client, and so the finder squares in three corners land where a scanner
// would expect them.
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

// One finder square: outer ring + solid centre, the shape every QR has in
// three of its corners.
function QrFinder({ x, y }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="7" height="7" fill="#111" />
      <rect x="1" y="1" width="5" height="5" fill="#fff" />
      <rect x="2" y="2" width="3" height="3" fill="#111" />
    </g>
  );
}

// The buyer's admission PDF, drawn rather than screenshotted so it stays
// crisp, themeable and weightless. Mirrors what Cart.jsx's
// handleDownloadTickets actually produces: black ADMIT ONE header, event
// title, "Ticket n of m", buyer name, purchase date, the QR, then the code
// and order id in monospace beneath it.
function TicketGraphic() {
  return (
    <svg
      className="wiwTicketSvg"
      viewBox="0 0 300 420"
      role="img"
      aria-label="An example WRHSE admission ticket: a black ADMIT ONE header above the event name, the ticket holder, a QR code, and the ticket code printed underneath."
    >
      <rect width="300" height="420" rx="10" fill="#fff" />

      {/* Header */}
      <path
        d="M0 10a10 10 0 0 1 10-10h280a10 10 0 0 1 10 10v46H0z"
        fill="#0a0a0a"
      />
      <text
        x="22"
        y="36"
        fill="#fff"
        fontSize="19"
        fontWeight="800"
        letterSpacing="0.5"
      >
        WRHSE
      </text>
      <text
        x="278"
        y="34"
        fill="#fff"
        fontSize="10.5"
        fontWeight="700"
        textAnchor="end"
      >
        ADMIT ONE
      </text>

      {/* Event + holder */}
      <text x="22" y="92" fill="#0a0a0a" fontSize="15" fontWeight="800">
        Habix WRHSE Giveaway
      </text>
      <text x="22" y="119" fill="#8a8a8a" fontSize="10.5">
        Ticket 1 of 1
      </text>
      <text x="22" y="136" fill="#8a8a8a" fontSize="10.5">
        MIRVKI FOREVER
      </text>
      <text x="22" y="153" fill="#8a8a8a" fontSize="10.5">
        9/6/2026, 1:37 PM
      </text>

      {/* QR code, 25 modules at 6px, centred */}
      <g transform="translate(75 176)">
        <rect x="-6" y="-6" width="162" height="162" fill="#fff" />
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
              fill="#111"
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

// The buyer's receipt, drawn for the same reasons as the ticket above.
// Mirrors what Cart.jsx's handleDownloadReceipt actually produces, in the
// same order: order id, date and payment method; who it's billed to; the
// items; subtotal, VAT, fee and total; the Solana signature; then the
// collection block: heading, one line of instruction, the QR, and the
// code printed beside it.
//
// The type runs a little larger than true A4 scale. At 300px wide, a
// faithful 10pt line would render around five pixels and be decoration
// rather than information, and the point of drawing this at all is that
// it can be read.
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
      <rect width="300" height="420" rx="10" fill="#fff" />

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

      {/* 25 modules scaled to fill qrSize, so the finder squares stay
          square whatever qrSize is set to. */}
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
              fill="#111"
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

// A pinned storefront sitting among the phone's other apps. The whole
// point of the drawing is the one tile that isn't a grey placeholder: it
// carries the store's own logo and name, which is what makes a pin read as
// that store rather than as a bookmark to a marketplace.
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

      {/* The dock. Only there so the screen reads as a home screen rather
          than a grid of squares on a dark rectangle. A phone with nothing
          along the bottom edge doesn't look like anyone's. */}
      <div className="wiwHomeDock" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} className="wiwHomeIcon" />
        ))}
      </div>
    </Phone>
  );
}

// What actually happens, in the order it happens. Each step is held to
// something the code does: the manifest swap is src/lib/storeManifest.js
// and hooks/useAppManifest.js, and the "no download" claim is only true
// because the pin is a link to the live page rather than a copy of it.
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

// The admission path end to end. Written from what the code actually does
// (see the section's comment below) so it can be checked against the app
// rather than believed.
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

// The goods equivalent of DOOR_STEPS, and equally checkable: the code is
// minted with the Order row (order.controller.js's create), it rides on
// the receipt PDF and the confirmation email, the stall scans it from the
// Orders tab, and POST /orders/collect/:code is what flips the status.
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

// Public vs private store copy. Mirrors exactly what store.controller.js
// and StoreProfileForm.jsx implement: isPublic=true goes through the vetting
// queue and appears in area directories; isPublic=false is auto-approved,
// never listed, and reachable only via the shareToken URL. Both live
// permanently on the same checkout infrastructure. The distinction is
// purely about who can discover the storefront.
const PUBLIC_STORE_POINTS = [
  {
    title: "Listed in marketplace areas",
    body: "A public store appears in Fashion, Merchandise, Accessories or Events alongside every other approved storefront. Buyers browsing the marketplace can find it without a direct link.",
  },
  {
    title: "Reviewed before it goes live",
    body: "Because buyers pay merchants directly with no escrow to fall back on, every public store is vetted first. It stays invisible until that review clears. That is the only real protection a buyer has before money changes hands.",
  },
  {
    title: "The same checkout, the same fees",
    body: "Going public keeps the same checkout and 1.6% transaction fee on sales, plus a one time 15 USDC public store submission fee when you apply to be listed. The fee covers the review for public listings; the difference is discoverability.",
  },
];

const PRIVATE_STORE_POINTS = [
  {
    title: "Only people with your link can see it",
    body: "A private store is never shown in any area directory and never appears in search. It's reachable exclusively via the unique link WRHSE generates for it. Share that link and whoever has it can browse and buy.",
  },
  {
    title: "No review queue",
    body: "Private stores are approved automatically and have no 15 USDC public submission fee. There's no wait. Set up the profile, flip the toggle, and the link is live. Useful for a wholesale client list, a sample sale, or a soft launch before you're ready to go public.",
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

// Mirrors merchantAssistant.js exactly: a code lookup answers from that
// ticket/order's own row (describeTicket/describeOrder), and a count
// question is a real Prisma aggregate scoped to the asking store. It is
// never a guess and never another store's numbers.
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

function WhatIsWrhse() {
  // The chat only starts playing once it's actually on screen. Otherwise
  // the whole exchange runs while it's still two sections below the fold
  // and there's nothing left to watch by the time you reach it.
  const [chatRef, chatShown] = useReveal({ threshold: 0.3 });
  // The merchant conversation gets its own observer so it plays on its
  // own arrival rather than replaying (or missing) the buyer one's cue.
  const [merchantChatRef, merchantChatShown] = useReveal({ threshold: 0.3 });

  useDocumentMeta({
    title: "What is WRHSE",
    description:
      "WRHSE is an AI powered Web3 marketplace built by Habix Group. Pop up a private or public storefront across Fashion, Merchandise, Accessories and Events. Buyers pay in USDC or $HBX from their own Solana wallet.",
    path: "/what-is-wrhse",
  });

  const countries = SUPPORTED_COUNTRIES.map(getCountryName);
  const usdcToHbxRate = Number(import.meta.env.VITE_USDC_TO_HBX_RATE);

  return (
    <div className="whatIsWrhse">
      {/* ------------------------------------------------------------ Hero */}
      <section className="wiwHero">
        <div className="wiwHeroInner">
          <Reveal className="wiwEyebrow" delay={0}>
            <TagGlyph className="wiwEyebrowIcon" />
            <span>What is WRHSE</span>
          </Reveal>

          <h1 className="wiwHeroTitle">
            <Reveal as="span" className="wiwLine" delay={80}>
              Buy direct from
            </Reveal>
            <Reveal as="span" className="wiwLine wiwLine--accent" delay={180}>
              the people behind it.
            </Reveal>
          </h1>

          <Reveal className="wiwHeroLead" delay={300}>
            <p>
              WRHSE is an AI powered Web3 marketplace built and designed by
              Habix Group. Anyone can pop up a private or public storefront and
              sell across areas such as Fashion, Merchandise, Accessories and
              Events. Buyers pay in $USDC (or $HBX) directly from their own
              Solana wallet, and the money goes to the people who made or ran
              the thing, not to anyone in between.
            </p>
          </Reveal>

          <Reveal className="wiwHeroActions" delay={420}>
            <Link to="/" className="wiwBtn wiwBtn--primary">
              Browse the marketplace
            </Link>
            <a href="#how" className="wiwBtn wiwBtn--ghost">
              How it works
            </a>
          </Reveal>
        </div>

        <Reveal className="wiwHeroStage" delay={200}>
          <Phone
            className="wiwPhone--hero"
            label="The WRHSE app showing a product from an independent store"
          >
            <div className="wiwMockTop">
              <span className="wiwMockFlag" aria-hidden="true" />
              <span className="wiwMockWordmark">WRHSE</span>
              <span className="wiwMockBurger" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </div>
            <div className="wiwMockHero" aria-hidden="true">
              <span className="wiwMockBadge">New Season</span>
            </div>
            <div className="wiwMockBody">
              <strong>Oversized Crew Neck</strong>
              <em>Sold by URBAN REVOLT</em>
            </div>
            <div className="wiwMockBar">
              <span className="wiwMockQty" aria-hidden="true">
                <i>&minus;</i>
                <b>1</b>
                <i>+</i>
              </span>
              <span className="wiwMockCta">Add to cart</span>
            </div>
            {/* One garment, one ticket. The mock is the fastest read on the
                page, so an all-clothing one says "fashion marketplace"
                before the copy gets a chance to say otherwise. */}
            <div className="wiwMockCards" aria-hidden="true">
              <div
                className="wiwMockCard wiwFloat"
                style={{ "--wiw-float": "0s" }}
              >
                <span className="wiwMockThumb" />
                <div>
                  <strong>Tailored shirt</strong>
                  <em>Made to order</em>
                </div>
              </div>
              <div
                className="wiwMockCard wiwFloat"
                style={{ "--wiw-float": "1.4s" }}
              >
                <span className="wiwMockThumb wiwMockThumb--alt" />
                <div>
                  <strong>Live session · ticket</strong>
                  <em>Early bird</em>
                </div>
              </div>
            </div>
          </Phone>
        </Reveal>

        <div className="wiwScrollHint" aria-hidden="true">
          <span />
        </div>
      </section>

      {/* ------------------------------------------------------- Discovery */}
      <section className="wiwSection wiwSection--discover">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">The marketplace</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            One floor, <span>every kind of business.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              It&apos;s split into areas: Fashion, Merchandise, Accessories and
              Events. Each holds the storefronts trading in it, and each
              storefront is run by whoever is actually behind the work.
            </p>
          </Reveal>
        </div>

        <div className="wiwFeatureGrid">
          {DISCOVERY.map((card, i) => (
            <Reveal key={card.title} className="wiwCard" delay={i * 90}>
              <h3>{card.title}</h3>
              <p>{card.body}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------- Solana */}
      <section className="wiwSection wiwSection--solana" id="how">
        <div className="wiwSolanaGrid">
          <div className="wiwSectionHead wiwSectionHead--left">
            <Reveal className="wiwKicker">On Solana</Reveal>
            <Reveal as="h2" className="wiwTitle" delay={80}>
              Your wallet, <span>your money.</span>
            </Reveal>
            <Reveal className="wiwLead" delay={160}>
              <p>
                Checkout is a transfer you sign yourself. Connect Phantom or
                Solflare on the web, or your Mobile Wallet on Android, approve
                the payment, and it settles on Solana devnet in a couple of
                seconds.
              </p>
            </Reveal>
            <Reveal className="wiwLead" delay={220}>
              <p>
                WRHSE never sees a card number, because there isn't one, and it
                never holds your keys. Every order links out to its transaction
                on Solscan, so the receipt isn't something you have to take our
                word for.
              </p>
            </Reveal>

            <Reveal className="wiwWalletRow" delay={300}>
              <span className="wiwWalletChip">Phantom</span>
              <span className="wiwWalletChip">Solflare</span>
              <span className="wiwWalletChip">Mobile Wallet</span>
            </Reveal>
          </div>

          <Reveal className="wiwFlow" delay={120}>
            <ol className="wiwFlowList">
              <li className="wiwFlowStep">
                <span className="wiwFlowDot" aria-hidden="true" />
                <div>
                  <strong>Connect</strong>
                  <p>Your wallet is the account. Nothing to top up first.</p>
                </div>
              </li>
              <li className="wiwFlowStep">
                <span className="wiwFlowDot" aria-hidden="true" />
                <div>
                  <strong>Fill your cart</strong>
                  <p>
                    Add from as many storefronts as you like, then check out
                    once.
                  </p>
                </div>
              </li>
              <li className="wiwFlowStep">
                <span className="wiwFlowDot" aria-hidden="true" />
                <div>
                  <strong>Pay in USDC</strong>
                  <p>
                    Or $HBX. You approve the exact amount in your own wallet.
                    nothing is charged to you afterwards.
                  </p>
                </div>
              </li>
              <li className="wiwFlowStep">
                <span className="wiwFlowDot" aria-hidden="true" />
                <div>
                  <strong>Download your receipt</strong>
                  <p>
                    A PDF with the order, the items, VAT and the total, plus the
                    Solana transaction signature that paid for it, with its
                    Solscan link. Proof of payment you can hand to an accountant
                    or an auditor and have them verify on chain themselves. It
                    also carries the QR you show to collect the order, so keep
                    it.
                  </p>
                </div>
              </li>
              <li className="wiwFlowStep">
                <span className="wiwFlowDot" aria-hidden="true" />
                <div>
                  <strong>They take it from there</strong>
                  <p>
                    Your details go to the storefront you bought from, to ship
                    it, fit it, or put you on the door. Collecting in person?
                    They scan the QR on your receipt as they hand it over, and
                    that&apos;s what closes the order.
                  </p>
                </div>
              </li>
              <span className="wiwFlowLine" aria-hidden="true" />
            </ol>
          </Reveal>
        </div>

        {/* The mobile hand-off. It earns its own block because it's the
            one part of checkout that looks different on a phone, and
            "Open in Phantom" is easy to read as being sent off somewhere
            else. The point is the opposite: the page comes with you.
            Both mocks are HTML and CSS like the rest of the page, so
            neither can go stale against a wallet release the way a
            screenshot of Phantom would. */}
        <div className="wiwHandoff">
          <div className="wiwSectionHead">
            <Reveal className="wiwKicker">On a phone</Reveal>
            <Reveal as="h3" className="wiwTitle wiwTitle--sub" delay={80}>
              The wallet opens WRHSE, <span>not the other way round.</span>
            </Reveal>
            <Reveal className="wiwLead" delay={140}>
              <p>
                Tapping <strong>Open in Phantom</strong> or{" "}
                <strong>Open in Solflare</strong> follows that wallet&apos;s
                deep link. A universal link hands the app the exact WRHSE page
                you&apos;re on, and reopens it inside the wallet&apos;s own
                browser. There the wallet is present, so connecting, approving
                and confirming all happen in one place: you finish the purchase
                inside Phantom or Solflare and never bounce back out to a
                browser tab that has lost your session.
              </p>
            </Reveal>
          </div>

          <Reveal className="wiwHandoffStage" delay={120}>
            <Phone
              className="wiwHandoffPhone"
              label="WRHSE's connect sheet in a phone browser, offering Open in Phantom and Open in Solflare"
            >
              <div className="wiwMockTop" aria-hidden="true">
                <span className="wiwMockFlag" />
                <span className="wiwMockWordmark">WRHSE</span>
                <span className="wiwMockBurger">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
              {/* The same cart in both phones. That it is identical
                  either side of the link is the whole point of the
                  diagram, so it gets drawn rather than described. */}
              <div className="wiwHandoffCart" aria-hidden="true">
                <span className="wiwHandoffCartTitle">
                  Your cart &middot; 2 items
                </span>
                <span className="wiwHandoffItem">
                  <i className="wiwMockThumb" />
                  <span className="wiwHandoffItemText">
                    <b>Oversized Crew Neck</b>
                    <em>URBAN REVOLT</em>
                  </span>
                  <u>64.00</u>
                </span>
                <span className="wiwHandoffItem">
                  <i className="wiwMockThumb wiwMockThumb--alt" />
                  <span className="wiwHandoffItemText">
                    <b>Live session &middot; ticket</b>
                    <em>Early bird</em>
                  </span>
                  <u>64.40</u>
                </span>
              </div>
              <div className="wiwHandoffSheet" aria-hidden="true">
                <span className="wiwHandoffSheetTitle">Connect a wallet</span>
                <span className="wiwHandoffWallet">
                  <i className="wiwHandoffMark wiwHandoffMark--phantom" />
                  <em>Phantom</em>
                  <b>Open in Phantom</b>
                </span>
                <span className="wiwHandoffWallet">
                  <i className="wiwHandoffMark wiwHandoffMark--solflare" />
                  <em>Solflare</em>
                  <b>Open in Solflare</b>
                </span>
              </div>
            </Phone>

            <div className="wiwHandoffLink" aria-hidden="true">
              <span className="wiwHandoffRail">
                <svg
                  className="wiwHandoffArrow"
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
              <code className="wiwHandoffUrl">
                phantom.app/ul/browse/www.wrhse.top&hellip;
              </code>
              <span className="wiwHandoffLinkNote">the deep link</span>
            </div>

            <Phone
              className="wiwHandoffPhone"
              label="The same WRHSE checkout reopened inside Phantom's own browser, with the transfer ready to approve"
            >
              <div className="wiwHandoffChrome" aria-hidden="true">
                <i className="wiwHandoffMark wiwHandoffMark--phantom" />
                <span>www.wrhse.top</span>
              </div>
              <div className="wiwMockTop" aria-hidden="true">
                <span className="wiwMockFlag" />
                <span className="wiwMockWordmark">WRHSE</span>
                <span className="wiwMockBurger">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
              <div className="wiwHandoffCart" aria-hidden="true">
                <span className="wiwHandoffCartTitle">
                  Your cart &middot; 2 items
                </span>
                <span className="wiwHandoffItem">
                  <i className="wiwMockThumb" />
                  <span className="wiwHandoffItemText">
                    <b>Oversized Crew Neck</b>
                    <em>URBAN REVOLT</em>
                  </span>
                  <u>64.00</u>
                </span>
                <span className="wiwHandoffItem">
                  <i className="wiwMockThumb wiwMockThumb--alt" />
                  <span className="wiwHandoffItemText">
                    <b>Live session &middot; ticket</b>
                    <em>Early bird</em>
                  </span>
                  <u>64.40</u>
                </span>
              </div>
              <div className="wiwHandoffPay" aria-hidden="true">
                <span className="wiwHandoffPayKicker">Approve transfer</span>
                <strong className="wiwHandoffPayAmount">128.40 USDC</strong>
                <span className="wiwHandoffPayRow">
                  <em>From</em>
                  <i>7xKq&hellip;9Fd2</i>
                </span>
                <span className="wiwHandoffPayRow">
                  <em>Network</em>
                  <i>Solana devnet</i>
                </span>
                <span className="wiwHandoffPayRow">
                  <em>Network fee</em>
                  <i>&asymp; $0.001</i>
                </span>
                <span className="wiwHandoffApprove">Approve</span>
              </div>
            </Phone>
          </Reveal>

          <div className="wiwHandoffPoints">
            {WALLET_HANDOFF.map((point, i) => (
              <Reveal key={point.title} className="wiwPoint" delay={i * 90}>
                <h3>{point.title}</h3>
                <p>{point.body}</p>
              </Reveal>
            ))}
          </div>

          <Reveal className="wiwLead wiwHandoffTail" delay={200}>
            <p>
              On the Android app there is no browser to hand off from, so it
              uses the Mobile Wallet Adapter instead: tapping connect brings up
              Android&apos;s own picker of the wallets on your phone, and the
              same approval screen comes from whichever one you choose.
            </p>
          </Reveal>
        </div>

        <Reveal className="wiwNote" delay={200}>
          <p>
            WRHSE ships to {countries.slice(0, -1).join(", ")} and{" "}
            {countries[countries.length - 1]}. Checkout only opens for a
            delivery address in one of them, rather than taking an order that
            can&apos;t be fulfilled.
          </p>
        </Reveal>
      </section>

      {/* --------------------------------------------------------- Payments */}
      <section className="wiwSection wiwSection--payments">
        <div className="wiwPaymentsGrid">
          <div className="wiwSectionHead wiwSectionHead--left">
            <Reveal className="wiwKicker">Two ways to pay</Reveal>
            <Reveal as="h2" className="wiwTitle" delay={80}>
              Choose your <span>currency.</span>
            </Reveal>
            <Reveal className="wiwLead" delay={160}>
              <p>
                Pay in USDC, the stablecoin that keeps the checkout total
                steady, or use $HBX, our platform token. Both payments are
                approved from your own Solana wallet and settle on the same
                network.
              </p>
            </Reveal>
            <Reveal className="wiwPaymentOptions" delay={240}>
              <div className="wiwPaymentOption">
                <strong>USDC</strong>
                <span>Stablecoin pricing</span>
              </div>
              <div className="wiwPaymentOption wiwPaymentOption--hbx">
                <strong>$HBX</strong>
                <span>WRHSE platform token</span>
              </div>
            </Reveal>
          </div>

          <Reveal className="wiwCurrencyStage" delay={120}>
            <CurrencyGraphic rate={usdcToHbxRate} />
          </Reveal>
        </div>

        <Reveal className="wiwPaymentNote" delay={320}>
          <p>
            Conversion rate:{" "}
            <strong>
              1 USDC ={" "}
              {usdcToHbxRate > 0
                ? usdcToHbxRate.toFixed(6)
                : "the store's configured rate"}{" "}
              HBX
            </strong>
            . The live rate is applied at checkout, and the wallet shows the
            exact amount before you approve the transfer.
          </p>
        </Reveal>
      </section>

      {/* ------------------------------------------------------- Assistant */}
      <section className="wiwSection wiwSection--assistant">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker wiwKicker--assistant">
            <TagGlyph className="wiwEyebrowIcon" />
            The assistant
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Ask before <span>you buy.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              There&apos;s an assistant on every screen. Ask it how payment
              works, where a storefront ships to, or what happens if an order
              arrives wrong, and it answers straight. It can also hand you the
              listings it found.
            </p>
          </Reveal>
        </div>

        <div className="wiwAssistantStage" ref={chatRef}>
          <Reveal className="wiwAssistantPanel">
            <div className={`wiwChat ${chatShown ? "isPlaying" : ""}`}>
              <div className="wiwChatHead">
                <span className="wiwChatName">WRHSE Assistant</span>
              </div>

              <div
                className="wiwBubble wiwBubble--you wiwChatStep"
                style={{ "--wiw-step": "0.15s" }}
              >
                how do I pay?
              </div>
              <div
                className="wiwBubble wiwChatStep"
                style={{ "--wiw-step": "0.7s" }}
              >
                In USDC from your own Solana wallet. You approve the transfer
                yourself. $HBX works too.
              </div>
              <div
                className="wiwBubble wiwBubble--you wiwChatStep"
                style={{ "--wiw-step": "1.35s" }}
              >
                where do you deliver?
              </div>
              <div
                className="wiwBubble wiwChatStep"
                style={{ "--wiw-step": "1.95s" }}
              >
                Kenya, Nigeria, South Africa, the UAE and the US. Each
                storefront sets its own range within that.
                <span className="wiwBubbleBtn">Browse storefronts &#8594;</span>
              </div>

              <div className="wiwAskBar" aria-hidden="true">
                <span>Ask a question&hellip;</span>
                <i />
              </div>
            </div>
          </Reveal>

          <div className="wiwAssistantPoints">
            {ASSISTANT_POINTS.map((point, i) => (
              <Reveal key={point.title} className="wiwPoint" delay={i * 90}>
                <h3>{point.title}</h3>
                <p>{point.body}</p>
              </Reveal>
            ))}
          </div>
        </div>

        <div className="wiwAssistantSecond">
          <div className="wiwSectionHead">
            <Reveal className="wiwKicker wiwKicker--assistant">
              <TagGlyph className="wiwEyebrowIcon" />
              For your storefront
            </Reveal>
            <Reveal as="h3" className="wiwTitle wiwTitle--sub" delay={80}>
              It knows <span>your orders and tickets, too.</span>
            </Reveal>
            <Reveal className="wiwLead" delay={160}>
              <p>
                Sign in as a seller and the same chat switches modes. Scan or
                paste a code and it tells you, from your own data, whether
                it&apos;s been used or collected. You can also ask it for the
                numbers.
              </p>
            </Reveal>
          </div>

          <div className="wiwAssistantStage" ref={merchantChatRef}>
            <Reveal className="wiwAssistantPanel">
              <div
                className={`wiwChat ${merchantChatShown ? "isPlaying" : ""}`}
              >
                <div className="wiwChatHead">
                  <span className="wiwChatName">WRHSE Assistant</span>
                </div>

                <div
                  className="wiwBubble wiwBubble--you wiwChatStep"
                  style={{ "--wiw-step": "0.15s" }}
                >
                  has ticket rK4pQmZ1tYcNw6HfZLb2A been used?
                </div>
                <div
                  className="wiwBubble wiwChatStep"
                  style={{ "--wiw-step": "0.7s" }}
                >
                  No. The ticket for &quot;Habix WRHSE Giveaway&quot;
                  hasn&apos;t been used yet. It&apos;s still valid.
                </div>
                <div
                  className="wiwBubble wiwBubble--you wiwChatStep"
                  style={{ "--wiw-step": "1.35s" }}
                >
                  how many orders today
                </div>
                <div
                  className="wiwBubble wiwChatStep"
                  style={{ "--wiw-step": "1.95s" }}
                >
                  You&apos;ve made $612.40 across 14 orders today.
                </div>

                <div className="wiwAskBar" aria-hidden="true">
                  <span>Ask about your store&hellip;</span>
                  <i />
                </div>
              </div>
            </Reveal>

            <div className="wiwAssistantPoints">
              {MERCHANT_ASSISTANT_POINTS.map((point, i) => (
                <Reveal key={point.title} className="wiwPoint" delay={i * 90}>
                  <h3>{point.title}</h3>
                  <p>{point.body}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- Sellers */}
      <section className="wiwSection wiwSection--sellers">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Selling on WRHSE</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Set up your <span>storefront.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              Whether you run a label, a workshop, a studio or an events
              company: create a storefront, list what you sell, and take payment
              straight to your own wallet. Orders arrive in your dashboard with
              the buyer&apos;s details and the transaction that paid for them,
              and you close each one by scanning the QR on their receipt as you
              hand it over.
            </p>
          </Reveal>
          <Reveal className="wiwSellerActions" delay={240}>
            <Link to="/signup" className="wiwBtn wiwBtn--primary">
              Open a storefront
            </Link>
          </Reveal>
        </div>
      </section>

      {/* -------------------------------------------------- Store visibility */}
      {/* isPublic and shareToken are the two fields that drive this in the
          stack. store.controller.js's setMe: isPublic=false auto-approves
          and generates shareToken; isPublic=true starts a PENDING review
          and the store is hidden until APPROVED. findPrivate uses shareToken
          for direct-link access; the public find/findOne both require
          isPublic=true to return a row. Keep copy in step with that logic. */}
      <section className="wiwSection wiwSection--storeVisibility">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Store visibility</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Public listing or <span>private link.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              Every storefront on WRHSE is either public or private. The choice
              is a single toggle in your store profile, and it controls whether
              the marketplace can surface your store to strangers or whether
              only the people you hand a link to can find it at all.
            </p>
          </Reveal>
        </div>

        <div className="wiwStoreVisGrid">
          <div className="wiwStoreVisSide">
            <Reveal className="wiwStoreVisLabel" delay={80}>
              Public store
            </Reveal>
            <div className="wiwFeatureGrid wiwFeatureGrid--vis">
              {PUBLIC_STORE_POINTS.map((card, i) => (
                <Reveal
                  key={card.title}
                  className="wiwCard"
                  delay={100 + i * 90}
                >
                  <h3>{card.title}</h3>
                  <p>{card.body}</p>
                </Reveal>
              ))}
            </div>
          </div>

          <div className="wiwStoreVisDivider" aria-hidden="true" />

          <div className="wiwStoreVisSide">
            <Reveal
              className="wiwStoreVisLabel wiwStoreVisLabel--private"
              delay={80}
            >
              Private store
            </Reveal>
            <div className="wiwFeatureGrid wiwFeatureGrid--vis">
              {PRIVATE_STORE_POINTS.map((card, i) => (
                <Reveal
                  key={card.title}
                  className="wiwCard"
                  delay={100 + i * 90}
                >
                  <h3>{card.title}</h3>
                  <p>{card.body}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </div>

        <Reveal className="wiwNote" delay={360}>
          <p>
            The toggle is in your store profile under{" "}
            <strong>Store visibility</strong>. Public stores default to private
            while the review is in progress. They become visible the moment the
            review clears, without any further action from you.
          </p>
        </Reveal>
      </section>

      {/* ------------------------------------------------- Pin to home screen */}
      {/* The claim that the icon opens the STORE is only true because
          Store.jsx swaps <link rel="manifest"> for a per-store one. See
          src/lib/storeManifest.js. With the site manifest in force, every
          pin would open "/" instead, whatever page it was added from,
          which is what both Safari and Chrome do with start_url. If that
          swap is ever removed, this section becomes a lie. */}
      <section className="wiwSection wiwSection--pin">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">On your home screen</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Pin a store, <span>skip the app store.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              A storefront you come back to doesn&apos;t have to be a bookmark
              you go hunting for. Add it to your home screen and it sits there
              like any other app. It uses the store&apos;s own logo and the
              store&apos;s own name, then opens straight into that store&apos;s
              shelves. Nothing to download, nothing to update, and no listing to
              wait for anyone&apos;s approval.
            </p>
          </Reveal>
        </div>

        <div className="wiwDoorGrid">
          <Reveal className="wiwTicketFigure" delay={200}>
            <HomeScreenGraphic />
            <span className="wiwTicketCaption">
              A pinned storefront, sitting with everything else on the phone.
            </span>
          </Reveal>

          <ol className="wiwDoorSteps">
            {PIN_STEPS.map((step, i) => (
              <Reveal
                as="li"
                key={step.title}
                className="wiwDoorStep"
                delay={220 + i * 70}
              >
                <span className="wiwDoorNum" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>

        {/* The merchant reading of the same feature, which is the one that
            isn't obvious from the buyer-facing steps above. */}
        <Reveal className="wiwNote" delay={520}>
          <p>
            For a merchant this is the closest thing to having your own app,
            without being one: no review queue, no store listing, no build to
            ship every time you change something. A customer who pins your
            storefront is pinning the live page. The moment you add a product or
            close the pop up, that&apos;s what their icon opens.
          </p>
        </Reveal>
      </section>

      {/* -------------------------------------------------------------- Fees */}
      {/* The numbers here are the two GLOBAL rates mirrored in Cart.jsx
          (TRANSACTION_FEE_RATE and VAT_RATE). If either moves, this copy
          has to move with it. It is the public promise the checkout
          breakdown is then read against. */}
      <section className="wiwSection wiwSection--fees">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Transaction fees</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            We keep 1.6. <span>You keep 98.4.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              WRHSE charges a flat 1.6% transaction fee on every sale. Public
              store submissions also carry a one time 15 USDC application fee
              for the review of public listings. Private stores have no
              submission fee, and there is no monthly subscription, commission
              band that climbs as you sell more, or charge for leaving a
              storefront open. Sell nothing in a month and you are charged
              nothing.
            </p>
          </Reveal>
        </div>

        <div className="wiwFeeSplit">
          <Reveal className="wiwFeeCard wiwFeeCard--you" delay={220}>
            <span className="wiwFeeNum">98.4%</span>
            <h3>Goes to the store</h3>
            <p>
              Paid straight to your own Solana wallet as the transaction
              confirms. It doesn&apos;t sit in a WRHSE account waiting on a
              payout run, because WRHSE never holds it.
            </p>
          </Reveal>
          <Reveal className="wiwFeeCard wiwFeeCard--us" delay={300}>
            <span className="wiwFeeNum">1.6%</span>
            <h3>Goes to WRHSE</h3>
            <p>
              What keeps the marketplace running: the storefronts, the checkout,
              the order dashboard and the support behind them.
            </p>
          </Reveal>
        </div>

        {/* VAT is the thing sellers most often read as a second platform
            cut, so it's stated plainly rather than left to the checkout
            breakdown to explain. */}
        <Reveal className="wiwFeeNote" delay={360}>
          <p>
            VAT of 16% is shown as its own line at checkout and is collected on
            top of the item price. It is remitted to the tax authority, not to
            WRHSE. It is not part of the 1.6%, and it never comes out of your
            98.4%.
          </p>
        </Reveal>
      </section>

      {/* ------------------------------------------------------- Events / door */}
      {/* Every claim below is a real property of the ticket path, not
          marketing: codes are 128-bit (lib/tickets.js), one Ticket row is
          minted per seat when the order is recorded, the PDF is one A6 page
          per seat (Cart.jsx), and the door is TicketsList.jsx calling
          POST /tickets/:code/redeem. Keep them in step. */}
      <section className="wiwSection wiwSection--door">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Events &amp; admission</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Throwing a small party? <span>Skip the door hardware.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              Throwing a small party and don&apos;t want the hassle of expensive
              admitting infrastructure? Even for big ones, this has you covered.
              No turnstiles, no scanner rental, no separate ticketing vendor and
              no per ticket booking fee on top of what you charge. The door is
              whichever phone you happen to be holding.
            </p>
          </Reveal>

          {/* Called out on its own rather than buried in the paragraph
              above. Listening parties are a near-perfect fit for exactly
              what this section is selling (one room, one door, a guest
              list that's just whoever bought a ticket), and it's worth
              saying that plainly rather than leaving it implied. */}
          <Reveal className="wiwDoorHighlight" delay={220}>
            <strong>Running a listening party?</strong> This is built for it: a
            small room, one door, and a guest list that&apos;s just whoever
            bought a ticket. Sell the tickets, scan them in, press play.
          </Reveal>
        </div>

        <div className="wiwDoorGrid">
          {/* Sticky on desktop so the ticket stays in view while the steps
              scroll past it. It is the thing all five steps are about. */}
          <Reveal className="wiwTicketFigure" delay={200}>
            <TicketGraphic />
            <span className="wiwTicketCaption">
              One page per seat, straight from checkout.
            </span>
          </Reveal>

          <ol className="wiwDoorSteps">
            {DOOR_STEPS.map((step, i) => (
              <Reveal
                as="li"
                key={step.title}
                className="wiwDoorStep"
                delay={220 + i * 70}
              >
                <span className="wiwDoorNum" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>

        <Reveal className="wiwFeeNote" delay={560}>
          <p>
            Each code is 128 bits of randomness, the same bar as a login
            session, because the code <em>is</em> the admission. Two doors
            scanning the same ticket at once can&apos;t both let someone in: the
            database decides the winner, so the second gets &ldquo;already
            used.&rdquo; And a mistaken tap at a busy entrance is undoable while
            the guest is still standing there.
          </p>
        </Reveal>
      </section>

      {/* --------------------------------------------------- Collecting goods */}
      {/* Same rule as the door section above: every claim is a property of
          the code, not a promise. The collection code is minted with the
          Order row (order.controller.js's create), it reaches the buyer on
          the receipt PDF (Cart.jsx's handleDownloadReceipt) and in the
          confirmation email (lib/mailer.js), and the scan is
          OrdersList.jsx calling POST /orders/collect/:code, which returns
          three distinct answers rather than an ok/not-ok. Keep them in
          step. */}
      <section className="wiwSection wiwSection--collect">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Collecting an order</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Handing it over? <span>Scan, don&apos;t guess.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              The same idea as the door, for everything that isn&apos;t a
              ticket. Buyers at a pop up, a studio or a market stall turn up
              with a QR on their receipt, you scan it, and that scan is what
              records the order as collected. Not a button you press afterwards
              from memory.
            </p>
          </Reveal>
        </div>

        <div className="wiwDoorGrid">
          <Reveal className="wiwTicketFigure" delay={200}>
            <ReceiptGraphic />
            <span className="wiwTicketCaption">
              Every receipt carries the code that collects the order.
            </span>
          </Reveal>

          <ol className="wiwDoorSteps">
            {COLLECT_STEPS.map((step, i) => (
              <Reveal
                as="li"
                key={step.title}
                className="wiwDoorStep"
                delay={220 + i * 70}
              >
                <span className="wiwDoorNum" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>

        {/* Stated from the buyer's side deliberately. A merchant reads this
            page too, but "it protects you" is the part that isn't obvious
            and is the actual reason the scan replaced the button. */}
        <Reveal className="wiwFeeNote" delay={560}>
          <p>
            This protects the person who paid as much as the person selling. An
            order can&apos;t be marked as handed over unless the buyer was
            standing there with the code that came out of their own checkout.
            That means &ldquo;delivered&rdquo; means something, and the time it
            says is the time it actually happened.
          </p>
        </Reveal>
      </section>

      {/* ------------------------------------------------------------- CTA */}
      <section className="wiwSection wiwCta">
        <Reveal as="h2" className="wiwTitle wiwTitle--cta">
          The floor is open <span>right now.</span>
        </Reveal>
        <Reveal className="wiwCtaActions" delay={120}>
          <Link to="/" className="wiwBtn wiwBtn--primary">
            Browse the marketplace
          </Link>
          <Link to="/signup" className="wiwBtn wiwBtn--ghost">
            Create an account
          </Link>
        </Reveal>
      </section>
    </div>
  );
}

export default WhatIsWrhse;
