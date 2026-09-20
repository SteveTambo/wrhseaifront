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
import { formatHbx } from "../../lib/money";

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

import {
  Phone,
  TagGlyph,
  CurrencyGraphic,
  DISCOVERY,
  WALLET_HANDOFF,
  TicketGraphic,
  TeamScanGraphic,
  ReceiptGraphic,
  HomeScreenGraphic,
  PIN_STEPS,
  DOOR_STEPS,
  COLLECT_STEPS,
  PUBLIC_STORE_POINTS,
  PRIVATE_STORE_POINTS,
  ASSISTANT_POINTS,
  MERCHANT_ASSISTANT_POINTS,
} from "./WhatIsWrhseGraphics";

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
                ? formatHbx(usdcToHbxRate)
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

        <div className="wiwTeamGrid">
          <Reveal className="wiwTeamFigure" delay={180}>
            <TeamScanGraphic />
            <span className="wiwTicketCaption">
              One event, several phones, one admission record.
            </span>
          </Reveal>
          <Reveal className="wiwTeamCopy" delay={260}>
            <span className="wiwKicker">Teams at the door</span>
            <h3>Share the queue, not the confusion.</h3>
            <p>
              Add trusted people to your team once, then let them scan from
              their own signed-in dashboard. Everyone can help at the entrance
              without passing one phone around or sharing a password.
            </p>
            <ul>
              <li>
                <strong>Add once:</strong> find a WRHSE user in My Team before
                the event.
              </li>
              <li>
                <strong>Scan anywhere:</strong> each teammate opens Tickets on
                their own phone.
              </li>
              <li>
                <strong>Stay in sync:</strong> the server accepts the first
                valid scan and rejects repeats as already used.
              </li>
            </ul>
          </Reveal>
        </div>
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
