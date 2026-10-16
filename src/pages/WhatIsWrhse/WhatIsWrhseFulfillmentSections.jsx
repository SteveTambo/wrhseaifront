import React from "react";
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
  return (
    <>
      <section className="wiwSection wiwSection--door">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Events &amp; admission</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Throwing a small party? <span>Skip the door hardware.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              Throwing a small party and don&apos;t want the hassle of expensive
              admitting infrastructure? Even for big ones, this has you covered.
              No turnstiles, no scanner rental, no separate ticketing vendor and
              no per ticket booking fee on top of what you charge. The door is
              whichever phone you happen to be holding.
            </p>
          </Reveal>

          {/* Listening parties are a natural fit, so say so. */}
          <Reveal className="wiwDoorHighlight" delay={220}>
            <strong>Running a listening party?</strong> This is built for it: a
            small room, one door, and a guest list that&apos;s just whoever
            bought a ticket. Sell the tickets, scan them in, press play.
          </Reveal>
        </div>

        <div className="wiwDoorGrid">
          {/* Sticky on desktop so the ticket stays in view while the steps
              scroll past it. It is the thing all five steps are about. */}
          <Reveal className="wiwTicketFigure" delay={200}>
            <TicketGraphic />
            <span className="wiwTicketCaption">
              One page per seat, straight from checkout.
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
            Each code is 128 bits of randomness, the same bar as a login
            session, because the code <em>is</em> the admission. Two doors
            scanning the same ticket at once can&apos;t both let someone in: the
            database decides the winner, so the second gets &ldquo;already
            used.&rdquo; And a mistaken tap at a busy entrance is undoable while
            the guest is still standing there.
          </p>
        </Reveal>

        <div className="wiwTeamGrid">
          <Reveal className="wiwTeamFigure" delay={180}>
            <TeamScanGraphic />
            <span className="wiwTicketCaption">
              One event, several phones, one admission record.
            </span>
          </Reveal>
          <Reveal className="wiwTeamCopy" delay={260}>
            <span className="wiwKicker">Teams at the door</span>
            <h3>Share the queue, not the confusion.</h3>
            <p>
              Add trusted people to your team once, then let them scan from
              their own signed-in dashboard. Everyone can help at the entrance
              without passing one phone around or sharing a password.
            </p>
            <ul>
              <li>
                <strong>Add once:</strong> find a WRHSE user in My Team before
                the event.
              </li>
              <li>
                <strong>Scan anywhere:</strong> each teammate opens Tickets on
                their own phone.
              </li>
              <li>
                <strong>Stay in sync:</strong> the server accepts the first
                valid scan and rejects repeats as already used.
              </li>
            </ul>
          </Reveal>
        </div>
      </section>
    </>
  );
}

function CinemaSection() {
  return (
    <>
      <section className="wiwSection wiwSection--cinema">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Cinema &amp; screenings</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Selling seats to a film? <span>Same phone, same door.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              Cinemas, film clubs and screening nights list each showing as its
              own ticket, with a set number of places and a door that checks
              it&apos;s the right film. No box-office system, no scanner rental,
              and your snack counter keeps its own separate orders.
            </p>
          </Reveal>
        </div>

        <div className="wiwDoorGrid">
          <Reveal className="wiwTicketFigure" delay={200}>
            <TicketGraphic variant="cinema" />
            <span className="wiwTicketCaption">
              One page per seat, with the screening on it.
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
            A screening&apos;s film, time, venue and capacity are locked once
            it&apos;s published, so what a buyer paid for can&apos;t change
            underneath them: publish another listing for another session. Seats
            aren&apos;t assigned by number; this release is general admission.
          </p>
        </Reveal>
      </section>
    </>
  );
}

function CollectionSection() {
  return (
    <>
      <section className="wiwSection wiwSection--collect">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Collecting an order</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Handing it over? <span>Scan, don&apos;t guess.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              The same idea as the door, for everything that isn&apos;t a
              ticket. Buyers at a pop up, a studio or a market stall turn up
              with a QR on their receipt, you scan it, and that scan is what
              records the order as collected. Not a button you press afterwards
              from memory.
            </p>
          </Reveal>
        </div>

        <div className="wiwDoorGrid">
          <Reveal className="wiwTicketFigure" delay={200}>
            <ReceiptGraphic />
            <span className="wiwTicketCaption">
              Every receipt carries the code that collects the order.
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
            This protects the person who paid as much as the person selling. An
            order can&apos;t be marked as handed over unless the buyer was
            standing there with the code that came out of their own checkout.
            That means &ldquo;delivered&rdquo; means something, and the time it
            says is the time it actually happened.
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
