import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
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
  const { t } = useTranslation();
  return (
    <>
      <section className="wiwHero">
        <div className="wiwHeroInner">
          <Reveal className="wiwEyebrow" delay={0}>
            <TagGlyph className="wiwEyebrowIcon" />
            <span>{t("pagesText.whatIsWrhseIntro.whatIsWrhse")}</span>
          </Reveal>

          <h1 className="wiwHeroTitle">
            <Reveal as="span" className="wiwLine" delay={80}>
              {t("pagesText.whatIsWrhseIntro.buyDirectFrom")}
            </Reveal>
            <Reveal as="span" className="wiwLine wiwLine--accent" delay={180}>
              {t("pagesText.whatIsWrhseIntro.thePeopleBehindIt")}
            </Reveal>
          </h1>

          <Reveal className="wiwHeroLead" delay={300}>
            <p>{t("pagesText.whatIsWrhseIntro.wrhseIsAGlobalWeb3")}</p>
          </Reveal>

          <Reveal className="wiwHeroActions" delay={420}>
            <Link to="/" className="wiwBtn wiwBtn--primary">
              {t("pagesText.whatIsWrhseIntro.browseTheMarketplace")}
            </Link>
            <a href="#how" className="wiwBtn wiwBtn--ghost">
              {t("pagesText.whatIsWrhseIntro.howItWorks")}
            </a>
          </Reveal>
        </div>

        <Reveal className="wiwHeroStage" delay={200}>
          <Phone
            className="wiwPhone--hero"
            label={t("pagesText.whatIsWrhseIntro.theWrhseAppShowingA")}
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
              <span className="wiwMockBadge">
                {t("pagesText.whatIsWrhseIntro.newSeason")}
              </span>
            </div>
            <div className="wiwMockBody">
              <strong>
                {t("pagesText.whatIsWrhseIntro.oversizedCrewNeck")}
              </strong>
              <em>{t("pagesText.whatIsWrhseIntro.soldByUrbanRevolt")}</em>
            </div>
            <div className="wiwMockBar">
              <span className="wiwMockQty" aria-hidden="true">
                <i>{t("pagesText.whatIsWrhseIntro.minus")}</i>
                <b>1</b>
                <i>+</i>
              </span>
              <span className="wiwMockCta">
                {t("pagesText.whatIsWrhseIntro.addToCart")}
              </span>
            </div>
            {/* One garment, one ticket. The mock is the fastest read on the
                page, so an all-clothing one says "fashion marketplace"
                before the copy gets a chance to say otherwise. */}
            <div className="wiwMockCards" aria-hidden="true">
              <div className="wiwMockCard wiwFloat wiwFloat--first">
                <span className="wiwMockThumb" />
                <div>
                  <strong>
                    {t("pagesText.whatIsWrhseIntro.tailoredShirt")}
                  </strong>
                  <em>{t("pagesText.whatIsWrhseIntro.madeToOrder")}</em>
                </div>
              </div>
              <div className="wiwMockCard wiwFloat wiwFloat--second">
                <span className="wiwMockThumb wiwMockThumb--alt" />
                <div>
                  <strong>
                    {t("pagesText.whatIsWrhseIntro.liveSessionTicket")}
                  </strong>
                  <em>{t("pagesText.whatIsWrhseIntro.earlyBird")}</em>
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
  const { t } = useTranslation();
  return (
    <>
      <section className="wiwSection wiwSection--discover">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">
            {t("pagesText.whatIsWrhseIntro.theMarketplace")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {t("pagesText.whatIsWrhseIntro.oneFloor")}{" "}
            <span>{t("pagesText.whatIsWrhseIntro.everyKindOfBusiness")}</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>{t("pagesText.whatIsWrhseIntro.itSSplitIntoAreas")}</p>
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
  const { t } = useTranslation();
  return (
    <>
      <section className="wiwSection wiwSection--payments">
        <div className="wiwPaymentsGrid">
          <div className="wiwSectionHead wiwSectionHead--left">
            <Reveal className="wiwKicker">
              {t("pagesText.whatIsWrhseIntro.twoWaysToPay")}
            </Reveal>
            <Reveal as="h2" className="wiwTitle" delay={80}>
              {t("pagesText.whatIsWrhseIntro.chooseYour")}{" "}
              <span>currency.</span>
            </Reveal>
            <Reveal className="wiwLead" delay={160}>
              <p>{t("pagesText.whatIsWrhseIntro.payInUsdcTheStablecoin")}</p>
            </Reveal>
            <Reveal className="wiwPaymentOptions" delay={240}>
              <div className="wiwPaymentOption">
                <strong>USDC</strong>
                <span>{t("pagesText.whatIsWrhseIntro.stablecoinPricing")}</span>
              </div>
              <div className="wiwPaymentOption wiwPaymentOption--hbx">
                <strong>$HBX</strong>
                <span>
                  {t("pagesText.whatIsWrhseIntro.wrhsePlatformToken")}
                </span>
              </div>
            </Reveal>
          </div>

          <Reveal className="wiwCurrencyStage" delay={120}>
            <CurrencyGraphic rate={usdcToHbxRate} />
          </Reveal>
        </div>

        <Reveal className="wiwPaymentNote" delay={320}>
          <p>
            {t("pagesText.whatIsWrhseIntro.conversionRate")}{" "}
            <strong>
              {t("pagesText.whatIsWrhseIntro.t1Usdc")}{" "}
              {usdcToHbxRate > 0
                ? formatHbx(usdcToHbxRate)
                : t("pagesText.whatIsWrhseIntro.theStoreSConfiguredRate")}{" "}
              HBX
            </strong>
            {t("pagesText.whatIsWrhseIntro.theLiveRateIsApplied")}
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
