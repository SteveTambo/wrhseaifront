import { Link } from "react-router-dom";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import Reveal from "../WhatIsWrhse/Reveal";
import CapabilitySection from "./AgenticAiCapabilities";

const CONNECTION_STEPS = [
  {
    title: i18n.t("pagesText.agenticAiSections.setUpYourMerchantAccount"),
    body: <>{i18n.t("pagesText.agenticAiSections.createYourStoreAndFinish")}</>,
  },
  {
    title: i18n.t("pagesText.agenticAiSections.createANamedIntegration"),
    body: (
      <>
        {i18n.t("pagesText.agenticAiSections.open")}{" "}
        <Link to="/account/store/agents">
          {i18n.t("pagesText.agenticAiSections.workspaceAiAgents")}
        </Link>
        {i18n.t("pagesText.agenticAiSections.chooseANameSuchAs")}
      </>
    ),
  },
  {
    title: i18n.t("pagesText.agenticAiSections.keepTheKeyInYour"),
    body: (
      <>
        {i18n.t("pagesText.agenticAiSections.storeTheSecretAs")}{" "}
        <code>WRHSE_AGENT_KEY</code>{" "}
        {i18n.t("pagesText.agenticAiSections.inYourOperatingSystemS")}
      </>
    ),
  },
  {
    title: i18n.t("pagesText.agenticAiSections.connectTheAgentToWrhse"),
    body: (
      <>
        {i18n.t("pagesText.agenticAiSections.configureCodexClaudeCodeOr")}{" "}
        <code>https://api.wrhse.top/mcp</code>{" "}
        {i18n.t("pagesText.agenticAiSections.overStreamableHttpAndSend")}{" "}
        <Link to="/account/store/docs">
          {i18n.t("pagesText.agenticAiSections.connectionGuide")}
        </Link>{" "}
        {i18n.t("pagesText.agenticAiSections.hasCopyableSetupForCodex")}
      </>
    ),
  },
  {
    title: i18n.t("pagesText.agenticAiSections.askForATaskAnd"),
    body: (
      <>{i18n.t("pagesText.agenticAiSections.startWithReadOnlyRequests")}</>
    ),
  },
];

function RequestFlowSection() {
  const { t } = useTranslation();
  return (
    <section className="wiwSection waiSection--flow" id="how-it-works">
      <div className="wiwSolanaGrid waiFlowGrid">
        <div className="wiwSectionHead wiwSectionHead--left">
          <Reveal className="wiwKicker">
            {t("pagesText.agenticAiSections.whatHappensBehindTheScenes")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {t("pagesText.agenticAiSections.yourRequestGoes")}{" "}
            <span>{t("pagesText.agenticAiSections.throughWrhse")}</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>{t("pagesText.agenticAiSections.yourAiApplicationSendsA")}</p>
          </Reveal>
          <Reveal className="wiwLead" delay={220}>
            <p>
              {t("pagesText.agenticAiSections.theModelHandlesTheConversation")}
            </p>
          </Reveal>
        </div>
        <Reveal className="waiRequestPanel" delay={140}>
          <div className="waiRequestPanelTop">
            <span>{t("pagesText.agenticAiSections.exampleRequest")}</span>
            <span
              className="waiRequestDot"
              aria-label={t("pagesText.agenticAiSections.connected")}
            />
          </div>
          <p className="waiRequestPrompt">
            {t("pagesText.agenticAiSections.createADraftForA")}
          </p>
          <div className="waiRequestDivider" />
          <ol className="waiRequestSteps">
            <li>
              <span>1</span>
              <div>
                <strong>{t("pagesText.agenticAiSections.authenticate")}</strong>
                <small>
                  {t("pagesText.agenticAiSections.checkKeyAndMerchantScope")}
                </small>
              </div>
            </li>
            <li>
              <span>2</span>
              <div>
                <strong>{t("pagesText.agenticAiSections.validate")}</strong>
                <small>
                  {t("pagesText.agenticAiSections.applyWrhseListingRules")}
                </small>
              </div>
            </li>
            <li>
              <span>3</span>
              <div>
                <strong>
                  {t("pagesText.agenticAiSections.savePrivateDraft")}
                </strong>
                <small>
                  {t("pagesText.agenticAiSections.returnItsDraftDetailsTo")}
                </small>
              </div>
            </li>
          </ol>
          <div className="waiRequestResult">
            <span aria-hidden="true">✓</span>
            <strong>
              {t("pagesText.agenticAiSections.savedToYourDraftsTab")}
            </strong>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function CartLinkSection() {
  const { t } = useTranslation();
  return (
    <section className="wiwSection waiSection--cart-link" id="cart-links">
      <div className="wiwSolanaGrid waiFlowGrid">
        <div className="wiwSectionHead wiwSectionHead--left">
          <Reveal className="wiwKicker">
            {t("pagesText.agenticAiSections.customerCheckoutLinks")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {t("pagesText.agenticAiSections.turnARequestInto")}{" "}
            <span>{t("pagesText.agenticAiSections.aReadyToReviewCart")}</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>{t("pagesText.agenticAiSections.freeAndProCartLinks")}</p>
          </Reveal>
          <Reveal className="wiwLead" delay={220}>
            <p>{t("pagesText.agenticAiSections.theBuyerOpensTheLink")}</p>
          </Reveal>
        </div>
        <Reveal className="waiRequestPanel" delay={140}>
          <div className="waiRequestPanelTop">
            <span>{t("pagesText.agenticAiSections.tryAsking")}</span>
            <span
              className="waiRequestDot"
              aria-label={t("pagesText.agenticAiSections.connected")}
            />
          </div>
          <p className="waiRequestPrompt">
            {t("pagesText.agenticAiSections.findOrbitCinemaAndAdd")}
          </p>
          <div className="waiRequestDivider" />
          <ol className="waiRequestSteps">
            <li>
              <span>1</span>
              <div>
                <strong>{t("pagesText.agenticAiSections.findTheStore")}</strong>
                <small>
                  {t("pagesText.agenticAiSections.searchApprovedPublicStores")}
                </small>
              </div>
            </li>
            <li>
              <span>2</span>
              <div>
                <strong>
                  {t("pagesText.agenticAiSections.addTheProducts")}
                </strong>
                <small>
                  {t("pagesText.agenticAiSections.checkStoreAndCartRules")}
                </small>
              </div>
            </li>
            <li>
              <span>3</span>
              <div>
                <strong>
                  {t("pagesText.agenticAiSections.shareCheckout")}
                </strong>
                <small>
                  {t("pagesText.agenticAiSections.returnAFilledCartLink")}
                </small>
              </div>
            </li>
          </ol>
          <div className="waiRequestResult">
            <span aria-hidden="true">✓</span>
            <strong>
              {t("pagesText.agenticAiSections.checkoutLinkReady")}
            </strong>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function AgentBuyerCheckoutSection() {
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
                href="https://github.com/SteveTambo/wrhseaifront/blob/main/tools/wrhse-buyer-mcp/README.md"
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
                  <code>tools/wrhse-buyer-mcp</code>.{" "}
                  {t("pagesText.agenticAiSections.setOnlyTheAgentAndBurner")}{" "}
                  <code>WRHSE_BUYER_AGENT_KEY</code>{" "}
                  {t("pagesText.agenticAiSections.and")}{" "}
                  <code>WRHSE_BUYER_SOLANA_SECRET_KEY</code>.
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
                    "pagesText.agenticAiSections.chooseAPublicNonTicketProduct",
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

function ConnectionStepsSection() {
  const { t } = useTranslation();
  return (
    <section className="wiwSection waiSection--steps" id="connect">
      <div className="wiwSectionHead">
        <Reveal className="wiwKicker">
          {t("pagesText.agenticAiSections.connectInAFewSteps")}
        </Reveal>
        <Reveal as="h2" className="wiwTitle" delay={80}>
          {t("pagesText.agenticAiSections.fromMerchantSetup")}{" "}
          <span>{t("pagesText.agenticAiSections.toAReviewedDraft")}</span>
        </Reveal>
        <Reveal className="wiwLead" delay={160}>
          <p>{t("pagesText.agenticAiSections.useTheSameWrhseMcp")}</p>
        </Reveal>
      </div>
      <ol className="wiwDoorSteps waiConnectionSteps">
        {CONNECTION_STEPS.map((step, index) => (
          <Reveal
            as="li"
            className="wiwDoorStep"
            delay={index * 70}
            key={step.title}
          >
            <span className="wiwDoorNum" aria-hidden="true">
              {index + 1}
            </span>
            <div>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </div>
          </Reveal>
        ))}
      </ol>
      <Reveal className="wiwNote waiKeyNote" delay={420}>
        <p>{t("pagesText.agenticAiSections.ifYouChangeOrRotate")}</p>
      </Reveal>
    </section>
  );
}

function SafetySection() {
  const { t } = useTranslation();
  return (
    <section className="wiwSection waiSection--safety" id="security">
      <div className="wiwSectionHead">
        <Reveal className="wiwKicker">
          {t("pagesText.agenticAiSections.builtAroundMerchantControl")}
        </Reveal>
        <Reveal as="h2" className="wiwTitle" delay={80}>
          {t("pagesText.agenticAiSections.yourKey")}{" "}
          <span>{t("pagesText.agenticAiSections.yourStoreYourCall")}</span>
        </Reveal>
      </div>
      <div className="wiwFeatureGrid waiSafetyGrid">
        <Reveal className="wiwCard" delay={0}>
          <h3>{t("pagesText.agenticAiSections.storeScopedAccess")}</h3>
          <p>{t("pagesText.agenticAiSections.merchantRecordsAreBoundTo")}</p>
        </Reveal>
        <Reveal className="wiwCard" delay={90}>
          <h3>{t("pagesText.agenticAiSections.secretsAreNotReusableIn")}</h3>
          <p>{t("pagesText.agenticAiSections.wrhseShowsTheKeyOnly")}</p>
        </Reveal>
        <Reveal className="wiwCard" delay={180}>
          <h3>{t("pagesText.agenticAiSections.publishingIsOptIn")}</h3>
          <p>{t("pagesText.agenticAiSections.draftCreationDoesNotMake")}</p>
        </Reveal>
      </div>
    </section>
  );
}

function ProductPhotoSkillSection() {
  const { t } = useTranslation();
  return (
    <section
      className="wiwSection waiSection--product-photo"
      id="product-photo-skill"
    >
      <div className="wiwSectionHead">
        <Reveal className="wiwKicker">
          {t("pagesText.agenticAiSections.creativeToolsForYourCatalog")}
        </Reveal>
        <Reveal as="h2" className="wiwTitle" delay={80}>
          {t("pagesText.agenticAiSections.giveProductPhotos")}{" "}
          <span>{t("pagesText.agenticAiSections.theWrhseLook")}</span>
        </Reveal>
        <Reveal className="wiwLead" delay={160}>
          <p>{t("pagesText.agenticAiSections.theWrhseProductPhotoStyler")}</p>
        </Reveal>
      </div>

      <div className="wiwFeatureGrid waiProductPhotoGrid">
        <Reveal className="wiwCard waiCapabilityCard" delay={0}>
          <span className="waiCardNumber">
            {t("pagesText.agenticAiSections.t01Install")}
          </span>
          <h3>{t("pagesText.agenticAiSections.addTheSkillToCodex")}</h3>
          <p>{t("pagesText.agenticAiSections.runThisInATerminal")}</p>
          <pre className="waiSkillCommand">
            <code>npx --yes wrhse-product-photo-styler@latest --codex</code>
          </pre>
          <p className="waiSkillUpdate">
            {t("pagesText.agenticAiSections.ifItIsAlreadyInstalled")}{" "}
            <code>--force</code>{" "}
            {t("pagesText.agenticAiSections.toUpdateItStartA")}
          </p>
          <div className="waiSkillLinks">
            <a
              href="https://www.npmjs.com/package/wrhse-product-photo-styler"
              target="_blank"
              rel="noreferrer"
            >
              {t("pagesText.agenticAiSections.npmPackage")}
            </a>
            <a
              href="https://github.com/SteveTambo/wrhseimageskill"
              target="_blank"
              rel="noreferrer"
            >
              {t("pagesText.agenticAiSections.sourceAndReleases")}
            </a>
          </div>
        </Reveal>

        <Reveal className="wiwCard waiCapabilityCard" delay={90}>
          <span className="waiCardNumber">
            {t("pagesText.agenticAiSections.t02Create")}
          </span>
          <h3>{t("pagesText.agenticAiSections.giveItAProductPhoto")}</h3>
          <p>
            {t("pagesText.agenticAiSections.inANewCodexSession")}{" "}
            <code>$wrhse-product-photo-styler</code>
            {t("pagesText.agenticAiSections.askForCleanupOnlyIf")}
          </p>
          <p className="waiSkillPrompt">
            {t("pagesText.agenticAiSections.useTheWrhseProductPhoto")}
          </p>
          <p>{t("pagesText.agenticAiSections.theAgentNeedsAnImage")}</p>
        </Reveal>

        <Reveal className="wiwCard waiCapabilityCard" delay={180}>
          <span className="waiCardNumber">
            {t("pagesText.agenticAiSections.t03Review")}
          </span>
          <h3>{t("pagesText.agenticAiSections.checkItBeforeUploading")}</h3>
          <p>{t("pagesText.agenticAiSections.compareThePreviewWithThe")}</p>
          <p>{t("pagesText.agenticAiSections.theSkillCreatesAPreview")}</p>
        </Reveal>
      </div>

      <Reveal className="wiwNote waiPhotoSkillNote" delay={280}>
        <p>
          {t("pagesText.agenticAiSections.thisSkillCurrentlyWorksOnly")}{" "}
          <a
            href="https://github.com/SteveTambo/wrhseimageskill#readme"
            target="_blank"
            rel="noreferrer"
          >
            {t("pagesText.agenticAiSections.installationGuide")}
          </a>
          .
        </p>
      </Reveal>
    </section>
  );
}

export default function AgenticAiSections() {
  return (
    <>
      <CapabilitySection />
      <CartLinkSection />
      <AgentBuyerCheckoutSection />
      <RequestFlowSection />
      <ConnectionStepsSection />
      <ProductPhotoSkillSection />
      <SafetySection />
    </>
  );
}
