import React from "react";
import Reveal from "./Reveal";
import {
  TagGlyph,
  ASSISTANT_POINTS,
  MERCHANT_ASSISTANT_POINTS,
} from "./WhatIsWrhseGraphics";

/** @param {{chatRef: React.RefObject<HTMLElement>, chatShown: boolean, merchantChatRef: React.RefObject<HTMLElement>, merchantChatShown: boolean}} props */
function WhatIsWrhseAssistantSection({
  chatRef,
  chatShown,
  merchantChatRef,
  merchantChatShown,
}) {
  const chatStageRef = /** @type {React.RefObject<HTMLDivElement>} */ (chatRef);
  const merchantChatStageRef = /** @type {React.RefObject<HTMLDivElement>} */ (
    merchantChatRef
  );
  return (
    <>
      {/* ------------------------------------------------------- Assistant */}
      <section className="wiwSection wiwSection--assistant">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker wiwKicker--assistant">
            <TagGlyph className="wiwEyebrowIcon" />
            The assistant
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Ask before <span>you buy.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              There&apos;s an assistant on every screen. Ask it how payment
              works, where a storefront ships to, or what happens if an order
              arrives wrong, and it answers straight. It can also hand you the
              listings it found.
            </p>
          </Reveal>
        </div>

        <div className="wiwAssistantStage" ref={chatStageRef}>
          <Reveal className="wiwAssistantPanel">
            <div className={`wiwChat ${chatShown ? "isPlaying" : ""}`}>
              <div className="wiwChatHead">
                <span className="wiwChatName">WRHSE Assistant</span>
              </div>

              <div className="wiwBubble wiwBubble--you wiwChatStep wiwChatStep--1">
                how do I pay?
              </div>
              <div className="wiwBubble wiwChatStep wiwChatStep--2">
                In USDC from your own Solana wallet. You approve the transfer
                yourself. $HBX works too.
              </div>
              <div className="wiwBubble wiwBubble--you wiwChatStep wiwChatStep--3">
                where do you deliver?
              </div>
              <div className="wiwBubble wiwChatStep wiwChatStep--4">
                Kenya, Nigeria, South Africa, the UAE and the US. Each
                storefront sets its own range within that.
                <span className="wiwBubbleBtn">Browse storefronts &#8594;</span>
              </div>

              <div className="wiwAskBar" aria-hidden="true">
                <span>Ask a question&hellip;</span>
                <i />
              </div>
            </div>
          </Reveal>

          <div className="wiwAssistantPoints">
            {ASSISTANT_POINTS.map((point, i) => (
              <Reveal key={point.title} className="wiwPoint" delay={i * 90}>
                <h3>{point.title}</h3>
                <p>{point.body}</p>
              </Reveal>
            ))}
          </div>
        </div>

        <div className="wiwAssistantSecond">
          <div className="wiwSectionHead">
            <Reveal className="wiwKicker wiwKicker--assistant">
              <TagGlyph className="wiwEyebrowIcon" />
              For your storefront
            </Reveal>
            <Reveal as="h3" className="wiwTitle wiwTitle--sub" delay={80}>
              It knows <span>your orders and tickets, too.</span>
            </Reveal>
            <Reveal className="wiwLead" delay={160}>
              <p>
                Sign in as a seller and the same chat switches modes. Scan or
                paste a code and it tells you, from your own data, whether
                it&apos;s been used or collected. You can also ask it for the
                numbers.
              </p>
            </Reveal>
          </div>

          <div className="wiwAssistantStage" ref={merchantChatStageRef}>
            <Reveal className="wiwAssistantPanel">
              <div
                className={`wiwChat ${merchantChatShown ? "isPlaying" : ""}`}
              >
                <div className="wiwChatHead">
                  <span className="wiwChatName">WRHSE Assistant</span>
                </div>

                <div className="wiwBubble wiwBubble--you wiwChatStep wiwChatStep--1">
                  has ticket rK4pQmZ1tYcNw6HfZLb2A been used?
                </div>
                <div className="wiwBubble wiwChatStep wiwChatStep--2">
                  No. The ticket for &quot;Habix WRHSE Giveaway&quot;
                  hasn&apos;t been used yet. It&apos;s still valid.
                </div>
                <div className="wiwBubble wiwBubble--you wiwChatStep wiwChatStep--3">
                  how many orders today
                </div>
                <div className="wiwBubble wiwChatStep wiwChatStep--4">
                  You&apos;ve made $612.40 across 14 orders today.
                </div>

                <div className="wiwAskBar" aria-hidden="true">
                  <span>Ask about your store&hellip;</span>
                  <i />
                </div>
              </div>
            </Reveal>

            <div className="wiwAssistantPoints">
              {MERCHANT_ASSISTANT_POINTS.map((point, i) => (
                <Reveal key={point.title} className="wiwPoint" delay={i * 90}>
                  <h3>{point.title}</h3>
                  <p>{point.body}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default WhatIsWrhseAssistantSection;
