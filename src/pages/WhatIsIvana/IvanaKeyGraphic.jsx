import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { useReveal } from "../WhatIsWrhse/Reveal";

const SAMPLE_KEY = "Q3vR8kT1mZpX0aLw7NcY5eHbJ2sUdG9fKqV4tA6yW_o";
const SAMPLE_KEY_PREVIEW = `${SAMPLE_KEY.slice(0, 4)}••••••••••${SAMPLE_KEY.slice(-4)}`;

// The key's journey: issued once on the IVANA dashboard's APIs page, then
// pasted into WRHSE's Payments setup, which keeps only a masked preview.
function KeyGraphic() {
  const { t } = useTranslation();
  const [ref, shown] = useReveal({ threshold: 0.3 });
  const stageRef = /** @type {React.RefObject<HTMLDivElement>} */ (ref);

  return (
    <div
      ref={stageRef}
      className={`wivKeyStage${shown ? " isPlaying" : ""}`}
      role="img"
      aria-label={t("pagesText.ivanaKeyGraphic.theIvanaDashboardSApis")}
    >
      <div className="wivWindow" aria-hidden="true">
        <div className="wivWindowChrome">
          <i />
          <i />
          <i />
          <span>ivanabeta.habixgroup.top</span>
        </div>
        <div className="wivWindowBody wivDash">
          <ul className="wivDashNav">
            <li>{t("pagesText.ivanaKeyGraphic.home")}</li>
            <li>{t("pagesText.ivanaKeyGraphic.orders")}</li>
            <li>VAT</li>
            <li>{t("pagesText.ivanaKeyGraphic.payouts")}</li>
            <li>{t("pagesText.ivanaKeyGraphic.logs")}</li>
            <li className="isActive">{t("pagesText.ivanaKeyGraphic.apis")}</li>
            <li>{t("pagesText.ivanaKeyGraphic.wallets")}</li>
          </ul>
          <div className="wivDashMain">
            <strong className="wivDashTitle">
              {t("pagesText.ivanaKeyGraphic.apis")}
            </strong>
            <span className="wivDashWarn">
              {t("pagesText.ivanaKeyGraphic.saveYourTenantApiKey")}
            </span>
            <span className="wivDashLabel">
              {t("pagesText.ivanaKeyGraphic.tenantApiKey")}
            </span>
            <span className="wivKeyField">
              <code className="wivKeyText">{SAMPLE_KEY}</code>
            </span>
            <span className="wivDashButtons">
              <b className="wivDashCopy">
                {t("pagesText.ivanaKeyGraphic.copy")}
              </b>
              <b className="wivDashGhost">
                {t("pagesText.ivanaKeyGraphic.rotate")}
              </b>
            </span>
          </div>
        </div>
      </div>

      <div className="wivKeyHop" aria-hidden="true">
        <span className="wivKeyHopRail">
          <svg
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
        <span className="wivKeyHopNote">
          {t("pagesText.ivanaKeyGraphic.pasteOnce")}
        </span>
      </div>

      <div className="wivWindow" aria-hidden="true">
        <div className="wivWindowChrome">
          <i />
          <i />
          <i />
          <span>www.wrhse.top/account/payments</span>
        </div>
        <div className="wivWindowBody wivPay">
          <strong className="wivPayTitle">
            {t("pagesText.ivanaKeyGraphic.connectYourStoreSPayments")}
          </strong>
          <span className="wivDashLabel">
            {t("pagesText.ivanaKeyGraphic.tenantApiKey")}
          </span>
          <span className="wivPayInput">
            <i className="wivPayDots">••••••••••••••••••••</i>
          </span>
          <b className="wivPaySave">{t("pagesText.ivanaKeyGraphic.saveKey")}</b>
          <span className="wivPayDone">
            <i className="wivPayTick">&#10003;</i>
            <span>
              <b>{t("pagesText.ivanaKeyGraphic.paymentsConnected")}</b>
              <em>
                {t("pagesText.ivanaKeyGraphic.keyOnFile")} {SAMPLE_KEY_PREVIEW}
              </em>
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

export { KeyGraphic };
