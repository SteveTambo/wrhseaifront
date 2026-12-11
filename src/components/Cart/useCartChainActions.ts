import type { PaymentChain } from "../../api/multichainApi";
import i18n from "../../i18n";
import {
  clearEvmAttempt,
  locallyUnsentEvmAttempt,
  readEvmAttempt,
  rememberReplacedEvmAttempt,
} from "../../lib/evmPending";
import {
  connectEvmWallet,
  canExecuteAtomicBatch,
  discoverEvmWallets,
} from "../../lib/evmWallet";
import type { EvmWallet } from "../../lib/evmWallet";
import { readPendingPayment } from "../../lib/pendingPayment";
import { checkoutOffersScan } from "../../lib/checkoutScanMode";
import { isMobileBrowser, isMobileDevice } from "../../walletProviders";
import { isMwaAvailable } from "../../lib/mwaBridge";

type PaymentFlow = {
  showError: (message: string) => void;
  clearQuote?: () => void;
};
type EvmPaymentFlow = PaymentFlow & {
  // Only the EVM flow clears its message by passing null.
  showError: (message: string | null) => void;
  checkBeforeSwitch: () => Promise<boolean>;
};
type ChainOption = PaymentChain;
type Options = {
  chains: ChainOption[];
  paymentChain: string;
  setPaymentChain: (chain: string) => void;
  loading: boolean;
  paymentFlow: PaymentFlow;
  evmPaymentFlow: EvmPaymentFlow;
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
    if (isMobileDevice()) return;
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
    if (isMobileDevice() && chain.startsWith("evm:")) return;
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
    const attempt = readEvmAttempt();
    if (locallyUnsentEvmAttempt(attempt)) {
      // Nothing was handed to a wallet, so a slow or failed status check must
      // not trap the buyer on this network.
      if (attempt.intent) rememberReplacedEvmAttempt(attempt.key);
      clearEvmAttempt();
      options.evmPaymentFlow.clearQuote?.();
      options.evmPaymentFlow.showError(null);
    } else if (attempt && !(await options.evmPaymentFlow.checkBeforeSwitch())) {
      return;
    }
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
