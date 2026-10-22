import React from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { Link } from "react-router-dom";
import LegalLayout from "./LegalLayout";

const Eula = () => (
  <LegalLayout
    title={i18n.t("pagesText.eula.endUserLicenseAgreement")}
    updated="August 25, 2026"
  >
    <p className="legalIntro">
      {i18n.t("pagesText.eula.thisEndUserLicenseAgreement")}{" "}
      <Link to="/terms">{i18n.t("pagesText.eula.termsOfService")}</Link> and{" "}
      <Link to="/privacy">{i18n.t("pagesText.eula.privacyPolicy")}</Link>
      {i18n.t("pagesText.eula.whichContinueToGovernYour")}
    </p>

    <section>
      <h2>{i18n.t("pagesText.eula.t1LicenseGrant")}</h2>
      <p>{i18n.t("pagesText.eula.subjectToYourComplianceWith")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.eula.t2Ownership")}</h2>
      <p>{i18n.t("pagesText.eula.theAppIncludingItsCode")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.eula.t3Restrictions")}</h2>
      <p>{i18n.t("pagesText.eula.youAgreeNotTo")}</p>
      <ul>
        <li>
          {i18n.t("pagesText.eula.reverseEngineerDecompileOrDisassemble")}
        </li>
        <li>{i18n.t("pagesText.eula.modifyRedistributeSublicenseOrCreate")}</li>
        <li>{i18n.t("pagesText.eula.useTheAppToAccess")}</li>
        <li>{i18n.t("pagesText.eula.removeOrObscureAnyProprietary")}</li>
      </ul>
    </section>

    <section>
      <h2>{i18n.t("pagesText.eula.t4ThirdPartyComponents")}</h2>
      <p>{i18n.t("pagesText.eula.theAppConnectsToThird")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.eula.t5WalletAndFinancialRisk")}</h2>
      <p>{i18n.t("pagesText.eula.theAppFacilitatesCryptocurrencyPayments")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.eula.t6Updates")}</h2>
      <p>{i18n.t("pagesText.eula.weMayReleaseUpdatesTo")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.eula.t7Termination")}</h2>
      <p>{i18n.t("pagesText.eula.thisLicenseIsEffectiveUntil")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.eula.t8DisclaimerOfWarranties")}</h2>
      <p>{i18n.t("pagesText.eula.theAppIsProvidedAs")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.eula.t9LimitationOfLiability")}</h2>
      <p>{i18n.t("pagesText.eula.toTheFullestExtentPermitted")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.eula.t10AgeRequirement")}</h2>
      <p>{i18n.t("pagesText.eula.theAppIsIntendedFor")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.eula.t11GoverningLaw")}</h2>
      <p>{i18n.t("pagesText.eula.thisEulaIsGovernedBy")}</p>
    </section>

    <section>
      <h2>{i18n.t("pagesText.eula.t12Contact")}</h2>
      <p>
        {i18n.t("pagesText.eula.questionsAboutThisEulaEmail")}{" "}
        <a href="mailto:main@habixgroup.top">
          {i18n.t("pagesText.eula.mainHabixgroupTop")}
        </a>
        .
      </p>
    </section>
  </LegalLayout>
);

export default Eula;
