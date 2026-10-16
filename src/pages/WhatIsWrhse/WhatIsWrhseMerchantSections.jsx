import React from "react";
import { Link } from "react-router-dom";
import Reveal from "./Reveal";
import {
  HomeScreenGraphic,
  PIN_STEPS,
  PUBLIC_STORE_POINTS,
  PRIVATE_STORE_POINTS,
} from "./WhatIsWrhseGraphics";

function SellerSection() {
  return (
    <>
      <section className="wiwSection wiwSection--sellers">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Selling on WRHSE</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Set up your <span>storefront.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              Whether you run a label, a workshop, a beauty brand, a food stall,
              a studio or an events company: create a storefront, list what you
              sell, and take payment straight to your own wallet. Orders arrive
              in your dashboard with the buyer&apos;s details and the
              transaction that paid for them, and you close each one by scanning
              the QR on their receipt as you hand it over.
            </p>
          </Reveal>
          <Reveal className="wiwSellerActions" delay={240}>
            <Link to="/signup" className="wiwBtn wiwBtn--primary">
              Open a storefront
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}

function StoreVisibilitySection() {
  return (
    <>
      <section className="wiwSection wiwSection--storeVisibility">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Store visibility</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Public listing or <span>private link.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              Every storefront on WRHSE is either public or private. The choice
              is a single toggle in your store profile, and it controls whether
              the marketplace can surface your store to strangers or whether
              only the people you hand a link to can find it at all.
            </p>
          </Reveal>
        </div>

        <div className="wiwStoreVisGrid">
          <div className="wiwStoreVisSide">
            <Reveal className="wiwStoreVisLabel" delay={80}>
              Public store
            </Reveal>
            <div className="wiwFeatureGrid wiwFeatureGrid--vis">
              {PUBLIC_STORE_POINTS.map((card, i) => (
                <Reveal
                  key={card.title}
                  className="wiwCard"
                  delay={100 + i * 90}
                >
                  <h3>{card.title}</h3>
                  <p>{card.body}</p>
                </Reveal>
              ))}
            </div>
          </div>

          <div className="wiwStoreVisDivider" aria-hidden="true" />

          <div className="wiwStoreVisSide">
            <Reveal
              className="wiwStoreVisLabel wiwStoreVisLabel--private"
              delay={80}
            >
              Private store
            </Reveal>
            <div className="wiwFeatureGrid wiwFeatureGrid--vis">
              {PRIVATE_STORE_POINTS.map((card, i) => (
                <Reveal
                  key={card.title}
                  className="wiwCard"
                  delay={100 + i * 90}
                >
                  <h3>{card.title}</h3>
                  <p>{card.body}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </div>

        <Reveal className="wiwNote" delay={360}>
          <p>
            The toggle is in your store profile under{" "}
            <strong>Store visibility</strong>. Public stores default to private
            while the review is in progress. They become visible the moment the
            review clears, without any further action from you.
          </p>
        </Reveal>
      </section>
    </>
  );
}

function PinStoreSection() {
  return (
    <>
      <section className="wiwSection wiwSection--pin">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">On your home screen</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            Pin a store, <span>skip the app store.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              A storefront you come back to doesn&apos;t have to be a bookmark
              you go hunting for. Add it to your home screen and it sits there
              like any other app. It uses the store&apos;s own logo and the
              store&apos;s own name, then opens straight into that store&apos;s
              shelves. Nothing to download, nothing to update, and no listing to
              wait for anyone&apos;s approval.
            </p>
          </Reveal>
        </div>

        <div className="wiwDoorGrid">
          <Reveal className="wiwTicketFigure" delay={200}>
            <HomeScreenGraphic />
            <span className="wiwTicketCaption">
              A pinned storefront, sitting with everything else on the phone.
            </span>
          </Reveal>

          <ol className="wiwDoorSteps">
            {PIN_STEPS.map((step, i) => (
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

        {/* The merchant reading of the same feature, which is the one that
            isn't obvious from the buyer-facing steps above. */}
        <Reveal className="wiwNote" delay={520}>
          <p>
            For a merchant this is the closest thing to having your own app,
            without being one: no review queue, no store listing, no build to
            ship every time you change something. A customer who pins your
            storefront is pinning the live page. The moment you add a product or
            close the pop up, that&apos;s what their icon opens.
          </p>
        </Reveal>
      </section>
    </>
  );
}

function FeesSection() {
  return (
    <>
      <section className="wiwSection wiwSection--fees">
        <div className="wiwSectionHead">
          <Reveal className="wiwKicker">Transaction fees</Reveal>
          <Reveal as="h2" className="wiwTitle" delay={80}>
            We take 1.6%. <span>You keep 100%.</span>
          </Reveal>
          <Reveal className="wiwLead" delay={160}>
            <p>
              WRHSE charges a flat 1.6% transaction fee on every sale. It is
              added on top of your price and paid by the buyer, so it never
              comes out of what you earn. Public stores also pay a 150 USDC
              annual fee, which covers the review and a year of public listing.
              Private stores pay no listing fee, and there is no monthly
              subscription, commission band that climbs as you sell more, or
              charge for leaving a storefront open. Sell nothing in a month and
              you are charged nothing.
            </p>
          </Reveal>
        </div>

        <div className="wiwFeeSplit">
          <Reveal className="wiwFeeCard wiwFeeCard--you" delay={220}>
            <span className="wiwFeeNum">100%</span>
            <h3>Of your price goes to the store</h3>
            <p>
              Paid straight to your own Solana wallet as the transaction
              confirms. It doesn&apos;t sit in a WRHSE account waiting on a
              payout run, because WRHSE never holds it.
            </p>
          </Reveal>
          <Reveal className="wiwFeeCard wiwFeeCard--us" delay={300}>
            <span className="wiwFeeNum">1.6%</span>
            <h3>Added on top, paid by the buyer</h3>
            <p>
              What keeps the marketplace running: the storefronts, the checkout,
              the order dashboard and the support behind them.
            </p>
          </Reveal>
        </div>

        {/* VAT is the thing sellers most often read as a second platform
            cut, so it's stated plainly rather than left to the checkout
            breakdown to explain. */}
        <Reveal className="wiwFeeNote" delay={360}>
          <p>
            VAT of 16% is shown as its own line at checkout and is collected on
            top of the item price. It is remitted to the tax authority, not to
            WRHSE. It is not part of the 1.6%, and it never comes out of your
            100%.
          </p>
        </Reveal>
      </section>
    </>
  );
}

function WhatIsWrhseMerchantSections() {
  return (
    <>
      <SellerSection />
      <StoreVisibilitySection />
      <PinStoreSection />
      <FeesSection />
    </>
  );
}

export default WhatIsWrhseMerchantSections;
