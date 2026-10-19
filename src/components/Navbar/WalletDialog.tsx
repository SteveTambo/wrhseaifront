import "./WalletDialog.scss";
import { useTranslation } from "../../i18n";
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
  const { t } = useTranslation();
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
        <span id="walletModalTitle">{t("walletDialog.title")}</span>
        <button
          className="walletModalClose"
          onClick={() => onClose()}
          aria-label={t("walletDialog.close")}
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
            <span>
              {connectingId === w.id ? t("walletDialog.connecting") : w.name}
            </span>
            <span className={`walletStatus ${w.installed ? "installed" : ""}`}>
              {w.installed
                ? t("walletDialog.detected")
                : w.canOpenInApp
                  ? t("walletDialog.openIn", { wallet: w.name })
                  : t("walletDialog.install")}
              {/* Say up front that this opens the wallet app, which must be
                  installed. */}
              {w.canOpenInApp && (
                <span className="walletStatusHint">
                  {t("walletDialog.needsApp")}
                </span>
              )}
            </span>
          </button>
        ))}
      </div>
    </SharedDialog>
  );
}
