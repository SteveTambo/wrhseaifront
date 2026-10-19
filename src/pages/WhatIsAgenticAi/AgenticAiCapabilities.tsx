import Reveal from "../WhatIsWrhse/Reveal";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";

const CAPABILITIES = [
  {
    number: "01",
    title: i18n.t("pagesText.agenticAiCapabilities.readYourStoreData"),
    body: i18n.t("pagesText.agenticAiCapabilities.withReadStoreDataAn"),
    tag: "catalog:read",
  },
  {
    number: "02",
    title: i18n.t("pagesText.agenticAiCapabilities.preparePrivateDrafts"),
    body: i18n.t("pagesText.agenticAiCapabilities.freeAgentsCanCreateAnd"),
    tag: "catalog:draft",
  },
  {
    number: "03",
    title: i18n.t(
      "pagesText.agenticAiCapabilities.publishAndManageProductsWith",
    ),
    body: i18n.t("pagesText.agenticAiCapabilities.proCanPublishProductAnd"),
    tag: "catalog:publish · catalog:direct_publish · catalog:write",
  },
  {
    number: "04",
    title: i18n.t("pagesText.agenticAiCapabilities.updateYourStoreAndMessage"),
    body: i18n.t("pagesText.agenticAiCapabilities.freeAndProAgentsCan"),
    tag: "store:write · messages:read (Free and Pro) · messages:write (Pro)",
  },
];

export default function AgenticAiCapabilities() {
  const { t } = useTranslation();
  return (
    <section className="wiwSection waiSection--capabilities" id="capabilities">
      <div className="wiwSectionHead">
        <Reveal className="wiwKicker">
          {t("pagesText.agenticAiCapabilities.youChooseWhatItCan")}
        </Reveal>
        <Reveal as="h2" className="wiwTitle" delay={80}>
          {t("pagesText.agenticAiCapabilities.readPrepare")}{" "}
          <span>{t("pagesText.agenticAiCapabilities.thenGrow")}</span>
        </Reveal>
        <Reveal className="wiwLead" delay={160}>
          <p>
            {t("pagesText.agenticAiCapabilities.everyIntegrationStartsOnFree")}
          </p>
        </Reveal>
      </div>
      <div className="wiwFeatureGrid waiCapabilityGrid">
        {CAPABILITIES.map((capability, index) => (
          <Reveal
            className="wiwCard waiCapabilityCard"
            key={capability.tag}
            delay={index * 90}
          >
            <span className="waiCardNumber">{capability.number}</span>
            <h3>{capability.title}</h3>
            <p>{capability.body}</p>
            <code className="waiScopeTag">{capability.tag}</code>
          </Reveal>
        ))}
      </div>
      <Reveal className="wiwNote waiCapabilityNote" delay={320}>
        <p>{t("pagesText.agenticAiCapabilities.proCosts5UsdcFor")}</p>
      </Reveal>
    </section>
  );
}
