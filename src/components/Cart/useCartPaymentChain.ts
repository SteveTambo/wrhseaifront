import { useEffect, useRef, useState } from "react";
import { fetchCheckoutChains } from "../../api/multichainApi";
import {
  discoverEvmWallets,
  restoreEvmAccount,
  canExecuteAtomicBatch,
} from "../../lib/evmWallet";
import type { EvmWallet } from "../../lib/evmWallet";
import { readEvmAttempt } from "../../lib/evmPending";
import {
  ARC_CHECKOUT_ENABLED,
  EVM_CHECKOUT_ENABLED,
  showChainPicker,
} from "../../lib/evmFeature";
import { SOLANA_CLUSTER } from "../../lib/solanaCluster";
import usePaymentFlow from "../../hooks/usePaymentFlow";
import useEvmPaymentFlow from "../../hooks/useEvmPaymentFlow";
import { checkoutOffersScan } from "../../lib/checkoutScanMode";
import {
  isMobileBrowser,
  isMobileDevice,
  getStoredWalletId,
} from "../../walletProviders";
import { isMwaAvailable } from "../../lib/mwaBridge";
import useArcDesktopScan from "./useArcDesktopScan";
import type { CartItem } from "../../redux/cartReducer";
import useCartChainActions from "./useCartChainActions";
import useClearQuoteOnCartChange from "./useClearQuoteOnCartChange";

type CheckoutProduct = CartItem;
type CartPaymentMethod = "USDC" | "HBX";
const ARC_TESTNET_CHAIN_ID = 5042002;
const ARC_TESTNET_CHAIN = `evm:${ARC_TESTNET_CHAIN_ID}`;
type Options = {
  products: CheckoutProduct[];
  solanaWalletAddress: string | null;
  setStep: (step: string) => void;
  setOpen: (open: boolean) => void;
};
const CART_PAYMENT_METHODS = ["USDC", "HBX"] as const;
const discoverCheckoutWallets = async (
  isArc: boolean,
  restoreAccount: boolean,
) => {
  const found = await discoverEvmWallets();
  const wallets = found.filter((wallet) =>
    isArc
      ? wallet.brand === "metamask"
      : wallet.brand === "phantom" ||
        wallet.brand === "metamask" ||
        wallet.brand === "local-test",
  );
  const offered = isArc ? wallets.slice(0, 1) : wallets;
  if (!restoreAccount) return { wallets: offered, restoredAddress: null };
  for (const wallet of offered) {
    const restoredAddress = await restoreEvmAccount(wallet).catch(() => null);
    if (!restoredAddress) continue;
    if (
      isArc &&
      !(await canExecuteAtomicBatch(
        wallet.provider,
        restoredAddress,
        ARC_TESTNET_CHAIN_ID,
      ).catch(() => false))
    )
      continue;
    return { wallets: offered, restoredAddress };
  }
  return { wallets: offered, restoredAddress: null };
};
const acceptedMethodsForProduct = (
  product: CheckoutProduct,
): CartPaymentMethod[] =>
  Array.isArray(product.acceptedPaymentMethods) &&
  product.acceptedPaymentMethods.length > 0
    ? (product.acceptedPaymentMethods as CartPaymentMethod[])
    : ["USDC"];
const getAvailablePaymentMethods = (
  products: CheckoutProduct[],
  isEvm: boolean,
): CartPaymentMethod[] =>
  products.reduce(
    (common, product) =>
      common.filter((method) =>
        acceptedMethodsForProduct(product).includes(method),
      ),
    CART_PAYMENT_METHODS.filter((method) => !isEvm || method === "USDC"),
  );
const chooseFlow = (
  isEvm: boolean,
  evmFlow: ReturnType<typeof useEvmPaymentFlow>,
  solanaFlow: ReturnType<typeof usePaymentFlow>,
) => (isEvm || evmFlow.completedOrder ? evmFlow : solanaFlow);
const chainOptionsFor = (
  chains: Awaited<ReturnType<typeof fetchCheckoutChains>>,
  mobile: boolean,
) => {
  const checkoutChains = mobile
    ? []
    : chains.filter((chain) => chain.chain === ARC_TESTNET_CHAIN);
  return {
    evmAvailable: checkoutChains.length > 0,
    chainOptions: [
      {
        chain: "solana",
        name: "Solana",
        testnet: SOLANA_CLUSTER === "devnet",
      },
      ...checkoutChains,
    ],
  };
};
const useCheckoutChains = (productKey: string, mobile: boolean) => {
  const [chains, setChains] = useState<
    Awaited<ReturnType<typeof fetchCheckoutChains>>
  >([]);
  useEffect(() => {
    const noChains = (current: typeof chains) =>
      current.length ? [] : current;
    if (mobile || !EVM_CHECKOUT_ENABLED || !productKey) {
      setChains(noChains);
      return;
    }
    const controller = new AbortController();
    fetchCheckoutChains(productKey.split(","), controller.signal)
      .then((ready) => {
        if (!controller.signal.aborted)
          setChains(
            ready.filter(
              (chain) =>
                chain.chain.startsWith("evm:") &&
                chain.chain !== "evm:5042" &&
                (chain.chain !== ARC_TESTNET_CHAIN || ARC_CHECKOUT_ENABLED),
            ),
          );
      })
      .catch(() => {
        if (!controller.signal.aborted) setChains(noChains);
      });
    return () => controller.abort();
  }, [mobile, productKey]);
  return chains;
};

export default function useCartPaymentChain({
  products,
  solanaWalletAddress,
  setStep,
  setOpen,
}: Options) {
  const mobile = isMobileDevice();
  const [paymentChain, setPaymentChain] = useState<string>(() =>
    mobile
      ? "solana"
      : String(
          readEvmAttempt()?.request.paymentChain ||
            (import.meta.env.DEV &&
            import.meta.env.VITE_LOCAL_ARC_PREVIEW === "true"
              ? "evm:5042002"
              : "solana"),
        ),
  );
  const productKey = products.map((product) => product.id).join(",");
  const chains = useCheckoutChains(productKey, mobile);
  const [evmWalletAddress, setEvmWalletAddress] = useState<string | null>(null);
  const isEvm = paymentChain.startsWith("evm:");
  const walletAddress = isEvm ? evmWalletAddress : solanaWalletAddress;
  const solanaPaymentFlow = usePaymentFlow();
  const evmPaymentFlow = useEvmPaymentFlow();
  const paymentFlow = chooseFlow(isEvm, evmPaymentFlow, solanaPaymentFlow);
  const { loading, completedOrder } = paymentFlow;
  const scan = "scan" in paymentFlow ? paymentFlow.scan : null;
  const arcDesktop = useArcDesktopScan({ products, setStep, setOpen });
  const scanAvailable = checkoutOffersScan({
    isEvm,
    paymentChain,
    mobile: isMobileBrowser(),
    androidWallet: isMwaAvailable(),
  });
  const [paymentMode, setPaymentModeState] = useState<"scan" | "wallet">(
    scanAvailable && !walletAddress ? "scan" : "wallet",
  );
  const modeChosenRef = useRef(false);
  const setPaymentMode = (mode: "scan" | "wallet") => {
    modeChosenRef.current = true;
    setPaymentModeState(mode);
  };
  useEffect(() => {
    if (modeChosenRef.current) return;
    setPaymentModeState(scanAvailable && !walletAddress ? "scan" : "wallet");
  }, [walletAddress, scanAvailable]);

  useEffect(() => {
    if (completedOrder) {
      setStep("SUCCESS");
      setOpen(true);
    } else if (scan) {
      setStep("SCAN");
      setOpen(true);
    }
  }, [completedOrder, scan, setOpen, setStep]);

  const availablePaymentMethods = getAvailablePaymentMethods(products, isEvm);
  const [paymentMethod, setPaymentMethod] = useState<CartPaymentMethod>("USDC");
  useEffect(() => {
    if (!availablePaymentMethods.includes(paymentMethod)) {
      setPaymentMethod(availablePaymentMethods[0] || "USDC");
    }
  }, [availablePaymentMethods, paymentMethod]);

  useClearQuoteOnCartChange(products, evmPaymentFlow.clearQuote);
  const { evmAvailable, chainOptions } = chainOptionsFor(chains, mobile);
  const [evmWallets, setEvmWallets] = useState<EvmWallet[]>([]);
  const [evmConnecting, setEvmConnectingState] = useState(false);
  const evmConnectingRef = useRef(false);
  const setEvmConnecting = (connecting: boolean) => {
    evmConnectingRef.current = connecting;
    setEvmConnectingState(connecting);
  };
  const showPicker =
    !mobile &&
    showChainPicker({
      evmAvailable,
      solanaAddress: solanaWalletAddress,
      walletId: getStoredWalletId(),
      onEvm: isEvm,
      evmWalletAvailable:
        isEvm && paymentChain === ARC_TESTNET_CHAIN
          ? evmWallets.some((wallet) => wallet.brand === "metamask")
          : evmWallets.some(
              (wallet) =>
                wallet.brand === "phantom" || wallet.brand === "metamask",
            ),
    });
  const evmAddressRef = useRef(evmWalletAddress);
  evmAddressRef.current = evmWalletAddress;
  useEffect(() => {
    if (mobile || !EVM_CHECKOUT_ENABLED || !productKey) return;
    let cancelled = false;
    const isArc = isEvm && paymentChain === ARC_TESTNET_CHAIN;
    discoverCheckoutWallets(isArc, isEvm && !evmAddressRef.current).then(
      ({ wallets, restoredAddress }) => {
        if (cancelled) return;
        setEvmWallets(wallets);
        if (restoredAddress)
          setEvmWalletAddress((current) => current || restoredAddress);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [isEvm, mobile, paymentChain, productKey]);

  const { connectEvm, changeChain } = useCartChainActions({
    chains,
    paymentChain,
    setPaymentChain,
    loading,
    paymentFlow,
    evmPaymentFlow,
    solanaPaymentFlow,
    solanaWalletAddress,
    setEvmWalletAddress,
    setEvmConnecting,
    isEvmConnecting: () => evmConnectingRef.current,
    setPaymentMode,
    setPaymentMethod,
    hasPendingArcScan: () => arcDesktop.hasPendingArcScan,
  });

  return {
    paymentChain,
    isEvm,
    walletAddress,
    setEvmWalletAddress,
    chains,
    evmWalletAddress,
    evmWallets,
    evmConnecting,
    evmAvailable,
    chainOptions,
    showPicker,
    scanAvailable,
    paymentMode,
    setPaymentMode,
    paymentMethod,
    setPaymentMethod,
    availablePaymentMethods,
    paymentFlow,
    solanaPaymentFlow,
    evmPaymentFlow,
    changeChain,
    connectEvm,
    ...arcDesktop,
    arcAmountOnPhone: arcDesktop.arcScan?.totalUsdc == null,
  };
}
