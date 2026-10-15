import {
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
} from "@mui/material";
import type { SelectChangeEvent } from "@mui/material/Select";
import KeyboardArrowDownRounded from "@mui/icons-material/KeyboardArrowDownRounded";
import type { PaymentChain } from "../../api/multichainApi";
import type { EvmWallet } from "../../lib/evmWallet";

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
  onConnect: (wallet?: EvmWallet) => void;
}

// Brand colours for the dot beside each network name. Anything unknown stays neutral.
const DOT_COLOURS: Record<string, string> = {
  solana: "linear-gradient(135deg, #9945ff, #14f195)",
  "evm:8453": "#0052ff",
  "evm:84532": "#0052ff",
  "evm:137": "#8247e5",
  "evm:80002": "#8247e5",
};
const ChainDot = ({ chain }: { chain: string }) => (
  <span
    className="chainDot"
    aria-hidden="true"
    style={{ background: DOT_COLOURS[chain] || "var(--color-ink-faintest)" }}
  />
);

const ChainLabel = ({ option }: { option: ChainOption }) => (
  <span className="chainLabel">
    <ChainDot chain={option.chain} />
    <span className="chainName">{option.name}</span>
    {option.testnet && <span className="chainBadge">Test network</span>}
    {option.chain === "solana" && (
      <span className="chainBadge chainBadgeMuted">Default</span>
    )}
  </span>
);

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
  onConnect,
}: EvmMethodPanelProps) {
  const feeSymbol = evmChain?.nativeCurrency?.symbol || "ETH";
  return (
    <section className="evmPanel" aria-label="Payment network">
      <FormControl fullWidth size="small" className="modernField evmChainField">
        <InputLabel id="payment-chain-label">Payment network</InputLabel>
        <Select
          labelId="payment-chain-label"
          label="Payment network"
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
          <p>
            Pay in <strong>USDC</strong> on {evmChain?.name || "this network"}.
            You pay a small {feeSymbol} network fee, and your wallet asks you to
            confirm each transfer.
          </p>
          <div className="evmWalletButtons">
            {wallets.length === 0 ? (
              <>
                <Button className="evmConnectBtn" onClick={() => onConnect()}>
                  Connect wallet
                </Button>
                <p className="evmHint">
                  No wallet detected. On mobile, open this page in{" "}
                  <a
                    href={`https://phantom.app/ul/browse/${encodeURIComponent(window.location.href)}?ref=${encodeURIComponent(window.location.origin)}`}
                  >
                    Phantom
                  </a>
                  .
                </p>
              </>
            ) : (
              wallets.map((wallet) => (
                <Button
                  key={wallet.id}
                  className={`evmConnectBtn${walletAddress ? " is-connected" : ""}`}
                  onClick={() => onConnect(wallet)}
                >
                  {wallet.icon && (
                    <img src={wallet.icon} alt="" width={20} height={20} />
                  )}
                  {walletAddress ? "Reconnect" : "Connect"} {wallet.name}
                </Button>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
}
