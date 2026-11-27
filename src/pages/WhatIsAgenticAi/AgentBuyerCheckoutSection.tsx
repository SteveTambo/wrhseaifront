import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import Reveal from "../WhatIsWrhse/Reveal";
import BuyerMcpInstallOptions from "./BuyerMcpInstallOptions";

export default function AgentBuyerCheckoutSection() {
  const { t } = useTranslation();
  return (
    <section
      className="wiwSection waiSection--buyer-checkout"
      id="agent-buyer-checkouts"
    >
      <div className="wiwSolanaGrid waiFlowGrid">
        <div className="waiBuyerCheckoutCopy">
          <div className="wiwSectionHead wiwSectionHead--left">
            <Reveal className="wiwKicker">
              {t("pagesText.agenticAiSections.agentBuyerCheckouts")}
            </Reveal>
            <Reveal as="h2" className="wiwTitle" delay={80}>
              {t("pagesText.agenticAiSections.letAnAgentShopWith")}{" "}
              <span>{t("pagesText.agenticAiSections.yourApproval")}</span>
            </Reveal>
            <Reveal className="wiwLead" delay={160}>
              <p>
                {t("pagesText.agenticAiSections.localBuyerMcpUsesYourBurner")}
              </p>
            </Reveal>
            <Reveal className="wiwLead" delay={220}>
              <p>
                {t(
                  "pagesText.agenticAiSections.theWrhseAgentKeyOnlyAuthorizes",
                )}
              </p>
            </Reveal>
            <Reveal className="wiwLead" delay={280}>
              <p>
                {t("pagesText.agenticAiSections.devnetPrototypePublicProducts")}
              </p>
            </Reveal>
          </div>
          <Reveal className="wiwNote waiBuyerCheckoutNote" delay={340}>
            <p>
              {t("pagesText.agenticAiSections.buyerCheckoutFlowNotes")}
              <br />
              <a
                href="https://github.com/SteveTambo/wrhsebuyermcp#readme"
                target="_blank"
                rel="noreferrer"
              >
                {t("pagesText.agenticAiSections.solanaBuyerMcpGuide")}
              </a>
              {" · "}
              <a
                href="https://www.npmjs.com/package/wrhse-arc-buyer-mcp"
                target="_blank"
                rel="noreferrer"
              >
                {t("pagesText.agenticAiSections.arcBuyerMcpGuide")}
              </a>
            </p>
          </Reveal>
        </div>
        <Reveal className="waiRequestPanel waiBuyerCheckoutPanel" delay={140}>
          <div className="waiRequestPanelTop">
            <span>{t("pagesText.agenticAiSections.checkoutTestNetworks")}</span>
            <span
              className="waiRequestDot"
              aria-label={t("pagesText.agenticAiSections.connected")}
            />
          </div>
          <p className="waiRequestPrompt">
            {t("pagesText.agenticAiSections.runOneApprovedCheckout")}
          </p>
          <div className="waiRequestDivider" />
          <ol className="waiRequestSteps">
            <li>
              <span>1</span>
              <div>
                <strong>
                  {t("pagesText.agenticAiSections.enablePurchasePermission")}
                </strong>
                <small>
                  <Link to="/account/store/agents">
                    {t("pagesText.agenticAiSections.openWorkspaceAiAgents")}
                  </Link>{" "}
                  {t("pagesText.agenticAiSections.addCheckoutPurchaseToYour")}
                </small>
              </div>
            </li>
            <li>
              <span>2</span>
              <div>
                <strong>
                  {t("pagesText.agenticAiSections.configureTheLocalBuyerMcp")}
                </strong>
                <BuyerMcpInstallOptions />
              </div>
            </li>
            <li>
              <span>3</span>
              <div>
                <strong>
                  {t("pagesText.agenticAiSections.prepareAndReview")}
                </strong>
                <small>
                  {t(
                    "pagesText.agenticAiSections.checkSeatsBeforeTicketCheckout",
                  )}
                </small>
              </div>
            </li>
            <li>
              <span>4</span>
              <div>
                <strong>
                  {t("pagesText.agenticAiSections.approveAndVerify")}
                </strong>
                <small>
                  {t("pagesText.agenticAiSections.approveTheLowValuePayment")}
                </small>
              </div>
            </li>
          </ol>
          <div className="waiRequestResult">
            <span aria-hidden="true">✓</span>
            <strong>
              {t("pagesText.agenticAiSections.neverRetryAnUnclearPayment")}
            </strong>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
