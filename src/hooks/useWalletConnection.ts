import { useCallback } from "react";
import i18n from "../i18n";
import { useDispatch, useSelector, useStore } from "react-redux";
import { clearWalletAddress, selectWalletAddress } from "../redux/walletSlice";
import type { RootState } from "../redux/store";
import { showToast } from "../lib/toastStore";
import { withCartParam } from "../lib/cartHandoff";
import { openExternal, tapFeedback } from "../lib/native";
import {
  clearStoredWallet,
  getStoredWalletId,
  setStoredWalletId,
  WALLET_PROVIDERS,
  type WalletId,
} from "../walletProviders";
import { asApiError } from "../lib/apiErrorMessage";
import useWalletConnectionBalances from "./useWalletConnectionBalances";
import useWalletConnectionEffects from "./useWalletConnectionEffects";
import {
  getWalletConnectionGeneration,
  nextWalletConnectionGeneration,
} from "./walletConnectionGeneration";

export default function useWalletConnection() {
  const dispatch = useDispatch();
  const store = useStore<RootState>();
  const walletAddress = useSelector(selectWalletAddress);
  const balanceState = useWalletConnectionBalances(walletAddress);
  const {
    activeAddressRef,
    usdcBalance,
    hbxBalance,
    hbxBalanceLoading,
    hbxBalanceError,
    resetBalances,
    setActiveAddress,
    refreshHbxBalance,
    refreshBalances,
  } = balanceState;

  const connectWallet = useCallback(
    async (walletId: WalletId) => {
      const walletConfig = WALLET_PROVIDERS[walletId];
      const provider = walletConfig?.getProvider();
      if (!provider) {
        // The wallet's browser has its own storage, so the cart travels in
        // the URL it opens.
        const openInAppUrl = walletConfig?.openInAppUrl?.(
          withCartParam(window.location.href, store.getState().cart.products),
        );
        if (openInAppUrl) {
          showToast(
            i18n.t("ui.useWalletConnection.openingWalletWithoutTheApp", {
              name: walletConfig.name,
            }),
            "info",
            6000,
          );
          openExternal(openInAppUrl);
          return false;
        }
        if (!walletConfig?.downloadUrl) {
          showToast(
            i18n.t("ui.useWalletConnection.thatWalletIsnTAvailable"),
            "error",
          );
          return false;
        }
        openExternal(walletConfig.downloadUrl);
        return false;
      }

      const connectionGeneration = nextWalletConnectionGeneration();
      try {
        const response = await provider.connect();
        if (connectionGeneration !== getWalletConnectionGeneration())
          return false;
        const publicKey = response?.publicKey ?? provider.publicKey;
        if (!publicKey)
          throw new Error(`${walletId} connected but returned no publicKey`);
        const address = publicKey.toString();
        setActiveAddress(address);
        setStoredWalletId(walletId);
        refreshBalances(publicKey);
        tapFeedback();
        return true;
      } catch (error) {
        console.error(error);
        const { name, message } = asApiError(error);
        const securityError =
          name === "SecurityError" ||
          /operation is insecure/i.test(message || "");
        showToast(
          securityError
            ? i18n.t("ui.useWalletConnection.yourBrowserBlockedSecureWallet")
            : message?.includes("wallet app")
              ? message
              : i18n.t("ui.useWalletConnection.couldnTConnectToThat"),
          "error",
        );
        return false;
      }
    },
    [refreshBalances, setActiveAddress, store],
  );

  const disconnectWallet = useCallback(async () => {
    nextWalletConnectionGeneration();
    const walletId = getStoredWalletId() as WalletId | null;
    const provider = walletId
      ? WALLET_PROVIDERS[walletId]?.getProvider()
      : null;
    try {
      if (provider?.disconnect) await provider.disconnect();
    } catch (error) {
      console.error(error);
    }
    clearStoredWallet();
    activeAddressRef.current = null;
    dispatch(clearWalletAddress());
    resetBalances();
  }, [dispatch, activeAddressRef, resetBalances]);
  useWalletConnectionEffects({
    walletAddress,
    activeAddressRef,
    setActiveAddress,
    refreshBalances,
    resetBalances,
  });

  return {
    walletAddress,
    usdcBalance,
    hbxBalance,
    hbxBalanceLoading,
    hbxBalanceError,
    connectWallet,
    disconnectWallet,
    refreshHbxBalance,
    refreshBalances,
  };
}
