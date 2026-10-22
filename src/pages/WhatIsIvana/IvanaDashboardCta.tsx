import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Link } from "react-router-dom";
import Reveal from "../WhatIsWrhse/Reveal";
import { DASHBOARD_POINTS } from "./IvanaContent";

const IVANA_DASHBOARD_URL = "https://ivanabeta.habixgroup.top";

export default function IvanaDashboardCta() {
  const { t } = useTranslation();
  return (
    <>
      <section className="wiwSection wiwSection--solana">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">
            {t("pagesText.ivanaDashboardCta.theIvanaDashboard")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {t("pagesText.ivanaDashboardCta.yourPayments")}{" "}
            <span>{t("pagesText.ivanaDashboardCta.andOnlyYours")}</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>{t("pagesText.ivanaDashboardCta.signingInToTheDashboard")}</p>
          </Reveal>
        </div>
        <div className="wiwFeatureGrid">
          {DASHBOARD_POINTS.map((card, i) => (
            <Reveal key={card.title} className="wiwCard" delay={i * 90}>
              <h3>{card.title}</h3>
              <p>{card.body}</p>
            </Reveal>
          ))}
        </div>
      </section>
      <section className="wiwSection wiwCta">
        <Reveal as="h2" className="wiwTitle wiwTitle--cta">
          {t("pagesText.ivanaDashboardCta.connectYourStoreS")}{" "}
          <span>payments.</span>
        </Reveal>
        <Reveal className="wiwCtaActions" delay={120}>
          <a
            href={IVANA_DASHBOARD_URL}
            className="wiwBtn wiwBtn--primary"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("pagesText.ivanaDashboardCta.getYourApiKey")}
          </a>
          <Link to="/account/payments" className="wiwBtn wiwBtn--ghost">
            {t("pagesText.ivanaDashboardCta.paymentsSetupOnWrhse")}
          </Link>
        </Reveal>
      </section>
    </>
  );
}
