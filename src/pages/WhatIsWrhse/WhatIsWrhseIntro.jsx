import React from "react";
import { Link } from "react-router-dom";
import Reveal from "./Reveal";
import WalletWalkthrough from "./WalletWalkthrough";
import {
  Phone,
  TagGlyph,
  CurrencyGraphic,
  DISCOVERY,
} from "./WhatIsWrhseGraphics";
import { formatHbx } from "../../lib/money";

function HeroSection() {
  return (
    <>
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
    </>
  );
}

function DiscoverySection() {
  return (
    <>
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
    </>
  );
}

/** @param {{usdcToHbxRate: number}} props */
function PaymentsSection({ usdcToHbxRate }) {
  return (
    <>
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
    </>
  );
}

/** @param {{countries: string[], usdcToHbxRate: number}} props */
function WhatIsWrhseIntro({ countries, usdcToHbxRate }) {
  return (
    <>
      <HeroSection />
      <DiscoverySection />
      <WalletWalkthrough countries={countries} />
      <PaymentsSection usdcToHbxRate={usdcToHbxRate} />
    </>
  );
}

export default WhatIsWrhseIntro;
