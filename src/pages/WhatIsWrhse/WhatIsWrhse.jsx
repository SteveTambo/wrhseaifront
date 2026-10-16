import React from "react";
import { Link } from "react-router-dom";
import Reveal from "./Reveal";
import { useReveal } from "./Reveal";
import WhatIsWrhseIntro from "./WhatIsWrhseIntro";
import WhatIsWrhseAssistantSection from "./WhatIsWrhseAssistantSection";
import WhatIsWrhseMerchantSections from "./WhatIsWrhseMerchantSections";
import WhatIsWrhseFulfillmentSections from "./WhatIsWrhseFulfillmentSections";
import { config } from "../../config";
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
} from "../../lib/deliveryLocations";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import "./WhatIsWrhse.scss";

function WhatIsWrhse() {
  const [chatRef, chatShown] = useReveal({ threshold: 0.3 });
  const [merchantChatRef, merchantChatShown] = useReveal({ threshold: 0.3 });

  useDocumentMeta({
    title: "What is WRHSE",
    description:
      "WRHSE is a global Web3 retail business platform built on Solana using our own payments layer, the IVANA engine. Merchants sell ahead, buyers pay directly, and a QR receipt is scanned to collect, deliver or admit with payments settled instantly in stablecoins through native blockchain wallet integration.",
    path: "/what-is-wrhse",
  });

  const countries = SUPPORTED_COUNTRIES.map(getCountryName);
  const usdcToHbxRate = Number(config.usdcToHbxRate);

  return (
    <div className="whatIsWrhse">
      <WhatIsWrhseIntro countries={countries} usdcToHbxRate={usdcToHbxRate} />
      <WhatIsWrhseAssistantSection
        chatRef={chatRef}
        chatShown={chatShown}
        merchantChatRef={merchantChatRef}
        merchantChatShown={merchantChatShown}
      />
      <WhatIsWrhseMerchantSections />
      <WhatIsWrhseFulfillmentSections />
      {/* ------------------------------------------------------------- CTA */}
      <section className="wiwSection wiwCta">
        <Reveal as="h2" className="wiwTitle wiwTitle--cta">
          The floor is open <span>right now.</span>
        </Reveal>
        <Reveal className="wiwCtaActions" delay={120}>
          <Link to="/" className="wiwBtn wiwBtn--primary">
            Browse the marketplace
          </Link>
          <Link to="/signup" className="wiwBtn wiwBtn--ghost">
            Create an account
          </Link>
        </Reveal>
      </section>
    </div>
  );
}

export default WhatIsWrhse;
