import type { PaymentChain } from "../../api/multichainApi";
import i18n from "../../i18n";
import { connectEvmWallet, discoverEvmWallets } from "../../lib/evmWallet";
import type { EvmWallet } from "../../lib/evmWallet";
import { readPendingPayment } from "../../lib/pendingPayment";
import { isMobileBrowser } from "../../walletProviders";
import { isMwaAvailable } from "../../lib/mwaBridge";

type PaymentFlow = {
  showError: (message: string) => void;
};
type ChainOption = PaymentChain;
type Options = {
  chains: ChainOption[];
  paymentChain: string;
  setPaymentChain: (chain: string) => void;
  loading: boolean;
  paymentFlow: PaymentFlow;
  evmPaymentFlow: PaymentFlow & { checkBeforeSwitch: () => Promise<boolean> };
  solanaPaymentFlow: PaymentFlow & { hasPendingScan: () => boolean };
  solanaWalletAddress: string | null;
  setEvmWalletAddress: (address: string | null) => void;
  setPaymentMode: (mode: "scan" | "wallet") => void;
  setPaymentMethod: (method: "USDC" | "HBX") => void;
};

export default function useCartChainActions(options: Options) {
  const connectEvm = async (
    wallet?: EvmWallet,
    target = options.chains.find(
      (chain) => chain.chain === options.paymentChain,
    ),
  ) => {
    if (!target) return;
    try {
      const selectedWallet =
        wallet ||
        (target.paymentMode === "arc-router"
          ? (await discoverEvmWallets()).find(
              (item) => item.brand === "metamask",
            )
          : undefined);
      if (!selectedWallet) {
        options.paymentFlow.showError(
          i18n.t("ui.useCartChainActions.couldNotConnectThisWallet"),
        );
        return;
      }
      options.setEvmWalletAddress(
        await connectEvmWallet(target, selectedWallet),
      );
    } catch (error) {
      options.paymentFlow.showError(
        error instanceof Error
          ? error.message
          : i18n.t("ui.useCartChainActions.couldNotConnectThisWallet"),
      );
    }
  };

  const changeChain = async (chain: string) => {
    if (chain === options.paymentChain || options.loading) return;
    if (
      readPendingPayment("checkout") ||
      options.solanaPaymentFlow.hasPendingScan()
    ) {
      options.paymentFlow.showError(
        i18n.t("ui.useCartChainActions.resolveYourPreviousSolanaPayment"),
      );
      return;
    }
    if (!(await options.evmPaymentFlow.checkBeforeSwitch())) return;
    options.setPaymentChain(chain);
    options.setEvmWalletAddress(null);
    options.setPaymentMode(
      chain === "solana" &&
        !isMobileBrowser() &&
        !isMwaAvailable() &&
        !options.solanaWalletAddress
        ? "scan"
        : "wallet",
    );
    options.setPaymentMethod("USDC");
    if (chain.startsWith("evm:")) {
      const target = options.chains.find((item) => item.chain === chain);
      const wallets = await discoverEvmWallets();
      const preferred =
        target?.paymentMode === "arc-router"
          ? wallets.find((wallet) => wallet.brand === "metamask")
          : wallets.find((wallet) => wallet.recommended) ||
            wallets.find((wallet) => wallet.brand === "metamask");
      if (target && preferred) await connectEvm(preferred, target);
    }
  };

  return { connectEvm, changeChain };
}
