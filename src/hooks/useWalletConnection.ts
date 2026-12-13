import { useCallback, useEffect, useState } from "react";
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
import { WALLET_PROVIDER_CHANGED_EVENT } from "../lib/walletBalanceEvents";
import useWalletConnectionBalances from "./useWalletConnectionBalances";
import useWalletConnectionEffects from "./useWalletConnectionEffects";
import {
  getWalletConnectionGeneration,
  nextWalletConnectionGeneration,
} from "./walletConnectionGeneration";

export default function useWalletConnection() {
  const dispatch = useDispatch();
  const store = useStore<RootState>();
  const [walletId, setWalletId] = useState(
    () => getStoredWalletId() as WalletId | null,
  );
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

  useEffect(() => {
    const handleWalletProviderChanged = () => {
      nextWalletConnectionGeneration();
      setWalletId(getStoredWalletId() as WalletId | null);
    };
    window.addEventListener(
      WALLET_PROVIDER_CHANGED_EVENT,
      handleWalletProviderChanged,
    );
    return () =>
      window.removeEventListener(
        WALLET_PROVIDER_CHANGED_EVENT,
        handleWalletProviderChanged,
      );
  }, []);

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

      const previousWalletId = getStoredWalletId() as WalletId | null;
      const previousProvider =
        previousWalletId && previousWalletId !== walletId
          ? WALLET_PROVIDERS[previousWalletId]?.getProvider()
          : null;
      const connectionGeneration = nextWalletConnectionGeneration();
      try {
        const response = await provider.connect();
        if (connectionGeneration !== getWalletConnectionGeneration())
          return false;
        const publicKey = response?.publicKey ?? provider.publicKey;
        if (!publicKey)
          throw new Error(`${walletId} connected but returned no publicKey`);
        const address = publicKey.toString();
        setStoredWalletId(walletId);
        setWalletId(walletId);
        setActiveAddress(address);
        refreshBalances(publicKey);
        if (previousProvider && previousProvider !== provider) {
          try {
            await previousProvider.disconnect();
          } catch (error) {
            console.error(error);
          }
        }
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
    setWalletId(null);
    activeAddressRef.current = null;
    dispatch(clearWalletAddress());
    resetBalances();
  }, [dispatch, activeAddressRef, resetBalances]);
  useWalletConnectionEffects({
    walletAddress,
    walletId,
    activeAddressRef,
    setWalletId,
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
