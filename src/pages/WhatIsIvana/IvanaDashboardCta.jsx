import React from "react";
import { Link } from "react-router-dom";
import Reveal from "../WhatIsWrhse/Reveal";
import { DASHBOARD_POINTS } from "./IvanaContent";

const IVANA_DASHBOARD_URL = "https://ivanabeta.habixgroup.top";

export default function IvanaDashboardCta() {
  return (
    <>
      <section className="wiwSection wiwSection--solana">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">The IVANA dashboard</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Your payments, <span>and only yours.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              Signing in to the dashboard pins every page to your tenant on the
              server, so a leaked dashboard key can only ever read your own
              account.
            </p>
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
          Connect your store&apos;s <span>payments.</span>
        </Reveal>
        <Reveal className="wiwCtaActions" delay={120}>
          <a
            href={IVANA_DASHBOARD_URL}
            className="wiwBtn wiwBtn--primary"
            target="_blank"
            rel="noopener noreferrer"
          >
            Get your API key
          </a>
          <Link to="/account/payments" className="wiwBtn wiwBtn--ghost">
            Payments setup on WRHSE
          </Link>
        </Reveal>
      </section>
    </>
  );
}
