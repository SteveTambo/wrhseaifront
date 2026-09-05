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

const DISCOVERY = [
  {
    title: "Drops, not endless aisles",
    body: "WRHSE is a pop-up. Stores open with a run of pieces, sell through, and close — so what you're looking at is what's actually available right now.",
  },
  {
    title: "Independent brands",
    body: "Every store is run by the people who make the thing. Browse by area, open a store, see who's behind it and how to reach them.",
  },
  {
    title: "Straight from the seller",
    body: "No reseller in the middle marking it up. You buy from the brand, and they ship it to you.",
  },
];

const ASSISTANT_POINTS = [
  {
    title: "It answers the buying questions",
    body: "How payment works, which wallets connect, where it ships, what happens if something arrives wrong.",
  },
  {
    title: "It finds pieces",
    body: "Ask for something in the catalogue and it comes back with the products, each one a tap from its page.",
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
              A pop-up shop
            </Reveal>
            <Reveal as="span" className="wiwLine wiwLine--accent" delay={180}>
              that pays in USDC.
            </Reveal>
          </h1>

          <Reveal className="wiwHeroLead" delay={300}>
            <p>
              WRHSE is a marketplace for limited drops from independent artists
              and brands. You pay from your own Solana wallet, the brand ships
              it to you, and the receipt is on-chain. No card details, anywhere.
            </p>
          </Reveal>

          <Reveal className="wiwHeroActions" delay={420}>
            <Link to="/" className="wiwBtn wiwBtn--primary">
              Browse the drops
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
            <div className="wiwMockCards" aria-hidden="true">
              <div className="wiwMockCard wiwFloat" style={{ "--wiw-float": "0s" }}>
                <span className="wiwMockThumb" />
                <div>
                  <strong>Bandana</strong>
                  <em>4 USDC</em>
                </div>
              </div>
              <div className="wiwMockCard wiwFloat" style={{ "--wiw-float": "1.4s" }}>
                <span className="wiwMockThumb wiwMockThumb--alt" />
                <div>
                  <strong>Crew Neck</strong>
                  <em>25 USDC</em>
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
            Small runs from <span>people who make things.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              The floor is split into areas — Fashion, Merchandise,
              Accessories, Events. Each one holds the stores trading in it, and
              each store holds its own drop.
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
                  <strong>Pick your pieces</strong>
                  <p>Add to cart across stores, then check out once.</p>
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
                  <strong>It ships</strong>
                  <p>
                    Delivery details go to the store that made it. They mark it
                    sent when it's on the way.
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
              works or what happens if something doesn&apos;t fit, and it
              answers straight — or hands you the products it found.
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
                got any bandanas?
              </div>
              <div className="wiwBubble wiwChatStep" style={{ "--wiw-step": "1.95s" }}>
                One in stock right now:
                <span className="wiwBubbleBtn">VIPWC Bandana (White) &#8594;</span>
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
            Bring your own <span>drop.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              Set up a store, list what you made, and take payment straight to
              your wallet. Orders land in your dashboard with the buyer&apos;s
              delivery details and the transaction that paid for them, and you
              mark each one delivered as it goes out.
            </p>
          </Reveal>
          <Reveal className="wiwSellerActions" delay={240}>
            <Link to="/signup" className="wiwBtn wiwBtn--primary">
              Open a store
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------- CTA */}
      <section className="wiwSection wiwCta">
        <Reveal as="h2" className="wiwTitle wiwTitle--cta">
          The drop is live <span>right now.</span>
        </Reveal>
        <Reveal className="wiwCtaActions" delay={120}>
          <Link to="/" className="wiwBtn wiwBtn--primary">
            Browse the drops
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
