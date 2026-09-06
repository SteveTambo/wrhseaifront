import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./WhatIsWrhse.scss";

// The five markets checkout will actually accept a delivery address in —
// read from the same module the delivery step uses, so this page can't
// drift from what a buyer is really allowed to do. Anywhere else and the
// Pay button never enables (see Cart.jsx's countryEligible).
import { SUPPORTED_COUNTRIES, getCountryName } from "../../lib/deliveryLocations";

// Reveals run off IntersectionObserver rather than a scroll handler: one
// callback as an element crosses into view, nothing executing per frame of
// a scroll. Each observer disconnects after it fires, so scrolling the
// whole page doesn't leave a pile of live observers behind.
//
// Resolves straight to visible when IntersectionObserver is missing, so an
// old WebView shows a plain page rather than a permanently blank one —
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
    <div className={`wiwPhone ${className}`.trim()} role="img" aria-label={label}>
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

// Deliberately names the trades rather than saying "independent brands"
// and leaving everyone else to wonder whether they count. WRHSE was built
// for local fashion houses, labels, tailors, studios, artists, creatives,
// event companies and small businesses — copy that only talks about
// clothing drops quietly tells four of those they're in the wrong place.
const DISCOVERY = [
  {
    title: "Fashion houses and labels",
    body: "A full collection or a handful of pieces. Set up a storefront, list what you're selling, and keep the margin a reseller would have taken.",
  },
  {
    title: "Tailors and workshops",
    body: "Made-to-order and commissions belong here too. List what you offer, take the payment up front, and talk to the customer directly about the rest.",
  },
  {
    title: "Artists and creatives",
    body: "Prints, one-offs, editions, merch. Whether you're selling a run of a hundred or a single original, it works the same way.",
  },
  {
    title: "Events and ticketing",
    body: "Event companies and promoters sell tickets through the Events area, with early bird, advance and sold-out stages on each listing.",
  },
];

const ASSISTANT_POINTS = [
  {
    title: "It answers the buying questions",
    body: "How payment works, which wallets connect, where it ships, what happens if something arrives wrong.",
  },
  {
    title: "It finds listings",
    body: "Ask for something in the catalogue — a garment, a print, a ticket — and it comes back with the listings, each one a tap from its page.",
  },
  {
    title: "No account needed",
    body: "It's there before you sign in or connect anything — every question is answered on its own, with no history kept on either side.",
  },
];

function WhatIsWrhse() {
  // The chat only starts playing once it's actually on screen. Otherwise
  // the whole exchange runs while it's still two sections below the fold
  // and there's nothing left to watch by the time you reach it.
  const [chatRef, chatShown] = useReveal({ threshold: 0.3 });

  const countries = SUPPORTED_COUNTRIES.map(getCountryName);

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
              WRHSE is a marketplace for local fashion houses, brands, tailors,
              artists, creatives, event companies and independent businesses.
              You pay from your own Solana wallet, and the money goes to the
              people who made or ran the thing — not to anyone in between.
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
              <div className="wiwMockCard wiwFloat" style={{ "--wiw-float": "0s" }}>
                <span className="wiwMockThumb" />
                <div>
                  <strong>Tailored shirt</strong>
                  <em>Made to order</em>
                </div>
              </div>
              <div className="wiwMockCard wiwFloat" style={{ "--wiw-float": "1.4s" }}>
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
              It&apos;s split into areas — Fashion, Merchandise, Accessories
              and Events. Each holds the storefronts trading in it, and each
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
                the payment, and it settles on mainnet in a couple of seconds.
              </p>
            </Reveal>
            <Reveal className="wiwLead" delay={220}>
              <p>
                WRHSE never sees a card number, because there isn't one — and
                it never holds your keys. Every order links out to its
                transaction on Solscan, so the receipt isn't something you have
                to take our word for.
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
                    Or USDT, or $HBX. You approve the exact amount in your own
                    wallet — nothing is charged to you afterwards.
                  </p>
                </div>
              </li>
              <li className="wiwFlowStep">
                <span className="wiwFlowDot" aria-hidden="true" />
                <div>
                  <strong>Download your receipt</strong>
                  <p>
                    A PDF with the order, the items, VAT and the total — and
                    the Solana transaction signature that paid for it, with
                    its Solscan link. Proof of payment you can hand to an
                    accountant or an auditor and have them verify on-chain
                    themselves.
                  </p>
                </div>
              </li>
              <li className="wiwFlowStep">
                <span className="wiwFlowDot" aria-hidden="true" />
                <div>
                  <strong>They take it from there</strong>
                  <p>
                    Your details go to the storefront you bought from — to
                    ship it, fit it, or put you on the door — and they mark
                    the order delivered once it&apos;s done.
                  </p>
                </div>
              </li>
              <span className="wiwFlowLine" aria-hidden="true" />
            </ol>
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
              arrives wrong, and it answers straight — or hands you the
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
              <div className="wiwBubble wiwChatStep" style={{ "--wiw-step": "0.7s" }}>
                In USDC from your own Solana wallet — you approve the transfer
                yourself. USDT and $HBX work too.
              </div>
              <div
                className="wiwBubble wiwBubble--you wiwChatStep"
                style={{ "--wiw-step": "1.35s" }}
              >
                where do you deliver?
              </div>
              <div className="wiwBubble wiwChatStep" style={{ "--wiw-step": "1.95s" }}>
                Kenya, Nigeria, South Africa, the UAE and the US — each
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
              company: create a storefront, list what you sell, and take
              payment straight to your own wallet. Orders arrive in your
              dashboard with the buyer&apos;s details and the transaction that
              paid for them, and you mark each one delivered as you fulfil it.
            </p>
          </Reveal>
          <Reveal className="wiwSellerActions" delay={240}>
            <Link to="/signup" className="wiwBtn wiwBtn--primary">
              Open a storefront
            </Link>
          </Reveal>
        </div>
      </section>

      {/* -------------------------------------------------------------- Fees */}
      {/* The numbers here are the two GLOBAL rates mirrored in Cart.jsx
          (TRANSACTION_FEE_RATE and VAT_RATE). If either moves, this copy
          has to move with it — it's the public promise the checkout
          breakdown is then read against. */}
      <section className="wiwSection wiwSection--fees">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Transaction fees</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            We keep 1. <span>You keep 99.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              WRHSE charges a flat 1% transaction fee on every sale. That is
              the whole of what the platform takes — there is no listing fee,
              no monthly subscription, no commission band that climbs as you
              sell more, and nothing deducted for having a storefront sit
              open. Sell nothing in a month and you are charged nothing.
            </p>
          </Reveal>
        </div>

        <div className="wiwFeeSplit">
          <Reveal className="wiwFeeCard wiwFeeCard--you" delay={220}>
            <span className="wiwFeeNum">99%</span>
            <h3>Goes to the store</h3>
            <p>
              Paid straight to your own Solana wallet as the transaction
              confirms. It doesn&apos;t sit in a WRHSE account waiting on a
              payout run, because WRHSE never holds it.
            </p>
          </Reveal>
          <Reveal className="wiwFeeCard wiwFeeCard--us" delay={300}>
            <span className="wiwFeeNum">1%</span>
            <h3>Goes to WRHSE</h3>
            <p>
              What keeps the marketplace running — the storefronts, the
              checkout, the order dashboard and the support behind them.
            </p>
          </Reveal>
        </div>

        {/* VAT is the thing sellers most often read as a second platform
            cut, so it's stated plainly rather than left to the checkout
            breakdown to explain. */}
        <Reveal className="wiwFeeNote" delay={360}>
          <p>
            VAT of 16% is shown as its own line at checkout and is collected
            on top of the item price. It is remitted to the tax authority, not
            to WRHSE — it is not part of the 1%, and it never comes out of
            your 99%.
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
