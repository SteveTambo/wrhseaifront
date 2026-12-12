import "./WalletDialog.scss";
import { useTranslation } from "../../i18n";
import React, { useEffect, useState } from "react";
import SharedDialog from "../SharedDialog/SharedDialog";
import {
  isMobileDevice,
  listWalletProviders,
  type WalletId,
} from "../../walletProviders";
import { discoverEvmWallets } from "../../lib/evmWallet";
import type { EvmWallet } from "../../lib/evmWallet";

interface WalletDialogProps {
  open: boolean;
  onClose: () => void;
  connectWallet: (walletId: WalletId) => Promise<boolean | void>;
  connectMetaMask?: (wallet?: EvmWallet) => Promise<boolean>;
  evmWalletAddress?: string | null;
}

export default function WalletDialog({
  open,
  onClose,
  connectWallet,
  connectMetaMask,
  evmWalletAddress,
}: WalletDialogProps) {
  const { t } = useTranslation();
  const mobile = isMobileDevice();
  const [connectingId, setConnectingId] = useState<
    WalletId | "metamask" | null
  >(null);
  const [metaMaskWallet, setMetaMaskWallet] = useState<EvmWallet | undefined>();
  const [metaMaskDiscoveryComplete, setMetaMaskDiscoveryComplete] =
    useState(false);
  const canOpenMetaMaskInApp =
    metaMaskDiscoveryComplete && !metaMaskWallet && mobile;
  useEffect(() => {
    if (!open || !connectMetaMask || mobile) {
      setConnectingId(null);
      setMetaMaskWallet(undefined);
      setMetaMaskDiscoveryComplete(false);
      return undefined;
    }
    let active = true;
    discoverEvmWallets().then((wallets) => {
      if (active) {
        setMetaMaskWallet(
          wallets.find((wallet) => wallet.brand === "metamask"),
        );
        setMetaMaskDiscoveryComplete(true);
      }
    });
    return () => {
      active = false;
    };
  }, [mobile, open, connectMetaMask]);
  return (
    <SharedDialog
      open={open}
      busy={connectingId !== null}
      onClose={onClose}
      aria-labelledby="walletModalTitle"
      aria-describedby="walletModalDescription"
      slotProps={{ paper: { className: "walletModal" } }}
    >
      <div className="walletModalHeader">
        <div className="walletModalHeading">
          <span id="walletModalTitle">{t("walletDialog.title")}</span>
          <span className="walletModalSubtitle" id="walletModalDescription">
            {t("walletDialog.subtitle")}
          </span>
        </div>
        <button
          type="button"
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
            <img src={w.icon} alt="" className="walletIcon" />
            <span>
              {connectingId === w.id ? t("walletDialog.connecting") : w.name}
            </span>
            <span
              className={`walletStatus${w.installed ? " installed" : w.canOpenInApp ? " openInApp" : ""}`}
            >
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
        {connectMetaMask && !mobile && (
          <button
            className="walletModalOption"
            disabled={connectingId !== null}
            aria-busy={connectingId === "metamask"}
            onClick={async () => {
              if (connectingId !== null) return;
              setConnectingId("metamask");
              try {
                if (await connectMetaMask(metaMaskWallet)) onClose();
              } finally {
                setConnectingId(null);
              }
            }}
          >
            <img
              src={metaMaskWallet?.icon ?? "/img/metamask.svg"}
              alt=""
              className="walletIcon"
            />
            <span>
              {connectingId === "metamask"
                ? t("walletDialog.connecting")
                : "MetaMask"}
            </span>
            <span
              className={`walletStatus${metaMaskWallet ? " installed" : canOpenMetaMaskInApp ? " openInApp" : ""}`}
            >
              {evmWalletAddress
                ? `${evmWalletAddress.slice(0, 6)}…${evmWalletAddress.slice(-4)}`
                : metaMaskWallet
                  ? t("walletDialog.detected")
                  : canOpenMetaMaskInApp
                    ? t("walletDialog.openIn", { wallet: "MetaMask" })
                    : t("walletDialog.install")}
              {canOpenMetaMaskInApp && (
                <span className="walletStatusHint">
                  {t("walletDialog.needsApp")}
                </span>
              )}
            </span>
          </button>
        )}
      </div>
    </SharedDialog>
  );
}
