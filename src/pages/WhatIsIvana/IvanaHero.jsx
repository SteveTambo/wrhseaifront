import React from "react";
import Reveal from "../WhatIsWrhse/Reveal";
import { TagGlyph } from "../WhatIsWrhse/WhatIsWrhseGraphics";
import { SettlementGraphic } from "./IvanaGraphics";

const IVANA_DASHBOARD_URL = "https://ivanabeta.habixgroup.top";

export default function IvanaHero() {
  return (
    <section className="wiwHero">
      <div className="wiwHeroInner">
        <Reveal className="wiwEyebrow" delay={0}>
          <TagGlyph className="wiwEyebrowIcon" />
          <span>What is IVANA</span>
        </Reveal>
        <h1 className="wiwHeroTitle">
          <Reveal as="span" className="wiwLine" delay={80}>
            The engine behind
          </Reveal>
          <Reveal as="span" className="wiwLine wiwLine--accent" delay={180}>
            every checkout.
          </Reveal>
        </h1>
        <Reveal className="wiwHeroLead" delay={300}>
          <p>
            IVANA is the payments engine Habix Group built for WRHSE. When a
            buyer checks out, IVANA prices the order, screens the wallet, writes
            one Solana transaction that pays everyone owed a share, and checks
            on chain that it really happened. It never holds the money while it
            does any of that.
          </p>
        </Reveal>
        <Reveal className="wiwHeroActions" delay={420}>
          <a
            href={IVANA_DASHBOARD_URL}
            className="wiwBtn wiwBtn--primary"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open the IVANA dashboard
          </a>
          <a href="#how" className="wiwBtn wiwBtn--ghost">
            How it works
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
