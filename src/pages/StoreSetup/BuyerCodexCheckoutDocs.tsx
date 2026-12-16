import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import MerchantAgentCodeSnippet from "./MerchantAgentCodeSnippet";

export default function BuyerCodexCheckoutDocs() {
  const { t } = useTranslation();

  return (
    <section
      className="merchantDocsAgentInstructions"
      aria-labelledby="buyer-checkout-title"
    >
      <div className="merchantDocsAgentSectionHeading">
        <span>03</span>
        <div>
          <span className="merchantDocsAgentKicker">
            {t("merchant.merchantAgentDocsGuide.buyerCheckoutForCodex")}
          </span>
          <h3 id="buyer-checkout-title">
            {t("merchant.merchantAgentDocsGuide.setUpTheBuyerCheckoutMcp")}
          </h3>
        </div>
      </div>
      <p>{t("merchant.merchantAgentDocsGuide.buyerCheckoutIntro")}</p>
      <ol>
        <li>{t("merchant.merchantAgentDocsGuide.buyerCheckoutStepOne")}</li>
        <li>{t("merchant.merchantAgentDocsGuide.buyerCheckoutStepTwo")}</li>
        <li>{t("merchant.merchantAgentDocsGuide.buyerCheckoutStepThree")}</li>
      </ol>
      <MerchantAgentCodeSnippet
        label="Codex"
        code="npx --yes wrhse-buyer-mcp@0.4.1 setup codex"
      />
      <MerchantAgentCodeSnippet
        label="GitHub Copilot CLI"
        code="npx --yes wrhse-buyer-mcp@0.4.1 setup copilot"
      />
      <MerchantAgentCodeSnippet
        label="Grok Build"
        code="npx --yes wrhse-buyer-mcp@0.4.1 setup grok"
      />
      <p className="merchantDocsAgentRestart">
        {t("merchant.merchantAgentDocsGuide.buyerCheckoutRestartCodex")}
      </p>
      <aside className="merchantDocsAgentSafety" role="note">
        <strong>
          {t("merchant.merchantAgentDocsGuide.buyerCheckoutSafetyTitle")}
        </strong>{" "}
        {t("merchant.merchantAgentDocsGuide.buyerCheckoutSafetyCopy")}
      </aside>
    </section>
  );
}
