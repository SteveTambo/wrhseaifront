import type { PaymentChain } from "../../api/multichainApi";
import i18n from "../../i18n";
import {
  connectEvmWallet,
  canExecuteAtomicBatch,
  discoverEvmWallets,
} from "../../lib/evmWallet";
import type { EvmWallet } from "../../lib/evmWallet";
import { readPendingPayment } from "../../lib/pendingPayment";
import { checkoutOffersScan } from "../../lib/checkoutScanMode";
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
  setEvmConnecting?: (connecting: boolean) => void;
  isEvmConnecting?: () => boolean;
  setPaymentMode: (mode: "scan" | "wallet") => void;
  setPaymentMethod: (method: "USDC" | "HBX") => void;
  hasPendingArcScan?: () => boolean;
};

export default function useCartChainActions(options: Options) {
  const connectEvm = async (
    wallet?: EvmWallet,
    target = options.chains.find(
      (chain) => chain.chain === options.paymentChain,
    ),
  ) => {
    if (!target || options.isEvmConnecting?.()) return;
    options.setEvmConnecting?.(true);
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
      const address = await connectEvmWallet(target, selectedWallet);
      if (
        target.paymentMode === "arc-router" &&
        (!target.chainId ||
          !(await canExecuteAtomicBatch(
            selectedWallet.provider,
            address,
            target.chainId,
          )))
      ) {
        options.setEvmWalletAddress(null);
        throw new Error(i18n.t("ui.evmWallet.arcNeedsAtomicWallet"));
      }
      options.setEvmWalletAddress(address);
    } catch (error) {
      options.paymentFlow.showError(
        error instanceof Error
          ? error.message
          : i18n.t("ui.useCartChainActions.couldNotConnectThisWallet"),
      );
    } finally {
      options.setEvmConnecting?.(false);
    }
  };

  const changeChain = async (chain: string) => {
    if (chain === options.paymentChain || options.loading) return;
    if (
      readPendingPayment("checkout") ||
      options.solanaPaymentFlow.hasPendingScan() ||
      options.hasPendingArcScan?.()
    ) {
      options.paymentFlow.showError(
        i18n.t("ui.useCartChainActions.resolveYourPreviousSolanaPayment"),
      );
      return;
    }
    if (!(await options.evmPaymentFlow.checkBeforeSwitch())) return;
    options.setPaymentChain(chain);
    options.setEvmWalletAddress(null);
    const desktopArc =
      chain === "evm:5042002" &&
      checkoutOffersScan({
        isEvm: true,
        paymentChain: chain,
        mobile: isMobileBrowser(),
        androidWallet: isMwaAvailable(),
      });
    options.setPaymentMode(
      desktopArc ||
        (chain === "solana" &&
          !isMobileBrowser() &&
          !isMwaAvailable() &&
          !options.solanaWalletAddress)
        ? "scan"
        : "wallet",
    );
    options.setPaymentMethod("USDC");
    if (chain.startsWith("evm:") && !desktopArc) {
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
