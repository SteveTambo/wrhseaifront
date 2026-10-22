import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import Reveal from "./Reveal";
import {
  TicketGraphic,
  TeamScanGraphic,
  ReceiptGraphic,
  DOOR_STEPS,
  CINEMA_STEPS,
  COLLECT_STEPS,
} from "./WhatIsWrhseGraphics";

function EventDoorSection() {
  const { t } = useTranslation();
  return (
    <>
      <section className="wiwSection wiwSection--door">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">
            {t("pagesText.whatIsWrhseFulfillmentSections.eventsAdmission")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {t("pagesText.whatIsWrhseFulfillmentSections.throwingASmallParty")}{" "}
            <span>
              {t(
                "pagesText.whatIsWrhseFulfillmentSections.skipTheDoorHardware",
              )}
            </span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              {t(
                "pagesText.whatIsWrhseFulfillmentSections.throwingASmallPartyAnd",
              )}
            </p>
          </Reveal>

          {/* Listening parties are a natural fit, so say so. */}
          <Reveal className="wiwDoorHighlight" delay={220}>
            <strong>
              {t(
                "pagesText.whatIsWrhseFulfillmentSections.runningAListeningParty",
              )}
            </strong>{" "}
            {t("pagesText.whatIsWrhseFulfillmentSections.thisIsBuiltForIt")}
          </Reveal>
        </div>

        <div className="wiwDoorGrid">
          {/* Sticky on desktop so the ticket stays in view while the steps
              scroll past it. It is the thing all five steps are about. */}
          <Reveal className="wiwTicketFigure" delay={200}>
            <TicketGraphic />
            <span className="wiwTicketCaption">
              {t(
                "pagesText.whatIsWrhseFulfillmentSections.onePagePerSeatStraight",
              )}
            </span>
          </Reveal>

          <ol className="wiwDoorSteps">
            {DOOR_STEPS.map((step, i) => (
              <Reveal
                as="li"
                key={step.title}
                className="wiwDoorStep"
                delay={220 + i * 70}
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
        </div>

        <Reveal className="wiwFeeNote" delay={560}>
          <p>
            {t("pagesText.whatIsWrhseFulfillmentSections.eachCodeIs128Bits")}{" "}
            <em>is</em>{" "}
            {t(
              "pagesText.whatIsWrhseFulfillmentSections.theAdmissionTwoDoorsScanning",
            )}
          </p>
        </Reveal>

        <div className="wiwTeamGrid">
          <Reveal className="wiwTeamFigure" delay={180}>
            <TeamScanGraphic />
            <span className="wiwTicketCaption">
              {t(
                "pagesText.whatIsWrhseFulfillmentSections.oneEventSeveralPhonesOne",
              )}
            </span>
          </Reveal>
          <Reveal className="wiwTeamCopy" delay={260}>
            <span className="wiwKicker">
              {t("pagesText.whatIsWrhseFulfillmentSections.teamsAtTheDoor")}
            </span>
            <h3>
              {t(
                "pagesText.whatIsWrhseFulfillmentSections.shareTheQueueNotThe",
              )}
            </h3>
            <p>
              {t(
                "pagesText.whatIsWrhseFulfillmentSections.addTrustedPeopleToYour",
              )}
            </p>
            <ul>
              <li>
                <strong>
                  {t("pagesText.whatIsWrhseFulfillmentSections.addOnce")}
                </strong>{" "}
                {t("pagesText.whatIsWrhseFulfillmentSections.findAWrhseUserIn")}
              </li>
              <li>
                <strong>
                  {t("pagesText.whatIsWrhseFulfillmentSections.scanAnywhere")}
                </strong>{" "}
                {t(
                  "pagesText.whatIsWrhseFulfillmentSections.eachTeammateOpensTicketsOn",
                )}
              </li>
              <li>
                <strong>
                  {t("pagesText.whatIsWrhseFulfillmentSections.stayInSync")}
                </strong>{" "}
                {t(
                  "pagesText.whatIsWrhseFulfillmentSections.theServerAcceptsTheFirst",
                )}
              </li>
            </ul>
          </Reveal>
        </div>
      </section>
    </>
  );
}

function CinemaSection() {
  const { t } = useTranslation();
  return (
    <>
      <section className="wiwSection wiwSection--cinema">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">
            {t("pagesText.whatIsWrhseFulfillmentSections.cinemaScreenings")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {t("pagesText.whatIsWrhseFulfillmentSections.sellingSeatsToAFilm")}{" "}
            <span>
              {t("pagesText.whatIsWrhseFulfillmentSections.samePhoneSameDoor")}
            </span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              {t(
                "pagesText.whatIsWrhseFulfillmentSections.cinemasFilmClubsAndScreening",
              )}
            </p>
          </Reveal>
        </div>

        <div className="wiwDoorGrid">
          <Reveal className="wiwTicketFigure" delay={200}>
            <TicketGraphic variant="cinema" />
            <span className="wiwTicketCaption">
              {t("pagesText.whatIsWrhseFulfillmentSections.onePagePerSeatWith")}
            </span>
          </Reveal>

          <ol className="wiwDoorSteps">
            {CINEMA_STEPS.map((step, i) => (
              <Reveal
                as="li"
                key={step.title}
                className="wiwDoorStep"
                delay={220 + i * 70}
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
        </div>

        <Reveal className="wiwFeeNote" delay={560}>
          <p>
            {t("pagesText.whatIsWrhseFulfillmentSections.aScreeningSFilmTime")}
          </p>
        </Reveal>
      </section>
    </>
  );
}

function CollectionSection() {
  const { t } = useTranslation();
  return (
    <>
      <section className="wiwSection wiwSection--collect">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">
            {t("pagesText.whatIsWrhseFulfillmentSections.collectingAnOrder")}
          </Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            {t("pagesText.whatIsWrhseFulfillmentSections.handingItOver")}{" "}
            <span>
              {t("pagesText.whatIsWrhseFulfillmentSections.scanDonTGuess")}
            </span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              {t("pagesText.whatIsWrhseFulfillmentSections.theSameIdeaAsThe")}
            </p>
          </Reveal>
        </div>

        <div className="wiwDoorGrid">
          <Reveal className="wiwTicketFigure" delay={200}>
            <ReceiptGraphic />
            <span className="wiwTicketCaption">
              {t(
                "pagesText.whatIsWrhseFulfillmentSections.everyReceiptCarriesTheCode",
              )}
            </span>
          </Reveal>

          <ol className="wiwDoorSteps">
            {COLLECT_STEPS.map((step, i) => (
              <Reveal
                as="li"
                key={step.title}
                className="wiwDoorStep"
                delay={220 + i * 70}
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
        </div>

        {/* Written for the buyer, since protecting them is the less obvious
            benefit. */}
        <Reveal className="wiwFeeNote" delay={560}>
          <p>
            {t(
              "pagesText.whatIsWrhseFulfillmentSections.thisProtectsThePersonWho",
            )}
          </p>
        </Reveal>
      </section>
    </>
  );
}

function WhatIsWrhseFulfillmentSections() {
  return (
    <>
      <EventDoorSection />
      <CinemaSection />
      <CollectionSection />
    </>
  );
}

export default WhatIsWrhseFulfillmentSections;
