import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import Reveal from "./Reveal";
import {
  TagGlyph,
  ASSISTANT_POINTS,
  MERCHANT_ASSISTANT_POINTS,
} from "./WhatIsWrhseGraphics";

interface WhatIsWrhseAssistantSectionProps {
  chatRef: React.RefObject<HTMLElement>;
  chatShown: boolean;
  merchantChatRef: React.RefObject<HTMLElement>;
  merchantChatShown: boolean;
}

function WhatIsWrhseAssistantSection({
  chatRef,
  chatShown,
  merchantChatRef,
  merchantChatShown,
}: WhatIsWrhseAssistantSectionProps) {
  const { t } = useTranslation();
  const chatStageRef = chatRef as React.RefObject<HTMLDivElement>;
  const merchantChatStageRef =
    merchantChatRef as React.RefObject<HTMLDivElement>;
  return (
    <>
      {/* ------------------------------------------------------- Assistant */}
      <section className="wiwSection wiwSection--assistant">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker wiwKicker--assistant">
            <TagGlyph className="wiwEyebrowIcon" />
            {t("pagesText.whatIsWrhseAssistantSection.theAssistant")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {t("pagesText.whatIsWrhseAssistantSection.askBefore")}{" "}
            <span>{t("pagesText.whatIsWrhseAssistantSection.youBuy")}</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              {t("pagesText.whatIsWrhseAssistantSection.thereSAnAssistantOn")}
            </p>
          </Reveal>
        </div>

        <div className="wiwAssistantStage" ref={chatStageRef}>
          <Reveal className="wiwAssistantPanel">
            <div className={`wiwChat ${chatShown ? "isPlaying" : ""}`}>
              <div className="wiwChatHead">
                <span className="wiwChatName">
                  {t("pagesText.whatIsWrhseAssistantSection.wrhseAssistant")}
                </span>
              </div>

              <div className="wiwBubble wiwBubble--you wiwChatStep wiwChatStep--1">
                {t("pagesText.whatIsWrhseAssistantSection.howDoIPay")}
              </div>
              <div className="wiwBubble wiwChatStep wiwChatStep--2">
                {t("pagesText.whatIsWrhseAssistantSection.inUsdcFromYourOwn")}
              </div>
              <div className="wiwBubble wiwBubble--you wiwChatStep wiwChatStep--3">
                {t("pagesText.whatIsWrhseAssistantSection.whereDoYouDeliver")}
              </div>
              <div className="wiwBubble wiwChatStep wiwChatStep--4">
                {t(
                  "pagesText.whatIsWrhseAssistantSection.kenyaNigeriaSouthAfricaThe",
                )}
                <span className="wiwBubbleBtn">
                  {t(
                    "pagesText.whatIsWrhseAssistantSection.browseStorefronts8594",
                  )}
                </span>
              </div>

              <div className="wiwAskBar" aria-hidden="true">
                <span>
                  {t("pagesText.whatIsWrhseAssistantSection.askAQuestion")}
                </span>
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
              {t("pagesText.whatIsWrhseAssistantSection.forYourStorefront")}
            </Reveal>
            <Reveal as="h3" className="wiwTitle wiwTitle--sub" delay={80}>
              {t("pagesText.whatIsWrhseAssistantSection.itKnows")}{" "}
              <span>
                {t(
                  "pagesText.whatIsWrhseAssistantSection.yourOrdersAndTicketsToo",
                )}
              </span>
            </Reveal>
            <Reveal className="wiwLead" delay={160}>
              <p>
                {t("pagesText.whatIsWrhseAssistantSection.signInAsASeller")}
              </p>
            </Reveal>
          </div>

          <div className="wiwAssistantStage" ref={merchantChatStageRef}>
            <Reveal className="wiwAssistantPanel">
              <div
                className={`wiwChat ${merchantChatShown ? "isPlaying" : ""}`}
              >
                <div className="wiwChatHead">
                  <span className="wiwChatName">
                    {t("pagesText.whatIsWrhseAssistantSection.wrhseAssistant")}
                  </span>
                </div>

                <div className="wiwBubble wiwBubble--you wiwChatStep wiwChatStep--1">
                  {t(
                    "pagesText.whatIsWrhseAssistantSection.hasTicketRk4pqmz1tycnw6hfzlb2aBeenUsed",
                  )}
                </div>
                <div className="wiwBubble wiwChatStep wiwChatStep--2">
                  {t(
                    "pagesText.whatIsWrhseAssistantSection.noTheTicketForHabix",
                  )}
                </div>
                <div className="wiwBubble wiwBubble--you wiwChatStep wiwChatStep--3">
                  {t(
                    "pagesText.whatIsWrhseAssistantSection.howManyOrdersToday",
                  )}
                </div>
                <div className="wiwBubble wiwChatStep wiwChatStep--4">
                  {t("pagesText.whatIsWrhseAssistantSection.youVeMade61240")}
                </div>

                <div className="wiwAskBar" aria-hidden="true">
                  <span>
                    {t(
                      "pagesText.whatIsWrhseAssistantSection.askAboutYourStore",
                    )}
                  </span>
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
