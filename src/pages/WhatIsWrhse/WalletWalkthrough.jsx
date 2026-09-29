// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import Reveal from "./Reveal";
import { Phone, WALLET_HANDOFF } from "./WhatIsWrhseGraphics";
export default function WalletWalkthrough({ countries }) {
  return (
    <section className="wiwSection wiwSection--solana" id="how">
      <div className="wiwSolanaGrid">
        <div className="wiwSectionHead wiwSectionHead--left">
          <Reveal className="wiwKicker">On Solana</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Your wallet, <span>your money.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              Checkout is a transfer you sign yourself. Connect Phantom or
              Solflare on the web, or your Mobile Wallet on Android, approve the
              payment, and it settles on Solana mainnet in a couple of seconds.
            </p>
          </Reveal>
          <Reveal className="wiwLead" delay={220}>
            <p>
              WRHSE never sees a card number, because there isn't one, and it
              never holds your keys. Every order links out to its transaction on
              Solscan, so the receipt isn't something you have to take our word
              for.
            </p>
          </Reveal>

          <Reveal className="wiwWalletRow" delay={300}>
            <span className="wiwWalletChip">Phantom</span>
            <span className="wiwWalletChip">Solflare</span>
            <span className="wiwWalletChip">Mobile Wallet</span>
          </Reveal>
        </div>

        <Reveal className="wiwFlow" delay={120}>
          <ol className="wiwFlowList">
            <li className="wiwFlowStep">
              <span className="wiwFlowDot" aria-hidden="true" />
              <div>
                <strong>Connect</strong>
                <p>Your wallet is the account. Nothing to top up first.</p>
              </div>
            </li>
            <li className="wiwFlowStep">
              <span className="wiwFlowDot" aria-hidden="true" />
              <div>
                <strong>Fill your cart</strong>
                <p>
                  Add from as many storefronts as you like, then check out once.
                </p>
              </div>
            </li>
            <li className="wiwFlowStep">
              <span className="wiwFlowDot" aria-hidden="true" />
              <div>
                <strong>Pay in USDC</strong>
                <p>
                  Or $HBX. You approve the exact amount in your own wallet.
                  nothing is charged to you afterwards.
                </p>
              </div>
            </li>
            <li className="wiwFlowStep">
              <span className="wiwFlowDot" aria-hidden="true" />
              <div>
                <strong>Download your receipt</strong>
                <p>
                  A PDF with the order, the items, VAT and the total, plus the
                  Solana transaction signature that paid for it, with its
                  Solscan link. Proof of payment you can hand to an accountant
                  or an auditor and have them verify on chain themselves. It
                  also carries the QR you show to collect the order, so keep it.
                </p>
              </div>
            </li>
            <li className="wiwFlowStep">
              <span className="wiwFlowDot" aria-hidden="true" />
              <div>
                <strong>They take it from there</strong>
                <p>
                  Your details go to the storefront you bought from, to ship it,
                  fit it, or put you on the door. Collecting in person? They
                  scan the QR on your receipt as they hand it over, and
                  that&apos;s what closes the order.
                </p>
              </div>
            </li>
            <span className="wiwFlowLine" aria-hidden="true" />
          </ol>
        </Reveal>
      </div>

      {/* The mobile hand-off. It earns its own block because it's the
            one part of checkout that looks different on a phone, and
            "Open in Phantom" is easy to read as being sent off somewhere
            else. The point is the opposite: the page comes with you.
            Both mocks are HTML and CSS like the rest of the page, so
            neither can go stale against a wallet release the way a
            screenshot of Phantom would. */}
      <div className="wiwHandoff">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">On a phone</Reveal>
          <Reveal as="h3" className="wiwTitle wiwTitle--sub" delay={80}>
            The wallet opens WRHSE, <span>not the other way round.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={140}>
            <p>
              Tapping <strong>Open in Phantom</strong> or{" "}
              <strong>Open in Solflare</strong> follows that wallet&apos;s deep
              link. A universal link hands the app the exact WRHSE page
              you&apos;re on, and reopens it inside the wallet&apos;s own
              browser. There the wallet is present, so connecting, approving and
              confirming all happen in one place: you finish the purchase inside
              Phantom or Solflare and never bounce back out to a browser tab
              that has lost your session.
            </p>
          </Reveal>
        </div>

        <Reveal className="wiwHandoffStage" delay={120}>
          <Phone
            className="wiwHandoffPhone"
            label="WRHSE's connect sheet in a phone browser, offering Open in Phantom and Open in Solflare"
          >
            <div className="wiwMockTop" aria-hidden="true">
              <span className="wiwMockFlag" />
              <span className="wiwMockWordmark">WRHSE</span>
              <span className="wiwMockBurger">
                <i />
                <i />
                <i />
              </span>
            </div>
            {/* The same cart in both phones. That it is identical
                  either side of the link is the whole point of the
                  diagram, so it gets drawn rather than described. */}
            <div className="wiwHandoffCart" aria-hidden="true">
              <span className="wiwHandoffCartTitle">
                Your cart &middot; 2 items
              </span>
              <span className="wiwHandoffItem">
                <i className="wiwMockThumb" />
                <span className="wiwHandoffItemText">
                  <b>Oversized Crew Neck</b>
                  <em>URBAN REVOLT</em>
                </span>
                <u>64.00</u>
              </span>
              <span className="wiwHandoffItem">
                <i className="wiwMockThumb wiwMockThumb--alt" />
                <span className="wiwHandoffItemText">
                  <b>Live session &middot; ticket</b>
                  <em>Early bird</em>
                </span>
                <u>64.40</u>
              </span>
            </div>
            <div className="wiwHandoffSheet" aria-hidden="true">
              <span className="wiwHandoffSheetTitle">Connect a wallet</span>
              <span className="wiwHandoffWallet">
                <i className="wiwHandoffMark wiwHandoffMark--phantom" />
                <em>Phantom</em>
                <b>Open in Phantom</b>
              </span>
              <span className="wiwHandoffWallet">
                <i className="wiwHandoffMark wiwHandoffMark--solflare" />
                <em>Solflare</em>
                <b>Open in Solflare</b>
              </span>
            </div>
          </Phone>

          <div className="wiwHandoffLink" aria-hidden="true">
            <span className="wiwHandoffRail">
              <svg
                className="wiwHandoffArrow"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M13 5.5l6.5 6.5L13 18.5" />
              </svg>
            </span>
            <code className="wiwHandoffUrl">
              phantom.app/ul/browse/www.wrhse.top&hellip;
            </code>
            <span className="wiwHandoffLinkNote">the deep link</span>
          </div>

          <Phone
            className="wiwHandoffPhone"
            label="The same WRHSE checkout reopened inside Phantom's own browser, with the transfer ready to approve"
          >
            <div className="wiwHandoffChrome" aria-hidden="true">
              <i className="wiwHandoffMark wiwHandoffMark--phantom" />
              <span>www.wrhse.top</span>
            </div>
            <div className="wiwMockTop" aria-hidden="true">
              <span className="wiwMockFlag" />
              <span className="wiwMockWordmark">WRHSE</span>
              <span className="wiwMockBurger">
                <i />
                <i />
                <i />
              </span>
            </div>
            <div className="wiwHandoffCart" aria-hidden="true">
              <span className="wiwHandoffCartTitle">
                Your cart &middot; 2 items
              </span>
              <span className="wiwHandoffItem">
                <i className="wiwMockThumb" />
                <span className="wiwHandoffItemText">
                  <b>Oversized Crew Neck</b>
                  <em>URBAN REVOLT</em>
                </span>
                <u>64.00</u>
              </span>
              <span className="wiwHandoffItem">
                <i className="wiwMockThumb wiwMockThumb--alt" />
                <span className="wiwHandoffItemText">
                  <b>Live session &middot; ticket</b>
                  <em>Early bird</em>
                </span>
                <u>64.40</u>
              </span>
            </div>
            <div className="wiwHandoffPay" aria-hidden="true">
              <span className="wiwHandoffPayKicker">Approve transfer</span>
              <strong className="wiwHandoffPayAmount">128.40 USDC</strong>
              <span className="wiwHandoffPayRow">
                <em>From</em>
                <i>7xKq&hellip;9Fd2</i>
              </span>
              <span className="wiwHandoffPayRow">
                <em>Network</em>
                <i>Solana mainnet</i>
              </span>
              <span className="wiwHandoffPayRow">
                <em>Network fee</em>
                <i>&asymp; $0.001</i>
              </span>
              <span className="wiwHandoffApprove">Approve</span>
            </div>
          </Phone>
        </Reveal>

        <div className="wiwHandoffPoints">
          {WALLET_HANDOFF.map((point, i) => (
            <Reveal key={point.title} className="wiwPoint" delay={i * 90}>
              <h3>{point.title}</h3>
              <p>{point.body}</p>
            </Reveal>
          ))}
        </div>

        <Reveal className="wiwLead wiwHandoffTail" delay={200}>
          <p>
            On the Android app there is no browser to hand off from, so it uses
            the Mobile Wallet Adapter instead: tapping connect brings up
            Android&apos;s own picker of the wallets on your phone, and the same
            approval screen comes from whichever one you choose.
          </p>
        </Reveal>
      </div>

      <Reveal className="wiwNote" delay={200}>
        <p>
          WRHSE ships to {countries.slice(0, -1).join(", ")} and{" "}
          {countries[countries.length - 1]}. Checkout only opens for a delivery
          address in one of them, rather than taking an order that can&apos;t be
          fulfilled.
        </p>
      </Reveal>
    </section>
  );
}
