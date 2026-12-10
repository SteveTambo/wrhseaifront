import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import BuyerMcpInstallOptions from "../WhatIsAgenticAi/BuyerMcpInstallOptions";
import "../StoreSetup/MerchantDocs.scss";

export default function CustomerAgentDocs() {
  const { t } = useTranslation();
  return (
    <main className="merchantDocs customerAgentDocs">
      <header className="merchantDocsHeader">
        <div>
          <span className="merchantDocsEyebrow">
            {t("customerWorkspace.workspace")}
          </span>
          <h1>{t("customerWorkspace.instructionsTitle")}</h1>
          <p>{t("customerWorkspace.instructionsSummary")}</p>
        </div>
        <div className="merchantDocsHeaderArt" aria-hidden="true">
          <span className="merchantDocsHeaderPlanet" />
          <span className="merchantDocsHeaderOrbit" />
          <span className="merchantDocsHeaderMark">
            <MenuBookOutlinedIcon />
          </span>
          <span className="merchantDocsHeaderSpark merchantDocsHeaderSpark--one">
            <SmartToyOutlinedIcon />
          </span>
        </div>
      </header>
      <section className="customerAgentDocsContent">
        <h2>{t("customerWorkspace.connectAgent")}</h2>
        <p>{t("customerWorkspace.agentSecurity")}</p>
        <ol>
          <li>{t("customerWorkspace.stepCreateKey")}</li>
          <li>{t("customerWorkspace.stepConfigure")}</li>
          <li>{t("customerWorkspace.stepApprove")}</li>
        </ol>
        <BuyerMcpInstallOptions />
      </section>
    </main>
  );
}
