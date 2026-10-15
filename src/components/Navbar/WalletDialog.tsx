import "./WalletDialog.scss";
import React, { useEffect, useState } from "react";
import SharedDialog from "../SharedDialog/SharedDialog";
import { listWalletProviders, type WalletId } from "../../walletProviders";

interface WalletDialogProps {
  open: boolean;
  onClose: () => void;
  connectWallet: (walletId: WalletId) => Promise<boolean | void>;
}

export default function WalletDialog({
  open,
  onClose,
  connectWallet,
}: WalletDialogProps) {
  const [connectingId, setConnectingId] = useState<WalletId | null>(null);
  // A wallet hand-off that never answers would otherwise leave every option
  // disabled the next time the dialog opens.
  useEffect(() => {
    if (!open) setConnectingId(null);
  }, [open]);
  return (
    <SharedDialog
      open={open}
      busy={connectingId !== null}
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
            disabled={connectingId !== null}
            aria-busy={connectingId === w.id}
            onClick={async () => {
              if (connectingId !== null) return;
              setConnectingId(w.id);
              try {
                if (await connectWallet(w.id)) onClose();
              } finally {
                setConnectingId(null);
              }
            }}
          >
            <img src={w.icon} alt={w.name} className="walletIcon" />
            <span>{connectingId === w.id ? "Connecting…" : w.name}</span>
            <span className={`walletStatus ${w.installed ? "installed" : ""}`}>
              {w.installed
                ? "Detected"
                : w.canOpenInApp
                  ? `Open in ${w.name}`
                  : "Install"}
              {/* Say up front that this opens the wallet app, which must be
                  installed. */}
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
