import React from "react";
import { useReveal } from "../WhatIsWrhse/Reveal";

const SAMPLE_KEY = "Q3vR8kT1mZpX0aLw7NcY5eHbJ2sUdG9fKqV4tA6yW_o";
const SAMPLE_KEY_PREVIEW = `${SAMPLE_KEY.slice(0, 4)}••••••••••${SAMPLE_KEY.slice(-4)}`;

// The key's journey: issued once on the IVANA dashboard's APIs page, then
// pasted into WRHSE's Payments setup, which keeps only a masked preview.
function KeyGraphic() {
  const [ref, shown] = useReveal({ threshold: 0.3 });
  const stageRef = /** @type {React.RefObject<HTMLDivElement>} */ (ref);

  return (
    <div
      ref={stageRef}
      className={`wivKeyStage${shown ? " isPlaying" : ""}`}
      role="img"
      aria-label="The IVANA dashboard's APIs page showing a newly issued tenant API key with a warning to save it now, and an arrow to WRHSE's Payments setup, where the pasted key is saved and shown only as a masked preview."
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
            <li>Home</li>
            <li>Orders</li>
            <li>VAT</li>
            <li>Payouts</li>
            <li>Logs</li>
            <li className="isActive">APIs</li>
            <li>Wallets</li>
          </ul>
          <div className="wivDashMain">
            <strong className="wivDashTitle">APIs</strong>
            <span className="wivDashWarn">
              Save your tenant API key now. It won&apos;t be shown again.
            </span>
            <span className="wivDashLabel">Tenant API key</span>
            <span className="wivKeyField">
              <code className="wivKeyText">{SAMPLE_KEY}</code>
            </span>
            <span className="wivDashButtons">
              <b className="wivDashCopy">Copy</b>
              <b className="wivDashGhost">Rotate</b>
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
        <span className="wivKeyHopNote">paste once</span>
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
            Connect your store&apos;s payments
          </strong>
          <span className="wivDashLabel">Tenant API key</span>
          <span className="wivPayInput">
            <i className="wivPayDots">••••••••••••••••••••</i>
          </span>
          <b className="wivPaySave">Save key</b>
          <span className="wivPayDone">
            <i className="wivPayTick">&#10003;</i>
            <span>
              <b>Payments connected</b>
              <em>Key on file {SAMPLE_KEY_PREVIEW}</em>
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

export { KeyGraphic };
