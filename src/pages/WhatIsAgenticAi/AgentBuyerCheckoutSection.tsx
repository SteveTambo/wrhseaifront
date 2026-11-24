import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import Reveal from "../WhatIsWrhse/Reveal";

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
              {t("pagesText.agenticAiSections.runAutomatedBuyerTests")}{" "}
              <code>npm test</code>{" "}
              {t(
                "pagesText.agenticAiSections.testsUseMocksLiveCheckoutRequires",
              )}{" "}
              <a
                href="https://github.com/SteveTambo/wrhsebuyermcp#readme"
                target="_blank"
                rel="noreferrer"
              >
                {t("pagesText.agenticAiSections.buyerCheckoutSetupGuide")}
              </a>
            </p>
          </Reveal>
        </div>
        <Reveal className="waiRequestPanel waiBuyerCheckoutPanel" delay={140}>
          <div className="waiRequestPanelTop">
            <span>{t("pagesText.agenticAiSections.testOnDevnet")}</span>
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
                <small>
                  {t("pagesText.agenticAiSections.useNode22AndInstallThe")}{" "}
                  <code>WRHSE_BUYER_AGENT_KEY</code>{" "}
                  {t("pagesText.agenticAiSections.and")}{" "}
                  <code>WRHSE_BUYER_SOLANA_SECRET_KEY</code>.{" "}
                  {t("pagesText.agenticAiSections.runBuyerMcpSetup")}
                </small>
                <small>Codex</small>
                <pre className="waiSkillCommand waiBuyerMcpCommand">
                  <code>npx --yes wrhse-buyer-mcp@0.1.15 setup codex</code>
                </pre>
                <small>GitHub Copilot CLI</small>
                <pre className="waiSkillCommand waiBuyerMcpCommand">
                  <code>npx --yes wrhse-buyer-mcp@0.1.15 setup copilot</code>
                </pre>
                <small>
                  {t("pagesText.agenticAiSections.restartCopilotAfterSetup")}
                </small>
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
