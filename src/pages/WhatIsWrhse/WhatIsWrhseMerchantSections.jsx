import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Link } from "react-router-dom";
import Reveal from "./Reveal";
import {
  HomeScreenGraphic,
  PIN_STEPS,
  PUBLIC_STORE_POINTS,
  PRIVATE_STORE_POINTS,
} from "./WhatIsWrhseGraphics";

function SellerSection() {
  const { t } = useTranslation();
  return (
    <>
      <section className="wiwSection wiwSection--sellers">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">
            {t("pagesText.whatIsWrhseMerchantSections.sellingOnWrhse")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {t("pagesText.whatIsWrhseMerchantSections.setUpYour")}{" "}
            <span>storefront.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              {t("pagesText.whatIsWrhseMerchantSections.whetherYouRunALabel")}
            </p>
          </Reveal>
          <Reveal className="wiwSellerActions" delay={240}>
            <Link to="/signup" className="wiwBtn wiwBtn--primary">
              {t("pagesText.whatIsWrhseMerchantSections.openAStorefront")}
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}

function StoreVisibilitySection() {
  const { t } = useTranslation();
  return (
    <>
      <section className="wiwSection wiwSection--storeVisibility">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">
            {t("pagesText.whatIsWrhseMerchantSections.storeVisibility")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {t("pagesText.whatIsWrhseMerchantSections.publicListingOr")}{" "}
            <span>
              {t("pagesText.whatIsWrhseMerchantSections.privateLink")}
            </span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              {t(
                "pagesText.whatIsWrhseMerchantSections.everyStorefrontOnWrhseIs",
              )}
            </p>
          </Reveal>
        </div>

        <div className="wiwStoreVisGrid">
          <div className="wiwStoreVisSide">
            <Reveal className="wiwStoreVisLabel" delay={80}>
              {t("pagesText.whatIsWrhseMerchantSections.publicStore")}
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
              {t("pagesText.whatIsWrhseMerchantSections.privateStore")}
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
            {t("pagesText.whatIsWrhseMerchantSections.theToggleIsInYour")}{" "}
            <strong>
              {t("pagesText.whatIsWrhseMerchantSections.storeVisibility")}
            </strong>
            {t(
              "pagesText.whatIsWrhseMerchantSections.publicStoresDefaultToPrivate",
            )}
          </p>
        </Reveal>
      </section>
    </>
  );
}

function PinStoreSection() {
  const { t } = useTranslation();
  return (
    <>
      <section className="wiwSection wiwSection--pin">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">
            {t("pagesText.whatIsWrhseMerchantSections.onYourHomeScreen")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {t("pagesText.whatIsWrhseMerchantSections.pinAStore")}{" "}
            <span>
              {t("pagesText.whatIsWrhseMerchantSections.skipTheAppStore")}
            </span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              {t(
                "pagesText.whatIsWrhseMerchantSections.aStorefrontYouComeBack",
              )}
            </p>
          </Reveal>
        </div>

        <div className="wiwDoorGrid">
          <Reveal className="wiwTicketFigure" delay={200}>
            <HomeScreenGraphic />
            <span className="wiwTicketCaption">
              {t(
                "pagesText.whatIsWrhseMerchantSections.aPinnedStorefrontSittingWith",
              )}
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
          <p>{t("pagesText.whatIsWrhseMerchantSections.forAMerchantThisIs")}</p>
        </Reveal>
      </section>
    </>
  );
}

function FeesSection() {
  const { t } = useTranslation();
  return (
    <>
      <section className="wiwSection wiwSection--fees">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">
            {t("pagesText.whatIsWrhseMerchantSections.transactionFees")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {t("pagesText.whatIsWrhseMerchantSections.weTake16")}{" "}
            <span>{t("pagesText.whatIsWrhseMerchantSections.youKeep100")}</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              {t("pagesText.whatIsWrhseMerchantSections.wrhseChargesAFlat1")}
            </p>
          </Reveal>
        </div>

        <div className="wiwFeeSplit">
          <Reveal className="wiwFeeCard wiwFeeCard--you" delay={220}>
            <span className="wiwFeeNum">100%</span>
            <h3>
              {t("pagesText.whatIsWrhseMerchantSections.ofYourPriceGoesTo")}
            </h3>
            <p>
              {t("pagesText.whatIsWrhseMerchantSections.paidStraightToYourOwn")}
            </p>
          </Reveal>
          <Reveal className="wiwFeeCard wiwFeeCard--us" delay={300}>
            <span className="wiwFeeNum">1.6%</span>
            <h3>
              {t("pagesText.whatIsWrhseMerchantSections.addedOnTopPaidBy")}
            </h3>
            <p>
              {t(
                "pagesText.whatIsWrhseMerchantSections.whatKeepsTheMarketplaceRunning",
              )}
            </p>
          </Reveal>
        </div>

        {/* VAT is the thing sellers most often read as a second platform
            cut, so it's stated plainly rather than left to the checkout
            breakdown to explain. */}
        <Reveal className="wiwFeeNote" delay={360}>
          <p>{t("pagesText.whatIsWrhseMerchantSections.vatOf16IsShown")}</p>
        </Reveal>
      </section>
    </>
  );
}

function WhatIsWrhseMerchantSections() {
  return (
    <>
      <SellerSection />
      <StoreVisibilitySection />
      <PinStoreSection />
      <FeesSection />
    </>
  );
}

export default WhatIsWrhseMerchantSections;
