import React from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import Reveal from "../WhatIsWrhse/Reveal";
import IvanaDashboardCta from "./IvanaDashboardCta";
import IvanaHero from "./IvanaHero";
import {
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
} from "./IvanaGraphics";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import "../WhatIsWrhse/WhatIsWrhse.scss";
import "./WhatIsIvana.scss";

const CHECKOUT_SDK_URL = "https://github.com/SteveTambo/ivana-checkout-sdk";

// Shares What is WRHSE's stylesheet and reveal motion, so the two read as
// one set. Claims follow ivanaservertenant's README and the IVANA
// dashboard; keep them in step.
const ivanaPageContent = (
  <div className="whatIsWrhse whatIsIvana">
    <IvanaHero />

    {/* ------------------------------------------------------ What it is */}
    <section className="wiwSection wiwSection--discover">
      <div className="wiwSectionHead">
        <Reveal className="wiwKicker">
          {i18n.t("pagesText.whatIsIvana.nonCustodialByDesign")}
        </Reveal>
        <Reveal as="h2" className="wiwTitle" delay={80}>
          {i18n.t("pagesText.whatIsIvana.itMovesNothing")}{" "}
          <span>{i18n.t("pagesText.whatIsIvana.itDoesnTHaveTo")}</span>
        </Reveal>
        <Reveal className="wiwLead" delay={160}>
          <p>{i18n.t("pagesText.whatIsIvana.ivanaWritesAndChecksThe")}</p>
        </Reveal>
      </div>

      <div className="wiwFeatureGrid">
        {IVANA_POINTS.map((card, i) => (
          <Reveal key={card.title} className="wiwCard" delay={i * 90}>
            <h3>{card.title}</h3>
            <p>{card.body}</p>
          </Reveal>
        ))}
      </div>
    </section>

    {/* ---------------------------------------------------- How it works */}
    <section className="wiwSection wiwSection--solana" id="how">
      <div className="wiwSolanaGrid">
        <div className="wiwSectionHead wiwSectionHead--left">
          <Reveal className="wiwKicker">
            {i18n.t("pagesText.whatIsIvana.howAPaymentWorks")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {i18n.t("pagesText.whatIsIvana.fiveSteps")}{" "}
            <span>{i18n.t("pagesText.whatIsIvana.oneSignature")}</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              {i18n.t(
                "pagesText.whatIsIvana.everythingBeforeTheSignatureHappens",
              )}
            </p>
          </Reveal>
          <Reveal className="wiwLead" delay={220}>
            <p>{i18n.t("pagesText.whatIsIvana.pricesWalletsAndFeesCome")}</p>
          </Reveal>

          <Reveal className="wiwWalletRow" delay={300}>
            <span className="wiwWalletChip">USDC</span>
            <span className="wiwWalletChip">USDT</span>
            <span className="wiwWalletChip">$HBX</span>
            <span className="wiwWalletChip">Solana</span>
          </Reveal>
        </div>

        <Reveal className="wiwFlow" delay={120}>
          <ol className="wiwFlowList">
            {PAYMENT_STEPS.map((step) => (
              <li className="wiwFlowStep" key={step.title}>
                <span className="wiwFlowDot" aria-hidden="true" />
                <div>
                  <strong>{step.title}</strong>
                  <p>{step.body}</p>
                </div>
              </li>
            ))}
            <span className="wiwFlowLine" aria-hidden="true" />
          </ol>
        </Reveal>
      </div>
    </section>

    {/* ------------------------------------------------------ Scan to pay */}
    <section className="wiwSection wivSection--scan" id="scan">
      <div className="wivScanGrid">
        <div className="wiwSectionHead wiwSectionHead--left">
          <Reveal className="wiwKicker">
            {i18n.t("pagesText.whatIsIvana.scanToPay")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {i18n.t("pagesText.whatIsIvana.noWalletOnTheScreen")}{" "}
            <span>{i18n.t("pagesText.whatIsIvana.scanTheCode")}</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>{i18n.t("pagesText.whatIsIvana.ivanaAlsoTakesPaymentBy")}</p>
          </Reveal>
          <Reveal className="wiwLead" delay={220}>
            <p>{i18n.t("pagesText.whatIsIvana.itIsTheSamePayment")}</p>
          </Reveal>

          <Reveal className="wiwWalletRow" delay={300}>
            {SCAN_USES.map((use) => (
              <span className="wiwWalletChip" key={use}>
                {use}
              </span>
            ))}
          </Reveal>
        </div>

        <Reveal className="wivScanStage" delay={120}>
          <ScanGraphic />
        </Reveal>
      </div>

      <ol className="wiwDoorSteps wivScanSteps">
        {SCAN_STEPS.map((step, i) => (
          <Reveal
            as="li"
            key={step.title}
            className="wiwDoorStep"
            delay={120 + i * 70}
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

      <Reveal className="wivScanDev" delay={200}>
        <h3>{i18n.t("pagesText.whatIsIvana.buildingOnIvana")}</h3>
        <p>
          {i18n.t("pagesText.whatIsIvana.theOpenCheckoutSdk")}{" "}
          <code>@habix/ivana-checkout</code>
          {i18n.t("pagesText.whatIsIvana.doesTheSameInTwo")}{" "}
          <a href={CHECKOUT_SDK_URL} target="_blank" rel="noopener noreferrer">
            {i18n.t("pagesText.whatIsIvana.theSdkOnGithub")}
          </a>{" "}
          {i18n.t("pagesText.whatIsIvana.forTheFullFlow")}
        </p>
        <pre className="wivCode">
          <code>{SCAN_SNIPPET}</code>
        </pre>
      </Reveal>
    </section>

    {/* -------------------------------------------------- More networks */}
    <section className="wiwSection wiwSection--door" id="networks">
      <div className="wiwSectionHead">
        <Reveal className="wiwKicker">
          {i18n.t("pagesText.whatIsIvana.moreNetworks")}
        </Reveal>
        <Reveal as="h2" className="wiwTitle" delay={80}>
          {i18n.t("pagesText.whatIsIvana.solanaFirst")}{" "}
          <span>{i18n.t("pagesText.whatIsIvana.baseAndPolygonToo")}</span>
        </Reveal>
        <Reveal className="wiwLead" delay={160}>
          <p>{i18n.t("pagesText.whatIsIvana.buyersWhoUsePhantomCan")}</p>
        </Reveal>
        <Reveal className="wiwLead" delay={220}>
          <p>{i18n.t("pagesText.whatIsIvana.theDifferenceIsTheNumber")}</p>
        </Reveal>
        <Reveal className="wiwWalletRow" delay={300}>
          {CHAIN_CHIPS.map((chip) => (
            <span className="wiwWalletChip" key={chip}>
              {chip}
            </span>
          ))}
        </Reveal>
      </div>

      <ol className="wiwDoorSteps">
        {CHAIN_STEPS.map((step, i) => (
          <Reveal
            as="li"
            key={step.title}
            className="wiwDoorStep"
            delay={120 + i * 70}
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

      <Reveal className="wiwFeeNote" delay={200}>
        <p>{i18n.t("pagesText.whatIsIvana.wrhseRunsOnTestNetworks")}</p>
      </Reveal>
    </section>

    {/* ---------------------------------------------------- The split */}
    <section className="wiwSection wivSection--split">
      <div className="wivSplitGrid">
        <div className="wiwSectionHead wiwSectionHead--left">
          <Reveal className="wiwKicker">
            {i18n.t("pagesText.whatIsIvana.settlement")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {i18n.t("pagesText.whatIsIvana.everyShare")}{" "}
            <span>{i18n.t("pagesText.whatIsIvana.paidAtOnce")}</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>{i18n.t("pagesText.whatIsIvana.takeTheReceiptFromWhat")}</p>
          </Reveal>
          <Reveal className="wiwLead" delay={220}>
            <p>
              {i18n.t("pagesText.whatIsIvana.sellingConsignmentTheSupplierS")}
            </p>
          </Reveal>
        </div>

        <Reveal className="wivSplitStage" delay={120}>
          <SplitGraphic />
        </Reveal>
      </div>
    </section>

    {/* -------------------------------------------------- API key setup */}
    <section className="wiwSection wiwSection--door" id="api-key">
      <div className="wiwSectionHead">
        <Reveal className="wiwKicker">
          {i18n.t("pagesText.whatIsIvana.forMerchants")}
        </Reveal>
        <Reveal as="h2" className="wiwTitle" delay={80}>
          {i18n.t("pagesText.whatIsIvana.setUpYour")}{" "}
          <span>{i18n.t("pagesText.whatIsIvana.paymentsApiKey")}</span>
        </Reveal>
        <Reveal className="wiwLead" delay={160}>
          <p>{i18n.t("pagesText.whatIsIvana.yourTenantApiKeyTells")}</p>
        </Reveal>
      </div>

      <Reveal className="wivKeyFigure" delay={120}>
        <KeyGraphic />
      </Reveal>

      <ol className="wiwDoorSteps wivKeySteps">
        {KEY_STEPS.map((step, i) => (
          <Reveal
            as="li"
            key={step.title}
            className="wiwDoorStep"
            delay={120 + i * 70}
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

      <Reveal className="wiwFeeNote" delay={200}>
        <p>{i18n.t("pagesText.whatIsIvana.treatTheKeyLikeA")}</p>
      </Reveal>
    </section>

    {/* ------------------------------------------------------ Safeguards */}
    <section className="wiwSection wivSection--safe">
      <div className="wiwSectionHead">
        <Reveal className="wiwKicker">
          {i18n.t("pagesText.whatIsIvana.safeguards")}
        </Reveal>
        <Reveal as="h2" className="wiwTitle" delay={80}>
          {i18n.t("pagesText.whatIsIvana.checkedAt")}{" "}
          <span>{i18n.t("pagesText.whatIsIvana.everyStep")}</span>
        </Reveal>
      </div>

      <div className="wiwFeatureGrid">
        {SAFEGUARDS.map((card, i) => (
          <Reveal key={card.title} className="wiwCard" delay={i * 90}>
            <h3>{card.title}</h3>
            <p>{card.body}</p>
          </Reveal>
        ))}
      </div>
    </section>

    <IvanaDashboardCta />
  </div>
);

function WhatIsIvana() {
  useDocumentMeta({
    title: i18n.t("pagesText.whatIsIvana.whatIsIvana"),
    description: i18n.t("pagesText.whatIsIvana.ivanaIsTheNonCustodial"),
    path: "/what-is-ivana",
  });

  return ivanaPageContent;
}

export default WhatIsIvana;
