// @ts-nocheck
import WalletWalkthrough from "./WalletWalkthrough";
import Reveal, { useReveal } from "./Reveal";
import {
  Phone,
  TagGlyph,
  CurrencyGraphic,
  DISCOVERY,
  TicketGraphic,
  TeamScanGraphic,
  ReceiptGraphic,
  HomeScreenGraphic,
  PIN_STEPS,
  DOOR_STEPS,
  CINEMA_STEPS,
  COLLECT_STEPS,
  PUBLIC_STORE_POINTS,
  PRIVATE_STORE_POINTS,
  ASSISTANT_POINTS,
  MERCHANT_ASSISTANT_POINTS,
} from "./WhatIsWrhseGraphics";
import { config } from "../../config";
import React from "react";
import { Link } from "react-router-dom";
import "./WhatIsWrhse.scss";

// The delivery markets come from the same module checkout uses, so this
// page can't disagree with it.
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
} from "../../lib/deliveryLocations";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import { formatHbx } from "../../lib/money";

// Reveals use IntersectionObserver, which disconnects after firing, rather
// than a scroll handler. Without IntersectionObserver everything is shown,
// so an unusual WebView doesn't get a blank page.
function WhatIsWrhse() {
  // Start the chat animation only once it's on screen.
  const [chatRef, chatShown] = useReveal({ threshold: 0.3 });
  // The merchant conversation gets its own observer so it plays on its
  // own arrival rather than replaying (or missing) the buyer one's cue.
  const [merchantChatRef, merchantChatShown] = useReveal({ threshold: 0.3 });

  useDocumentMeta({
    title: "What is WRHSE",
    description:
      "WRHSE is a global Web3 retail business platform built on Solana using our own payments layer, the IVANA engine. Merchants sell ahead, buyers pay directly, and a QR receipt is scanned to collect, deliver or admit with payments settled instantly in stablecoins through native blockchain wallet integration.",
    path: "/what-is-wrhse",
  });

  const countries = SUPPORTED_COUNTRIES.map(getCountryName);
  const usdcToHbxRate = Number(config.usdcToHbxRate);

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
              WRHSE is a global Web3 retail business platform built on Solana
              using our own payments layer, the IVANA engine. Merchants sell
              ahead, buyers pay directly, and a QR receipt is scanned to
              collect, deliver or admit with payments settled instantly in
              stablecoins through native blockchain wallet integration. Built by
              Habix Group, it covers Fashion, Merchandise, Accessories, Beauty,
              Food, Cinema and Events, and buyers pay in $USDC (or $HBX) from
              their own Solana wallet, straight to the people who made or ran
              the thing.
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
              <div className="wiwMockCard wiwFloat wiwFloat--first">
                <span className="wiwMockThumb" />
                <div>
                  <strong>Tailored shirt</strong>
                  <em>Made to order</em>
                </div>
              </div>
              <div className="wiwMockCard wiwFloat wiwFloat--second">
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
              It&apos;s split into areas: Fashion, Merchandise, Accessories,
              Beauty, Food, Cinema and Events. Each holds the storefronts
              trading in it, and each storefront is run by whoever is actually
              behind the work.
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
      <WalletWalkthrough countries={countries} />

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

              <div className="wiwBubble wiwBubble--you wiwChatStep wiwChatStep--1">
                how do I pay?
              </div>
              <div className="wiwBubble wiwChatStep wiwChatStep--2">
                In USDC from your own Solana wallet. You approve the transfer
                yourself. $HBX works too.
              </div>
              <div className="wiwBubble wiwBubble--you wiwChatStep wiwChatStep--3">
                where do you deliver?
              </div>
              <div className="wiwBubble wiwChatStep wiwChatStep--4">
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

                <div className="wiwBubble wiwBubble--you wiwChatStep wiwChatStep--1">
                  has ticket rK4pQmZ1tYcNw6HfZLb2A been used?
                </div>
                <div className="wiwBubble wiwChatStep wiwChatStep--2">
                  No. The ticket for &quot;Habix WRHSE Giveaway&quot;
                  hasn&apos;t been used yet. It&apos;s still valid.
                </div>
                <div className="wiwBubble wiwBubble--you wiwChatStep wiwChatStep--3">
                  how many orders today
                </div>
                <div className="wiwBubble wiwChatStep wiwChatStep--4">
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
              Whether you run a label, a workshop, a beauty brand, a food stall,
              a studio or an events company: create a storefront, list what you
              sell, and take payment straight to your own wallet. Orders arrive
              in your dashboard with the buyer&apos;s details and the
              transaction that paid for them, and you close each one by scanning
              the QR on their receipt as you hand it over.
            </p>
          </Reveal>
          <Reveal className="wiwSellerActions" delay={240}>
            <Link to="/signup" className="wiwBtn wiwBtn--primary">
              Open a storefront
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Store visibility. Must match store.controller.js: private stores are
          auto-approved with a shareToken; public ones are reviewed and hidden
          until approved. Keep the copy in step. */}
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

      {/* Pin to home screen. Only true because Store.jsx swaps in a per-store
          manifest (lib/storeManifest.js); without it pins would open "/". */}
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

      {/* Fees. Must match TRANSACTION_FEE_RATE and VAT_RATE (orderTotals.js). */}
      <section className="wiwSection wiwSection--fees">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Transaction fees</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            We take 1.6%. <span>You keep 100%.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              WRHSE charges a flat 1.6% transaction fee on every sale. It is
              added on top of your price and paid by the buyer, so it never
              comes out of what you earn. Public stores also pay a 150 USDC
              annual fee, which covers the review and a year of public listing.
              Private stores pay no listing fee, and there is no monthly
              subscription, commission band that climbs as you sell more, or
              charge for leaving a storefront open. Sell nothing in a month and
              you are charged nothing.
            </p>
          </Reveal>
        </div>

        <div className="wiwFeeSplit">
          <Reveal className="wiwFeeCard wiwFeeCard--you" delay={220}>
            <span className="wiwFeeNum">100%</span>
            <h3>Of your price goes to the store</h3>
            <p>
              Paid straight to your own Solana wallet as the transaction
              confirms. It doesn&apos;t sit in a WRHSE account waiting on a
              payout run, because WRHSE never holds it.
            </p>
          </Reveal>
          <Reveal className="wiwFeeCard wiwFeeCard--us" delay={300}>
            <span className="wiwFeeNum">1.6%</span>
            <h3>Added on top, paid by the buyer</h3>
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
            100%.
          </p>
        </Reveal>
      </section>

      {/* Events / door. Each claim matches the code: 128-bit codes
          (lib/tickets.js), one ticket per seat, one PDF page per seat, and
          TicketsList calling POST /tickets/:code/redeem. Keep in step. */}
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

          {/* Listening parties are a natural fit, so say so. */}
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

      {/* Cinema. Matches docs/CINEMA.md: general admission with a fixed
          capacity, places held at checkout, one screening per ticket
          checkout, the door selecting the screening, and cancellation with an
          owner-confirmed refund. Keep in step. */}
      <section className="wiwSection wiwSection--cinema">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Cinema &amp; screenings</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Selling seats to a film? <span>Same phone, same door.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              Cinemas, film clubs and screening nights list each showing as its
              own ticket, with a set number of places and a door that checks
              it&apos;s the right film. No box-office system, no scanner rental,
              and your snack counter keeps its own separate orders.
            </p>
          </Reveal>
        </div>

        <div className="wiwDoorGrid">
          <Reveal className="wiwTicketFigure" delay={200}>
            <TicketGraphic variant="cinema" />
            <span className="wiwTicketCaption">
              One page per seat, with the screening on it.
            </span>
          </Reveal>

          <ol className="wiwDoorSteps">
            {CINEMA_STEPS.map((step, i) => (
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
            A screening&apos;s film, time, venue and capacity are locked once
            it&apos;s published, so what a buyer paid for can&apos;t change
            underneath them: publish another listing for another session. Seats
            aren&apos;t assigned by number; this release is general admission.
          </p>
        </Reveal>
      </section>

      {/* Collecting goods. Matches the code: the collection code is created
          with the order, sent on the receipt and in the confirmation email, and
          scanned via POST /orders/collect/:code. Keep in step. */}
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

        {/* Written for the buyer, since protecting them is the less obvious
            benefit. */}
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
