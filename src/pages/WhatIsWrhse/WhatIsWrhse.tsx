import React from "react";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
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
  const { t } = useTranslation();
  const [chatRef, chatShown] = useReveal({ threshold: 0.3 });
  const [merchantChatRef, merchantChatShown] = useReveal({ threshold: 0.3 });

  useDocumentMeta({
    title: i18n.t("pagesText.whatIsWrhse.whatIsWrhse"),
    description: i18n.t("pagesText.whatIsWrhse.wrhseIsAGlobalWeb3"),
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
          {t("pagesText.whatIsWrhse.theFloorIsOpen")}{" "}
          <span>{t("pagesText.whatIsWrhse.rightNow")}</span>
        </Reveal>
        <Reveal className="wiwCtaActions" delay={120}>
          <Link to="/" className="wiwBtn wiwBtn--primary">
            {t("pagesText.whatIsWrhse.browseTheMarketplace")}
          </Link>
          <Link to="/signup" className="wiwBtn wiwBtn--ghost">
            {t("pagesText.whatIsWrhse.createAnAccount")}
          </Link>
        </Reveal>
      </section>
    </div>
  );
}

export default WhatIsWrhse;
