import { Link } from "react-router-dom";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import Reveal from "../WhatIsWrhse/Reveal";
import AgenticAiHero from "./AgenticAiHero";
import AgenticAiSections from "./AgenticAiSections";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import "../WhatIsWrhse/WhatIsWrhse.scss";
import "./WhatIsAgenticAi.scss";

// Shares What is WRHSE's typography, spacing, reveals and reduced-motion
// behavior. Capability claims match the merchant MCP endpoint and key scopes.
export default function WhatIsAgenticAi() {
  const { t } = useTranslation();
  useDocumentMeta({
    title: i18n.t("pagesText.whatIsAgenticAi.agenticAiIntegration"),
    description: i18n.t(
      "pagesText.whatIsAgenticAi.connectCodexClaudeCodeGithub",
    ),
    path: "/agentic-ai-integration",
  });

  return (
    <main className="whatIsWrhse whatIsAgenticAi">
      <AgenticAiHero />
      <AgenticAiSections />
      <section className="wiwSection wiwCta waiCta">
        <Reveal className="wiwKicker">
          {t("pagesText.whatIsAgenticAi.yourToolsYourChoice")}
        </Reveal>
        <Reveal as="h2" className="wiwTitle wiwTitle--cta" delay={80}>
          {t("pagesText.whatIsAgenticAi.makeStoreAdmin")}{" "}
          <span>{t("pagesText.whatIsAgenticAi.lessRepetitive")}</span>
        </Reveal>
        <Reveal className="wiwLead waiCtaLead" delay={160}>
          <p>
            {t("pagesText.whatIsAgenticAi.createAScopedIntegrationConnect")}
          </p>
        </Reveal>
        <Reveal className="wiwCtaActions" delay={240}>
          <Link className="wiwBtn wiwBtn--primary" to="/account/store/agents">
            {t("pagesText.whatIsAgenticAi.openAiAgentSetup")}
          </Link>
          <Link className="wiwBtn wiwBtn--ghost" to="/account/store/docs">
            {t("pagesText.whatIsAgenticAi.readTheConnectionGuide")}
          </Link>
        </Reveal>
      </section>
    </main>
  );
}
