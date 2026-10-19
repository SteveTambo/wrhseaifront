import Reveal from "./Reveal";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Phone, WALLET_HANDOFF } from "./WhatIsWrhseGraphics";
const walletWalkthroughGrid = (
  <div className="wiwSolanaGrid">
    <div className="wiwSectionHead wiwSectionHead--left">
      <Reveal className="wiwKicker">
        {i18n.t("pagesText.walletWalkthrough.onSolana")}
      </Reveal>
      <Reveal as="h2" className="wiwTitle" delay={80}>
        {i18n.t("pagesText.walletWalkthrough.yourWallet")}{" "}
        <span>{i18n.t("pagesText.walletWalkthrough.yourMoney")}</span>
      </Reveal>
      <Reveal className="wiwLead" delay={160}>
        <p>{i18n.t("pagesText.walletWalkthrough.checkoutIsATransferYou")}</p>
      </Reveal>
      <Reveal className="wiwLead" delay={220}>
        <p>{i18n.t("pagesText.walletWalkthrough.wrhseNeverSeesACard")}</p>
      </Reveal>

      <Reveal className="wiwWalletRow" delay={300}>
        <span className="wiwWalletChip">Phantom</span>
        <span className="wiwWalletChip">Solflare</span>
        <span className="wiwWalletChip">
          {i18n.t("pagesText.walletWalkthrough.mobileWallet")}
        </span>
      </Reveal>
    </div>

    <Reveal className="wiwFlow" delay={120}>
      <ol className="wiwFlowList">
        <li className="wiwFlowStep">
          <span className="wiwFlowDot" aria-hidden="true" />
          <div>
            <strong>{i18n.t("pagesText.walletWalkthrough.connect")}</strong>
            <p>
              {i18n.t("pagesText.walletWalkthrough.yourWalletIsTheAccount")}
            </p>
          </div>
        </li>
        <li className="wiwFlowStep">
          <span className="wiwFlowDot" aria-hidden="true" />
          <div>
            <strong>
              {i18n.t("pagesText.walletWalkthrough.fillYourCart")}
            </strong>
            <p>
              {i18n.t("pagesText.walletWalkthrough.addFromAsManyStorefronts")}
            </p>
          </div>
        </li>
        <li className="wiwFlowStep">
          <span className="wiwFlowDot" aria-hidden="true" />
          <div>
            <strong>{i18n.t("pagesText.walletWalkthrough.payInUsdc")}</strong>
            <p>{i18n.t("pagesText.walletWalkthrough.orHbxYouApproveThe")}</p>
          </div>
        </li>
        <li className="wiwFlowStep">
          <span className="wiwFlowDot" aria-hidden="true" />
          <div>
            <strong>
              {i18n.t("pagesText.walletWalkthrough.downloadYourReceipt")}
            </strong>
            <p>{i18n.t("pagesText.walletWalkthrough.aPdfWithTheOrder")}</p>
          </div>
        </li>
        <li className="wiwFlowStep">
          <span className="wiwFlowDot" aria-hidden="true" />
          <div>
            <strong>
              {i18n.t("pagesText.walletWalkthrough.theyTakeItFromThere")}
            </strong>
            <p>{i18n.t("pagesText.walletWalkthrough.yourDetailsGoToThe")}</p>
          </div>
        </li>
        <span className="wiwFlowLine" aria-hidden="true" />
      </ol>
    </Reveal>
  </div>
);

const walletHandoffContent = (
  <div className="wiwHandoff">
    {/* The mobile hand-off: "Open in Phantom" reopens the same page inside
        the wallet. Drawn in HTML/CSS so it doesn't date like a screenshot. */}
    <div className="wiwSectionHead">
      <Reveal className="wiwKicker">
        {i18n.t("pagesText.walletWalkthrough.onAPhone")}
      </Reveal>
      <Reveal as="h3" className="wiwTitle wiwTitle--sub" delay={80}>
        {i18n.t("pagesText.walletWalkthrough.theWalletOpensWrhse")}{" "}
        <span>{i18n.t("pagesText.walletWalkthrough.notTheOtherWayRound")}</span>
      </Reveal>
      <Reveal className="wiwLead" delay={140}>
        <p>
          {i18n.t("pagesText.walletWalkthrough.tapping")}{" "}
          <strong>{i18n.t("pagesText.walletWalkthrough.openInPhantom")}</strong>{" "}
          or{" "}
          <strong>
            {i18n.t("pagesText.walletWalkthrough.openInSolflare")}
          </strong>{" "}
          {i18n.t("pagesText.walletWalkthrough.followsThatWalletSDeep")}
        </p>
      </Reveal>
    </div>

    <Reveal className="wiwHandoffStage" delay={120}>
      <Phone
        className="wiwHandoffPhone"
        label={i18n.t("pagesText.walletWalkthrough.wrhseSConnectSheetIn")}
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
        {/* The same cart on both phones, to show the page carries over. */}
        <div className="wiwHandoffCart" aria-hidden="true">
          <span className="wiwHandoffCartTitle">
            {i18n.t("pagesText.walletWalkthrough.yourCart2Items")}
          </span>
          <span className="wiwHandoffItem">
            <i className="wiwMockThumb" />
            <span className="wiwHandoffItemText">
              <b>{i18n.t("pagesText.walletWalkthrough.oversizedCrewNeck")}</b>
              <em>{i18n.t("pagesText.walletWalkthrough.urbanRevolt")}</em>
            </span>
            <u>64.00</u>
          </span>
          <span className="wiwHandoffItem">
            <i className="wiwMockThumb wiwMockThumb--alt" />
            <span className="wiwHandoffItemText">
              <b>{i18n.t("pagesText.walletWalkthrough.liveSessionTicket")}</b>
              <em>{i18n.t("pagesText.walletWalkthrough.earlyBird")}</em>
            </span>
            <u>64.40</u>
          </span>
        </div>
        <div className="wiwHandoffSheet" aria-hidden="true">
          <span className="wiwHandoffSheetTitle">
            {i18n.t("pagesText.walletWalkthrough.connectAWallet")}
          </span>
          <span className="wiwHandoffWallet">
            <i className="wiwHandoffMark wiwHandoffMark--phantom" />
            <em>Phantom</em>
            <b>{i18n.t("pagesText.walletWalkthrough.openInPhantom")}</b>
          </span>
          <span className="wiwHandoffWallet">
            <i className="wiwHandoffMark wiwHandoffMark--solflare" />
            <em>Solflare</em>
            <b>{i18n.t("pagesText.walletWalkthrough.openInSolflare")}</b>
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
        <span className="wiwHandoffLinkNote">
          {i18n.t("pagesText.walletWalkthrough.theDeepLink")}
        </span>
      </div>

      <Phone
        className="wiwHandoffPhone"
        label={i18n.t(
          "pagesText.walletWalkthrough.theSameWrhseCheckoutReopened",
        )}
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
            {i18n.t("pagesText.walletWalkthrough.yourCart2Items")}
          </span>
          <span className="wiwHandoffItem">
            <i className="wiwMockThumb" />
            <span className="wiwHandoffItemText">
              <b>{i18n.t("pagesText.walletWalkthrough.oversizedCrewNeck")}</b>
              <em>{i18n.t("pagesText.walletWalkthrough.urbanRevolt")}</em>
            </span>
            <u>64.00</u>
          </span>
          <span className="wiwHandoffItem">
            <i className="wiwMockThumb wiwMockThumb--alt" />
            <span className="wiwHandoffItemText">
              <b>{i18n.t("pagesText.walletWalkthrough.liveSessionTicket")}</b>
              <em>{i18n.t("pagesText.walletWalkthrough.earlyBird")}</em>
            </span>
            <u>64.40</u>
          </span>
        </div>
        <div className="wiwHandoffPay" aria-hidden="true">
          <span className="wiwHandoffPayKicker">
            {i18n.t("pagesText.walletWalkthrough.approveTransfer")}
          </span>
          <strong className="wiwHandoffPayAmount">
            {i18n.t("pagesText.walletWalkthrough.t12840Usdc")}
          </strong>
          <span className="wiwHandoffPayRow">
            <em>{i18n.t("pagesText.walletWalkthrough.from")}</em>
            <i>{i18n.t("pagesText.walletWalkthrough.t7xkq9fd2")}</i>
          </span>
          <span className="wiwHandoffPayRow">
            <em>{i18n.t("pagesText.walletWalkthrough.network")}</em>
            <i>{i18n.t("pagesText.walletWalkthrough.solanaMainnet")}</i>
          </span>
          <span className="wiwHandoffPayRow">
            <em>{i18n.t("pagesText.walletWalkthrough.networkFee")}</em>
            <i>{i18n.t("pagesText.walletWalkthrough.asymp0001")}</i>
          </span>
          <span className="wiwHandoffApprove">
            {i18n.t("pagesText.walletWalkthrough.approve")}
          </span>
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
      <p>{i18n.t("pagesText.walletWalkthrough.onTheAndroidAppThere")}</p>
    </Reveal>
  </div>
);

interface WalletWalkthroughProps {
  countries: string[];
}

export default function WalletWalkthrough({
  countries,
}: WalletWalkthroughProps) {
  const { t } = useTranslation();
  return (
    <section className="wiwSection wiwSection--solana" id="how">
      {walletWalkthroughGrid}
      {walletHandoffContent}
      <Reveal className="wiwNote" delay={200}>
        <p>
          {t("pagesText.walletWalkthrough.wrhseShipsTo")}{" "}
          {countries.slice(0, -1).join(", ")} and{" "}
          {countries[countries.length - 1]}
          {t("pagesText.walletWalkthrough.checkoutOnlyOpensForA")}
        </p>
      </Reveal>
    </section>
  );
}
