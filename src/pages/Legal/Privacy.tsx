import React from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import LegalLayout from "./LegalLayout";

const privacyContent = (
  <>
    <p className="legalIntro">
      {i18n.t("pagesText.privacy.thisPrivacyPolicyExplainsWhat")}
    </p>

    <section>
      <h2>{i18n.t("pagesText.privacy.t1InformationWeCollect")}</h2>
      <p>
        <strong>{i18n.t("pagesText.privacy.accountInformation")}</strong>{" "}
        {i18n.t("pagesText.privacy.usernameEmailAddressAndA")}
      </p>
      <p>
        <strong>{i18n.t("pagesText.privacy.orderInformation")}</strong>{" "}
        {i18n.t("pagesText.privacy.fullNameEmailPhoneNumber")}
      </p>
      <p>
        <strong>{i18n.t("pagesText.privacy.savedDeliveryInformation")}</strong>{" "}
        {i18n.t("pagesText.privacy.savedDeliveryDetailsExplanation")}
      </p>
      <p>
        <strong>{i18n.t("pagesText.privacy.walletInformation")}</strong>{" "}
        {i18n.t("pagesText.privacy.yourPublicWalletAddressOnce")}
      </p>
      <p>
        <strong>{i18n.t("pagesText.privacy.approximateLocation")}</strong>{" "}
        {i18n.t("pagesText.privacy.weLookUpYourCountry")}
      </p>
      <p>
        <strong>{i18n.t("pagesText.privacy.mailingList")}</strong>{" "}
        {i18n.t("pagesText.privacy.ifYouSignUpTo")}{" "}
        <a href="mailto:main@habixgroup.top">
          {i18n.t("pagesText.privacy.mainHabixgroupTop")}
        </a>
        .
      </p>
      <p>
        <strong>{i18n.t("pagesText.privacy.cartData")}</strong>{" "}
        {i18n.t("pagesText.privacy.theContentsOfYourShopping")}
      </p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.privacy.t2HowWeUseThis")}</h2>
      <ul>
        <li>{i18n.t("pagesText.privacy.toCreateAndSecureYour")}</li>
        <li>{i18n.t("pagesText.privacy.toProcessOrdersAndRoute")}</li>
        <li>{i18n.t("pagesText.privacy.toVerifyWalletEligibilityBefore")}</li>
        <li>{i18n.t("pagesText.privacy.toSendOrderConfirmationsAnd")}</li>
        <li>{i18n.t("pagesText.privacy.toSendTheNewsletterOnly")}</li>
        <li>{i18n.t("pagesText.privacy.toRespondToSupportRequests")}</li>
        <li>{i18n.t("pagesText.privacy.toPreventFraudAndAbuse")}</li>
        <li>{i18n.t("pagesText.privacy.toFindAndFixErrors")}</li>
      </ul>
    </section>

    <section>
      <h2>{i18n.t("pagesText.privacy.t3WhoWeShareIt")}</h2>
      <p>{i18n.t("pagesText.privacy.weShareTheMinimumNecessary")}</p>
      <ul>
        <li>
          <strong>{i18n.t("pagesText.privacy.theStoreYouReBuying")}</strong>
          {i18n.t("pagesText.privacy.yourOrderDetailsSoThey")}
        </li>
        <li>
          <strong>{i18n.t("pagesText.privacy.ourPaymentsProcessor")}</strong>{" "}
          {i18n.t("pagesText.privacy.ivanaservertenantToBuildAndVerify")}
        </li>
        <li>
          <strong>{i18n.t("pagesText.privacy.cloudinary")}</strong>{" "}
          {i18n.t("pagesText.privacy.hostsProductImagesNoPersonal")}
        </li>
        <li>
          <strong>{i18n.t("pagesText.privacy.resend")}</strong>{" "}
          {i18n.t("pagesText.privacy.sendsTransactionalEmailsPasswordResets")}
        </li>
        <li>
          <strong>{i18n.t("pagesText.privacy.sentry")}</strong>{" "}
          {i18n.t("pagesText.privacy.receivesAnAutomaticErrorReport")}
        </li>
        <li>
          <strong>{i18n.t("pagesText.privacy.solanaRpcProviders")}</strong>{" "}
          {i18n.t("pagesText.privacy.eGAlchemyHandleThe")}
        </li>
      </ul>
      <p>{i18n.t("pagesText.privacy.weDonTSellYour")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.privacy.t4CookiesAndLocalStorage")}</h2>
      <p>{i18n.t("pagesText.privacy.weUseOneHttponlyCookie")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.privacy.t5DataRetention")}</h2>
      <p>{i18n.t("pagesText.privacy.weKeepAccountAndOrder")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.privacy.t6YourRights")}</h2>
      <p>
        {i18n.t("pagesText.privacy.youCanDeleteYourAccount")}{" "}
        <strong>
          {i18n.t("pagesText.privacy.accountSettingsRarrDeleteAccount")}
        </strong>
        {i18n.t("pagesText.privacy.thisPermanentlyRemovesYourLogin")}
      </p>
      <p>
        {i18n.t("pagesText.privacy.youCanAlsoRequestA")}{" "}
        <a href="mailto:main@habixgroup.top">
          {i18n.t("pagesText.privacy.mainHabixgroupTop")}
        </a>{" "}
        {i18n.t("pagesText.privacy.orUseTheContactLink")}
      </p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.privacy.t7ChildrenSPrivacy")}</h2>
      <p>{i18n.t("pagesText.privacy.wrhseIsNotIntendedFor")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.privacy.t8ChangesToThisPolicy")}</h2>
      <p>{i18n.t("pagesText.privacy.weLlUpdateTheLast")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.privacy.t9Contact")}</h2>
      <p>
        {i18n.t("pagesText.privacy.questionsAboutThisPolicyReach")}{" "}
        <a href="mailto:main@habixgroup.top">
          {i18n.t("pagesText.privacy.mainHabixgroupTop")}
        </a>
        .
      </p>
    </section>
  </>
);

const Privacy = () => (
  <LegalLayout
    title={i18n.t("pagesText.privacy.privacyPolicy")}
    updated="December 10, 2026"
  >
    {privacyContent}
  </LegalLayout>
);

export default Privacy;
