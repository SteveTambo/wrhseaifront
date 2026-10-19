import { Link } from "react-router-dom";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import Reveal from "../WhatIsWrhse/Reveal";

const CONNECTION_NODES = [
  {
    number: "01",
    label: i18n.t("pagesText.agenticAiHero.yourAgent"),
    detail: i18n.t("pagesText.agenticAiHero.codexClaudeCode"),
  },
  {
    number: "02",
    label: i18n.t("pagesText.agenticAiHero.wrhseMcp"),
    detail: i18n.t("pagesText.agenticAiHero.httpsScopedKey"),
  },
  {
    number: "03",
    label: i18n.t("pagesText.agenticAiHero.yourStore"),
    detail: i18n.t("pagesText.agenticAiHero.yourTenantYourData"),
  },
];

function AgentConnectionGraphic() {
  const { t } = useTranslation();
  return (
    <div
      className="waiConnection"
      role="img"
      aria-label={t("pagesText.agenticAiHero.anAiAgentConnectsSecurely")}
    >
      <div className="waiConnectionHeader">
        <span className="waiConnectionSignal" />
        <span>{t("pagesText.agenticAiHero.wrhseMcpConnection")}</span>
        <span className="waiConnectionProtocol">
          {t("pagesText.agenticAiHero.streamableHttp")}
        </span>
      </div>
      <div className="waiConnectionNodes">
        {CONNECTION_NODES.map((node, index) => (
          <div className="waiConnectionNodeGroup" key={node.number}>
            <div
              className={`waiConnectionNode waiConnectionNode--${index + 1}`}
            >
              <span className="waiConnectionNodeNumber">{node.number}</span>
              <strong>{node.label}</strong>
              <span>{node.detail}</span>
            </div>
            {index < CONNECTION_NODES.length - 1 && (
              <span className="waiConnectionLine" aria-hidden="true">
                <i />
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="waiConnectionFooter">
        <span>{t("pagesText.agenticAiHero.authenticated")}</span>
        <span>{t("pagesText.agenticAiHero.permissionCheckedPerAction")}</span>
        <span>{t("pagesText.agenticAiHero.tenantIsolated")}</span>
      </div>
    </div>
  );
}

export default function AgenticAiHero() {
  const { t } = useTranslation();
  return (
    <section className="waiHero" aria-labelledby="wai-page-title">
      <div className="waiHeroCopy">
        <Reveal className="wiwEyebrow" delay={0}>
          <span className="waiEyebrowMark" aria-hidden="true">
            ✳
          </span>
          <span>{t("pagesText.agenticAiHero.agenticAiIntegration")}</span>
        </Reveal>
        <h1 className="wiwHeroTitle" id="wai-page-title">
          <Reveal as="span" className="wiwLine" delay={80}>
            {t("pagesText.agenticAiHero.connectAnAgent")}
          </Reveal>
          <Reveal as="span" className="wiwLine wiwLine--accent" delay={180}>
            {t("pagesText.agenticAiHero.toYourWrhseStore")}
          </Reveal>
        </h1>
        <Reveal className="wiwHeroLead" delay={280}>
          <p>{t("pagesText.agenticAiHero.wrhseLetsAMerchantConnect")}</p>
        </Reveal>
        <Reveal className="wiwHeroActions" delay={360}>
          <Link to="/account/store/agents" className="wiwBtn wiwBtn--primary">
            {t("pagesText.agenticAiHero.setUpAnIntegration")}
          </Link>
          <a href="#how-it-works" className="wiwBtn wiwBtn--ghost">
            {t("pagesText.agenticAiHero.seeHowItWorks")}
          </a>
        </Reveal>
      </div>
      <Reveal className="waiHeroStage" delay={180}>
        <AgentConnectionGraphic />
      </Reveal>
    </section>
  );
}
