import {
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
} from "@mui/material";
import type { SelectChangeEvent } from "@mui/material/Select";
import KeyboardArrowDownRounded from "@mui/icons-material/KeyboardArrowDownRounded";
import { Trans } from "react-i18next";
import type { PaymentChain } from "../../api/multichainApi";
import type { EvmWallet } from "../../lib/evmWallet";
import { useTranslation } from "../../i18n";
import { openExternal } from "../../lib/native";
import { withCartParam } from "../../lib/cartHandoff";
import type { CartItem } from "../../redux/cartReducer";
import { isMobileDevice, metamaskBrowseUrl } from "../../walletProviders";

export interface ChainOption {
  chain: string;
  name: string;
  testnet?: boolean;
}

interface EvmMethodPanelProps {
  options: ChainOption[];
  paymentChain: string;
  onChangeChain: (chain: string) => void;
  isEvm: boolean;
  evmChain?: PaymentChain;
  wallets: EvmWallet[];
  walletAddress?: string | null;
  products?: CartItem[];
  connecting?: boolean;
  onConnect: (wallet?: EvmWallet) => void;
}

// Brand colours for the dot beside each network name. Anything unknown stays neutral.
const DOT_COLOURS: Record<string, string> = {
  solana: "linear-gradient(135deg, #9945ff, #14f195)",
  "evm:8453": "#0052ff",
  "evm:84532": "#0052ff",
  "evm:137": "#8247e5",
  "evm:80002": "#8247e5",
  "evm:5042": "#171717",
  "evm:5042002": "#171717",
};
const ChainDot = ({ chain }: { chain: string }) => (
  <span
    className="chainDot"
    aria-hidden="true"
    style={{ background: DOT_COLOURS[chain] || "var(--color-ink-faintest)" }}
  />
);

const ChainLabel = ({ option }: { option: ChainOption }) => {
  const { t } = useTranslation();
  return (
    <span className="chainLabel">
      <ChainDot chain={option.chain} />
      <span className="chainName">{option.name}</span>
      {option.testnet && (
        <span className="chainBadge">{t("cart.evm.testNetwork")}</span>
      )}
      {option.chain === "solana" && (
        <span className="chainBadge chainBadgeMuted">
          {t("cart.evm.defaultNetwork")}
        </span>
      )}
    </span>
  );
};

function ArcMetaMaskActions({
  metaMask,
  walletAddress,
  connecting,
  openInAppUrl,
  onConnect,
}: {
  metaMask?: EvmWallet;
  walletAddress?: string | null;
  connecting: boolean;
  openInAppUrl: string | null;
  onConnect: (wallet?: EvmWallet) => void;
}) {
  const { t } = useTranslation();
  const shortAddress = walletAddress
    ? `${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)}`
    : "";
  if (!metaMask && !walletAddress) {
    if (openInAppUrl)
      return (
        <>
          <Button
            className="evmConnectBtn"
            onClick={() => openExternal(openInAppUrl)}
          >
            {t("walletDialog.openIn", { wallet: "MetaMask" })}
          </Button>
          <p className="evmHint">{t("walletDialog.needsApp")}</p>
        </>
      );
    return (
      <Button
        className="evmConnectBtn"
        component="a"
        href="https://metamask.io/download/"
        target="_blank"
        rel="noopener noreferrer"
      >
        {t("cart.evm.installMetaMask")}
      </Button>
    );
  }
  if (connecting)
    return (
      <>
        <Button className="evmConnectBtn" disabled aria-busy="true">
          {t("cart.evm.waitingForMetaMask")}
        </Button>
        <p className="evmHint">{t("cart.evm.openMetaMaskPrompt")}</p>
      </>
    );
  if (walletAddress)
    return (
      <div className="evmConnectedRow">
        {metaMask?.icon && (
          <img src={metaMask.icon} alt="" width={20} height={20} />
        )}
        <span>{t("cart.evm.connected")}</span>
        <span className="evmConnectedAddress">{shortAddress}</span>
        <Button
          className="evmAccountSwitch"
          onClick={() => onConnect(metaMask)}
        >
          {t("cart.evm.useAnotherAccount")}
        </Button>
      </div>
    );
  return (
    <Button className="evmConnectBtn" onClick={() => onConnect(metaMask)}>
      {metaMask?.icon && (
        <img src={metaMask.icon} alt="" width={20} height={20} />
      )}
      {t("cart.evm.connectMetaMask")}
    </Button>
  );
}

/**
 * The network picker and EVM wallet buttons for checkout. Rendered only when the
 * merchant accepts at least one EVM chain and the buyer's wallet is Phantom; Solana
 * checkout never depends on it.
 *
 */
export default function EvmMethodPanel({
  options,
  paymentChain,
  onChangeChain,
  isEvm,
  evmChain,
  wallets,
  walletAddress,
  products = [],
  connecting = false,
  onConnect,
}: EvmMethodPanelProps) {
  const { t } = useTranslation();
  const feeSymbol = evmChain?.nativeCurrency?.symbol || "ETH";
  const isArc = evmChain?.paymentMode === "arc-router";
  const openInMetaMaskUrl =
    isEvm && isMobileDevice() && typeof window !== "undefined"
      ? metamaskBrowseUrl(withCartParam(window.location.href, products))
      : null;
  const visibleWallets = isArc
    ? wallets.filter((wallet) => wallet.brand === "metamask").slice(0, 1)
    : wallets;
  return (
    <section className="evmPanel" aria-label={t("cart.evm.networkLabel")}>
      <FormControl fullWidth size="small" className="modernField evmChainField">
        <InputLabel id="payment-chain-label">
          {t("cart.evm.networkLabel")}
        </InputLabel>
        <Select
          labelId="payment-chain-label"
          label={t("cart.evm.networkLabel")}
          value={paymentChain}
          IconComponent={KeyboardArrowDownRounded}
          onChange={(event: SelectChangeEvent<string>) =>
            onChangeChain(event.target.value)
          }
          renderValue={(value) => (
            <ChainLabel
              option={
                options.find((o) => o.chain === value) || {
                  chain: value,
                  name: value,
                }
              }
            />
          )}
          MenuProps={{ slotProps: { paper: { className: "evmChainMenu" } } }}
        >
          {options.map((chain) => (
            <MenuItem key={chain.chain} value={chain.chain}>
              <ChainLabel option={chain} />
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      {isEvm && (
        <div className="evmNotice">
          {isArc ? (
            <p>{t("cart.evm.arcPayNotice")}</p>
          ) : (
            <p>
              <Trans
                i18nKey="cart.evm.paymentNotice"
                values={{
                  network: evmChain?.name || "this network",
                  feeSymbol,
                }}
                components={{ strong: <strong /> }}
              />
            </p>
          )}
          <div className="evmWalletButtons">
            {isArc ? (
              <ArcMetaMaskActions
                metaMask={visibleWallets[0]}
                walletAddress={walletAddress}
                connecting={connecting}
                openInAppUrl={openInMetaMaskUrl}
                onConnect={onConnect}
              />
            ) : visibleWallets.length === 0 ? (
              <>
                <Button className="evmConnectBtn" onClick={() => onConnect()}>
                  {t("cart.evm.connectWallet")}
                </Button>
                <p className="evmHint">
                  {t("cart.evm.noWalletDetected")}{" "}
                  <a
                    href={openInMetaMaskUrl ?? "https://metamask.io/download/"}
                  >
                    MetaMask
                  </a>{" "}
                  {openInMetaMaskUrl && <>({t("walletDialog.needsApp")}) </>}
                  {t("cart.evm.walletOr")}{" "}
                  <a
                    href={`https://phantom.app/ul/browse/${encodeURIComponent(window.location.href)}?ref=${encodeURIComponent(window.location.origin)}`}
                  >
                    {t("cart.evm.phantom")}
                  </a>
                  .
                </p>
              </>
            ) : (
              visibleWallets.map((wallet) => (
                <Button
                  key={wallet.id}
                  className={`evmConnectBtn${walletAddress ? " is-connected" : ""}`}
                  onClick={() => onConnect(wallet)}
                >
                  {wallet.icon && (
                    <img src={wallet.icon} alt="" width={20} height={20} />
                  )}
                  {walletAddress
                    ? t("cart.evm.reconnectWallet")
                    : t("cart.evm.connectWallet")}{" "}
                  {wallet.name}
                </Button>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
}
