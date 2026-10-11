// @ts-nocheck
import React from "react";
import { Link } from "react-router-dom";
import Reveal from "../WhatIsWrhse/Reveal";
import { TagGlyph } from "../WhatIsWrhse/WhatIsWrhseGraphics";
import {
  SettlementGraphic,
  SplitGraphic,
  ScanGraphic,
  KeyGraphic,
  IVANA_POINTS,
  PAYMENT_STEPS,
  SCAN_STEPS,
  SCAN_USES,
  SCAN_SNIPPET,
  KEY_STEPS,
  SAFEGUARDS,
  CHAIN_STEPS,
  CHAIN_CHIPS,
  DASHBOARD_POINTS,
} from "./IvanaGraphics";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import "../WhatIsWrhse/WhatIsWrhse.scss";
import "./WhatIsIvana.scss";

const IVANA_DASHBOARD_URL = "https://ivanabeta.habixgroup.top";
const CHECKOUT_SDK_URL = "https://github.com/SteveTambo/ivana-checkout-sdk";

// Shares What is WRHSE's stylesheet and reveal motion, so the two read as
// one set. Claims follow ivanaservertenant's README and the IVANA
// dashboard; keep them in step.
function WhatIsIvana() {
  useDocumentMeta({
    title: "What is IVANA",
    description:
      "IVANA is the non-custodial payments engine behind WRHSE checkout: Solana first, with USDC on Base and Polygon too. It prices, screens, builds and verifies every payment, and pays each party straight to its own wallet.",
    path: "/what-is-ivana",
  });

  return (
    <div className="whatIsWrhse whatIsIvana">
      {/* ------------------------------------------------------------ Hero */}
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
              buyer checks out, IVANA prices the order, screens the wallet,
              writes one Solana transaction that pays everyone owed a share, and
              checks on chain that it really happened. It never holds the money
              while it does any of that.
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

      {/* ------------------------------------------------------ What it is */}
      <section className="wiwSection wiwSection--discover">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Non-custodial by design</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            It moves nothing <span>it doesn&apos;t have to.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              IVANA writes and checks the payment, and the buyer&apos;s wallet
              does the paying. There is no IVANA account where money waits, no
              balance to top up and no payout run. That is why a WRHSE merchant
              is paid the moment the buyer approves.
            </p>
          </Reveal>
        </div>

        <div className="wiwFeatureGrid">
          {IVANA_POINTS.map((card, i) => (
            <Reveal key={card.title} className="wiwCard" delay={i * 90}>
              <h3>{card.title}</h3>
              <p>{card.body}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------- How it works */}
      <section className="wiwSection wiwSection--solana" id="how">
        <div className="wiwSolanaGrid">
          <div className="wiwSectionHead wiwSectionHead--left">
            <Reveal className="wiwKicker">How a payment works</Reveal>
            <Reveal as="h2" className="wiwTitle" delay={80}>
              Five steps, <span>one signature.</span>
            </Reveal>
            <Reveal className="wiwLead" delay={160}>
              <p>
                Everything before the signature happens on servers, and
                everything after it is checked against the chain. The buyer does
                exactly one thing: approve the total in their own wallet.
              </p>
            </Reveal>
            <Reveal className="wiwLead" delay={220}>
              <p>
                Prices, wallets and fees come from IVANA&apos;s own records,
                never from the browser. A tampered cart can&apos;t change what
                is charged or where it goes.
              </p>
            </Reveal>

            <Reveal className="wiwWalletRow" delay={300}>
              <span className="wiwWalletChip">USDC</span>
              <span className="wiwWalletChip">USDT</span>
              <span className="wiwWalletChip">$HBX</span>
              <span className="wiwWalletChip">Solana</span>
            </Reveal>
          </div>

          <Reveal className="wiwFlow" delay={120}>
            <ol className="wiwFlowList">
              {PAYMENT_STEPS.map((step) => (
                <li className="wiwFlowStep" key={step.title}>
                  <span className="wiwFlowDot" aria-hidden="true" />
                  <div>
                    <strong>{step.title}</strong>
                    <p>{step.body}</p>
                  </div>
                </li>
              ))}
              <span className="wiwFlowLine" aria-hidden="true" />
            </ol>
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------ Scan to pay */}
      <section className="wiwSection wivSection--scan" id="scan">
        <div className="wivScanGrid">
          <div className="wiwSectionHead wiwSectionHead--left">
            <Reveal className="wiwKicker">Scan to pay</Reveal>
            <Reveal as="h2" className="wiwTitle" delay={80}>
              No wallet on the screen? <span>Scan the code.</span>
            </Reveal>
            <Reveal className="wiwLead" delay={160}>
              <p>
                IVANA also takes payment by Solana Pay QR code. The buyer scans
                it with the wallet on their phone and approves there, so the
                device at the till never needs a wallet. WRHSE desktop checkout
                uses it today.
              </p>
            </Reveal>
            <Reveal className="wiwLead" delay={220}>
              <p>
                It is the same payment underneath: the same prices, the same
                wallet screening, the same legs and the same on-chain check.
                Only the way the buyer reaches the wallet is different.
              </p>
            </Reveal>

            <Reveal className="wiwWalletRow" delay={300}>
              {SCAN_USES.map((use) => (
                <span className="wiwWalletChip" key={use}>
                  {use}
                </span>
              ))}
            </Reveal>
          </div>

          <Reveal className="wivScanStage" delay={120}>
            <ScanGraphic />
          </Reveal>
        </div>

        <ol className="wiwDoorSteps wivScanSteps">
          {SCAN_STEPS.map((step, i) => (
            <Reveal
              as="li"
              key={step.title}
              className="wiwDoorStep"
              delay={120 + i * 70}
            >
              <span className="wiwDoorNum" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            </Reveal>
          ))}
        </ol>

        <Reveal className="wivScanDev" delay={200}>
          <h3>Building on IVANA?</h3>
          <p>
            The open checkout SDK, <code>@habix/ivana-checkout</code>, does the
            same in two calls. See{" "}
            <a
              href={CHECKOUT_SDK_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              the SDK on GitHub
            </a>{" "}
            for the full flow.
          </p>
          <pre className="wivCode">
            <code>{SCAN_SNIPPET}</code>
          </pre>
        </Reveal>
      </section>

      {/* -------------------------------------------------- More networks */}
      <section className="wiwSection wiwSection--door" id="networks">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">More networks</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Solana first. <span>Base and Polygon too.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              Buyers who use Phantom can also pay in USDC on Base or Polygon.
              The merchant adds one 0x address in the IVANA dashboard, and the
              same address receives on every one of those networks. The payment
              is still split at checkout and paid straight to each party, and
              IVANA still holds nothing.
            </p>
          </Reveal>
          <Reveal className="wiwLead" delay={220}>
            <p>
              The difference is the number of approvals. On Solana the whole
              split is one transaction and one signature. On Base and Polygon
              each share is its own transfer, so most wallets ask once per
              share. That is why Solana stays the default.
            </p>
          </Reveal>
          <Reveal className="wiwWalletRow" delay={300}>
            {CHAIN_CHIPS.map((chip) => (
              <span className="wiwWalletChip" key={chip}>
                {chip}
              </span>
            ))}
          </Reveal>
        </div>

        <ol className="wiwDoorSteps">
          {CHAIN_STEPS.map((step, i) => (
            <Reveal
              as="li"
              key={step.title}
              className="wiwDoorStep"
              delay={120 + i * 70}
            >
              <span className="wiwDoorNum" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            </Reveal>
          ))}
        </ol>

        <Reveal className="wiwFeeNote" delay={200}>
          <p>
            WRHSE runs on test networks for now (Solana devnet, Base Sepolia and
            Polygon Amoy), so no real money moves.
          </p>
        </Reveal>
      </section>

      {/* ---------------------------------------------------- The split */}
      <section className="wiwSection wivSection--split">
        <div className="wivSplitGrid">
          <div className="wiwSectionHead wiwSectionHead--left">
            <Reveal className="wiwKicker">Settlement</Reveal>
            <Reveal as="h2" className="wiwTitle" delay={80}>
              Every share, <span>paid at once.</span>
            </Reveal>
            <Reveal className="wiwLead" delay={160}>
              <p>
                Take the receipt from What is WRHSE: two items worth $150.00.
                IVANA adds the 16% VAT and the 1.6% platform fee, and the buyer
                approves $176.40. The same transaction then pays three wallets:
                the store, the tax authority and the platform.
              </p>
            </Reveal>
            <Reveal className="wiwLead" delay={220}>
              <p>
                Selling consignment? The supplier&apos;s share of the sale goes
                as its own leg to their wallet, at the payout rate you set, the
                moment their item sells.
              </p>
            </Reveal>
          </div>

          <Reveal className="wivSplitStage" delay={120}>
            <SplitGraphic />
          </Reveal>
        </div>
      </section>

      {/* -------------------------------------------------- API key setup */}
      <section className="wiwSection wiwSection--door" id="api-key">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">For merchants</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Set up your <span>payments API key.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              Your tenant API key tells IVANA which merchant a payment belongs
              to, so the money lands in your wallets and the order lands in your
              dashboard. You get it from IVANA once, and you give it to WRHSE
              once.
            </p>
          </Reveal>
        </div>

        <Reveal className="wivKeyFigure" delay={120}>
          <KeyGraphic />
        </Reveal>

        <ol className="wiwDoorSteps wivKeySteps">
          {KEY_STEPS.map((step, i) => (
            <Reveal
              as="li"
              key={step.title}
              className="wiwDoorStep"
              delay={120 + i * 70}
            >
              <span className="wiwDoorNum" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </div>
            </Reveal>
          ))}
        </ol>

        <Reveal className="wiwFeeNote" delay={200}>
          <p>
            Treat the key like a password. It can create payments for your
            store, so it belongs on a server or in WRHSE&apos;s Payments setup,
            never in a web page, a code repository or a chat. If it&apos;s lost
            or you think someone else has seen it, rotate it.
          </p>
        </Reveal>
      </section>

      {/* ------------------------------------------------------ Safeguards */}
      <section className="wiwSection wivSection--safe">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Safeguards</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Checked at <span>every step.</span>
          </Reveal>
        </div>

        <div className="wiwFeatureGrid">
          {SAFEGUARDS.map((card, i) => (
            <Reveal key={card.title} className="wiwCard" delay={i * 90}>
              <h3>{card.title}</h3>
              <p>{card.body}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------- Dashboard */}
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

      {/* ------------------------------------------------------------- CTA */}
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
    </div>
  );
}

export default WhatIsIvana;
