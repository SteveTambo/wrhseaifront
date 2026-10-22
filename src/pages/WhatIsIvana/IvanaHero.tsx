import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import Reveal from "../WhatIsWrhse/Reveal";
import { TagGlyph } from "../WhatIsWrhse/WhatIsWrhseGraphics";
import { SettlementGraphic } from "./IvanaGraphics";

const IVANA_DASHBOARD_URL = "https://ivanabeta.habixgroup.top";

export default function IvanaHero() {
  const { t } = useTranslation();
  return (
    <section className="wiwHero">
      <div className="wiwHeroInner">
        <Reveal className="wiwEyebrow" delay={0}>
          <TagGlyph className="wiwEyebrowIcon" />
          <span>{t("pagesText.ivanaHero.whatIsIvana")}</span>
        </Reveal>
        <h1 className="wiwHeroTitle">
          <Reveal as="span" className="wiwLine" delay={80}>
            {t("pagesText.ivanaHero.theEngineBehind")}
          </Reveal>
          <Reveal as="span" className="wiwLine wiwLine--accent" delay={180}>
            {t("pagesText.ivanaHero.everyCheckout")}
          </Reveal>
        </h1>
        <Reveal className="wiwHeroLead" delay={300}>
          <p>{t("pagesText.ivanaHero.ivanaIsThePaymentsEngine")}</p>
        </Reveal>
        <Reveal className="wiwHeroActions" delay={420}>
          <a
            href={IVANA_DASHBOARD_URL}
            className="wiwBtn wiwBtn--primary"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("pagesText.ivanaHero.openTheIvanaDashboard")}
          </a>
          <a href="#how" className="wiwBtn wiwBtn--ghost">
            {t("pagesText.ivanaHero.howItWorks")}
          </a>
        </Reveal>
      </div>
      <Reveal className="wiwHeroStage wivHeroStage" delay={200}>
        <SettlementGraphic />
      </Reveal>
      <div className="wiwScrollHint" aria-hidden="true">
        <span />
      </div>
    </section>
  );
}
