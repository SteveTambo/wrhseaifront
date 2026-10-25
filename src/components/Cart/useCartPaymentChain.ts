import { useEffect, useRef, useState } from "react";
import { fetchCheckoutChains } from "../../api/multichainApi";
import { discoverEvmWallets, restoreEvmAccount } from "../../lib/evmWallet";
import type { EvmWallet } from "../../lib/evmWallet";
import { readEvmAttempt } from "../../lib/evmPending";
import { EVM_CHECKOUT_ENABLED, showChainPicker } from "../../lib/evmFeature";
import { SOLANA_CLUSTER } from "../../lib/solanaCluster";
import usePaymentFlow from "../../hooks/usePaymentFlow";
import useEvmPaymentFlow from "../../hooks/useEvmPaymentFlow";
import { isMobileBrowser, getStoredWalletId } from "../../walletProviders";
import { isMwaAvailable } from "../../lib/mwaBridge";
import type { CartItem } from "../../redux/cartReducer";
import useCartChainActions from "./useCartChainActions";
import useClearQuoteOnCartChange from "./useClearQuoteOnCartChange";

type CheckoutProduct = CartItem;
type CartPaymentMethod = "USDC" | "HBX";
type Options = {
  products: CheckoutProduct[];
  solanaWalletAddress: string | null;
  setStep: (step: string) => void;
  setOpen: (open: boolean) => void;
};
const CART_PAYMENT_METHODS = ["USDC", "HBX"] as const;
const acceptedMethodsForProduct = (
  product: CheckoutProduct,
): CartPaymentMethod[] =>
  Array.isArray(product.acceptedPaymentMethods) &&
  product.acceptedPaymentMethods.length > 0
    ? (product.acceptedPaymentMethods as CartPaymentMethod[])
    : ["USDC"];

export default function useCartPaymentChain({
  products,
  solanaWalletAddress,
  setStep,
  setOpen,
}: Options) {
  const [paymentChain, setPaymentChain] = useState<string>(() =>
    String(readEvmAttempt()?.request.paymentChain || "solana"),
  );
  const [chains, setChains] = useState<
    Awaited<ReturnType<typeof fetchCheckoutChains>>
  >([]);
  const [evmWalletAddress, setEvmWalletAddress] = useState<string | null>(null);
  const isEvm = paymentChain.startsWith("evm:");
  const walletAddress = isEvm ? evmWalletAddress : solanaWalletAddress;
  const solanaPaymentFlow = usePaymentFlow();
  const evmPaymentFlow = useEvmPaymentFlow();
  const paymentFlow =
    isEvm || evmPaymentFlow.completedOrder ? evmPaymentFlow : solanaPaymentFlow;
  const { loading, completedOrder } = paymentFlow;
  const scan = "scan" in paymentFlow ? paymentFlow.scan : null;
  const scanAvailable = !isEvm && !isMobileBrowser() && !isMwaAvailable();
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

  const availablePaymentMethods = products.reduce(
    (common, product) =>
      common.filter((method) =>
        acceptedMethodsForProduct(product).includes(method),
      ),
    CART_PAYMENT_METHODS.filter((method) => !isEvm || method === "USDC"),
  );
  const [paymentMethod, setPaymentMethod] = useState<CartPaymentMethod>("USDC");
  useEffect(() => {
    if (!availablePaymentMethods.includes(paymentMethod)) {
      setPaymentMethod(availablePaymentMethods[0] || "USDC");
    }
  }, [availablePaymentMethods, paymentMethod]);

  const productKey = products.map((product) => product.id).join(",");
  useClearQuoteOnCartChange(products, evmPaymentFlow.clearQuote);
  useEffect(() => {
    // The list belongs to the cart it was fetched for: an empty cart or a failed fetch must
    // not leave the previous cart's chains on offer.
    const noChains = (current: typeof chains) =>
      current.length ? [] : current;
    if (!EVM_CHECKOUT_ENABLED || !productKey) {
      setChains(noChains);
      return;
    }
    const controller = new AbortController();
    fetchCheckoutChains(productKey.split(","), controller.signal)
      .then((ready) => {
        if (!controller.signal.aborted)
          setChains(ready.filter((chain) => chain.chain.startsWith("evm:")));
      })
      .catch(() => {
        if (!controller.signal.aborted) setChains(noChains);
      });
    return () => controller.abort();
  }, [productKey]);

  const evmAvailable = chains.length > 0;
  const chainOptions = [
    { chain: "solana", name: "Solana", testnet: SOLANA_CLUSTER === "devnet" },
    ...chains,
  ];
  const showPicker = showChainPicker({
    evmAvailable,
    solanaAddress: solanaWalletAddress,
    walletId: getStoredWalletId(),
    onEvm: isEvm,
  });
  const [evmWallets, setEvmWallets] = useState<EvmWallet[]>([]);
  const evmAddressRef = useRef(evmWalletAddress);
  evmAddressRef.current = evmWalletAddress;
  useEffect(() => {
    if (!isEvm) return;
    let cancelled = false;
    discoverEvmWallets().then(async (found) => {
      const offered = found.filter(
        (wallet) => wallet.recommended || wallet.id === "local-test",
      );
      if (cancelled) return;
      setEvmWallets(offered);
      // Restoring re-selects the wallet that owns later requests, so it must not override a
      // wallet the buyer has already connected.
      if (offered[0] && !evmAddressRef.current) {
        const restored = await restoreEvmAccount(offered[0]).catch(() => null);
        if (restored && !cancelled)
          setEvmWalletAddress((current) => current || restored);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isEvm]);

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
    setPaymentMode,
    setPaymentMethod,
  });

  return {
    paymentChain,
    isEvm,
    walletAddress,
    chains,
    evmWalletAddress,
    evmWallets,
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
  };
}
