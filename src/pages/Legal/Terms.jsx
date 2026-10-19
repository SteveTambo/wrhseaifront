import React from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import LegalLayout from "./LegalLayout";

const termsContent = (
  <>
    <p className="legalIntro">
      {i18n.t("pagesText.terms.theseTermsOfServiceTerms")}
    </p>

    <section>
      <h2>{i18n.t("pagesText.terms.t1WhatWrhseIs")}</h2>
      <p>{i18n.t("pagesText.terms.wrhseIsAWeb3Marketplace")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.terms.t2EligibilityAndAccounts")}</h2>
      <p>{i18n.t("pagesText.terms.youMustBeAtLeast")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.terms.t3WalletsAndPayments")}</h2>
      <p>{i18n.t("pagesText.terms.purchasesArePaidForUsing")}</p>
      <p>
        {i18n.t("pagesText.terms.blockchainTransactionsAreIrreversibleOnc")}
      </p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.terms.t4OrdersDeliveryAndReturns")}</h2>
      <p>{i18n.t("pagesText.terms.onceYouCompleteCheckoutYour")}</p>
      <p>
        <strong>{i18n.t("pagesText.terms.wrhseDoesNotShipAnything")}</strong>{" "}
        {i18n.t("pagesText.terms.weOperateTheMarketplaceAnd")}
      </p>
      <p>{i18n.t("pagesText.terms.thisMeansTheStoreNot")}</p>
      <p>{i18n.t("pagesText.terms.ifYouReCollectingAn")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.terms.t5MerchantAccounts")}</h2>
      <p>{i18n.t("pagesText.terms.ifYouRegisterAsA")}</p>
      <p>
        <strong>Fees.</strong> {i18n.t("pagesText.terms.wrhseChargesA16")}
      </p>
      <p>
        <strong>{i18n.t("pagesText.terms.deliveryIsEntirelyYoursTo")}</strong>{" "}
        {i18n.t("pagesText.terms.wrhseProvidesNoShippingService")}
      </p>
      <p>{i18n.t("pagesText.terms.youAreAlsoResponsibleFor")}</p>
      <p>{i18n.t("pagesText.terms.anOrderIsMarkedDelivered")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.terms.t6ProhibitedConduct")}</h2>
      <ul>
        <li>{i18n.t("pagesText.terms.listingCounterfeitStolenOrIllegal")}</li>
        <li>{i18n.t("pagesText.terms.attemptingToCircumventDisableOr")}</li>
        <li>{i18n.t("pagesText.terms.usingThePlatformForMoney")}</li>
        <li>{i18n.t("pagesText.terms.impersonatingAnotherPersonOrEntity")}</li>
        <li>
          {i18n.t("pagesText.terms.scrapingReverseEngineeringOrReselling")}
        </li>
      </ul>
    </section>

    <section>
      <h2>{i18n.t("pagesText.terms.t7Disclaimers")}</h2>
      <p>{i18n.t("pagesText.terms.thePlatformIsProvidedAs")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.terms.t8LimitationOfLiability")}</h2>
      <p>{i18n.t("pagesText.terms.toTheFullestExtentPermitted")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.terms.t9ChangesAndTermination")}</h2>
      <p>{i18n.t("pagesText.terms.weMayUpdateTheseTerms")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.terms.t10GoverningLaw")}</h2>
      <p>{i18n.t("pagesText.terms.theseTermsAreGovernedBy")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.terms.t11Contact")}</h2>
      <p>
        {i18n.t("pagesText.terms.questionsAboutTheseTermsReach")}{" "}
        <a href="mailto:main@habixgroup.top">
          {i18n.t("pagesText.terms.mainHabixgroupTop")}
        </a>
        .
      </p>
    </section>
  </>
);

const Terms = () => (
  <LegalLayout
    title={i18n.t("pagesText.terms.termsOfService")}
    updated="October 5, 2026"
  >
    {termsContent}
  </LegalLayout>
);

export default Terms;
