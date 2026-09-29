// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import "./WalletDialog.scss";
import React from "react";
import SharedDialog from "../SharedDialog/SharedDialog";
import { listWalletProviders } from "../../walletProviders";
export default function WalletDialog({ open, onClose, connectWallet }) {
  return (
    <SharedDialog
      open={open}
      onClose={onClose}
      aria-labelledby="walletModalTitle"
      slotProps={{ paper: { className: "walletModal" } }}
    >
      <div className="walletModalHeader">
        <span id="walletModalTitle">Connect a wallet</span>
        <button
          className="walletModalClose"
          onClick={() => onClose()}
          aria-label="Close"
        >
          ×
        </button>
      </div>
      <div className="walletModalList">
        {listWalletProviders().map((w) => (
          <button
            key={w.id}
            className="walletModalOption"
            onClick={async () => {
              if (await connectWallet(w.id)) onClose();
            }}
          >
            <img src={w.icon} alt={w.name} className="walletIcon" />
            <span>{w.name}</span>
            <span className={`walletStatus ${w.installed ? "installed" : ""}`}>
              {w.installed
                ? "Detected"
                : w.canOpenInApp
                  ? `Open in ${w.name}`
                  : "Install"}
              {/* The one requirement this path has, said before the
                        tap rather than discovered afterwards: the link
                        opens the wallet's app, and there is no way for a
                        page to know whether it is there. */}
              {w.canOpenInApp && (
                <span className="walletStatusHint">needs the app</span>
              )}
            </span>
          </button>
        ))}
      </div>
    </SharedDialog>
  );
}
