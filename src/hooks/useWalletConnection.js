import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  clearWalletAddress,
  selectWalletAddress,
  setWalletAddress,
} from "../redux/walletSlice";
import { showToast } from "../lib/toastStore";
import { localStore } from "../lib/safeStorage";
import { config } from "../config";
import { openExternal, tapFeedback } from "../lib/native";
import {
  clearStoredWallet,
  getStoredWalletId,
  setStoredWalletId,
  WALLET_PROVIDERS,
} from "../walletProviders";

export default function useWalletConnection() {
  const dispatch = useDispatch();
  const walletAddress = useSelector(selectWalletAddress);
  const [usdcBalance, setUsdcBalance] = useState(null);

  const getUsdcBalance = useCallback(async (addressOrPublicKey) => {
    try {
      const { Connection, PublicKey } = await import("@solana/web3.js");
      const owner =
        typeof addressOrPublicKey === "string"
          ? new PublicKey(addressOrPublicKey)
          : addressOrPublicKey;
      const connection = new Connection(config.solanaRpc);
      const accounts = await connection.getParsedTokenAccountsByOwner(owner, {
        mint: new PublicKey(config.usdcMintAddress),
      });
      setUsdcBalance(
        accounts.value.length > 0
          ? accounts.value[0].account.data.parsed.info.tokenAmount.uiAmount
          : 0,
      );
    } catch (error) {
      console.error(error);
    }
  }, []);

  const connectWallet = useCallback(
    async (walletId) => {
      const walletConfig = WALLET_PROVIDERS[walletId];
      const provider = walletConfig?.getProvider();
      if (!provider) {
        const openInAppUrl = walletConfig?.openInAppUrl?.();
        if (openInAppUrl) {
          showToast(
            `Opening ${walletConfig.name}. Without the app installed you'll land on their site instead.`,
            "info",
            6000,
          );
          openExternal(openInAppUrl);
          return false;
        }
        if (!walletConfig?.downloadUrl) {
          showToast("That wallet isn't available on this device", "error");
          return false;
        }
        openExternal(walletConfig.downloadUrl);
        return false;
      }

      try {
        const response = await provider.connect();
        const publicKey = response?.publicKey ?? provider.publicKey;
        if (!publicKey)
          throw new Error(`${walletId} connected but returned no publicKey`);
        const address = publicKey.toString();
        dispatch(setWalletAddress(address));
        setStoredWalletId(walletId);
        localStore.set("walletAddress", address);
        getUsdcBalance(publicKey);
        tapFeedback();
        return true;
      } catch (error) {
        console.error(error);
        showToast(
          error?.message?.includes("wallet app")
            ? error.message
            : "Couldn't connect to that wallet. Please try again.",
          "error",
        );
        return false;
      }
    },
    [dispatch, getUsdcBalance],
  );

  const disconnectWallet = useCallback(async () => {
    const walletId = getStoredWalletId();
    const provider = walletId
      ? WALLET_PROVIDERS[walletId]?.getProvider()
      : null;
    try {
      if (provider?.disconnect) await provider.disconnect();
    } catch (error) {
      console.error(error);
    }
    clearStoredWallet();
    dispatch(clearWalletAddress());
    setUsdcBalance(null);
  }, [dispatch]);

  useEffect(() => {
    const savedAddress = localStore.get("walletAddress");
    if (!savedAddress) return undefined;
    const savedWalletId = getStoredWalletId();
    if (savedWalletId === "mwa") {
      dispatch(setWalletAddress(savedAddress));
      getUsdcBalance(savedAddress);
      return undefined;
    }
    const provider = savedWalletId
      ? WALLET_PROVIDERS[savedWalletId]?.getProvider()
      : null;
    if (provider) {
      provider
        .connect({ onlyIfTrusted: true })
        .then((response) => {
          const publicKey = response?.publicKey ?? provider.publicKey;
          if (!publicKey) return;
          dispatch(setWalletAddress(publicKey.toString()));
          getUsdcBalance(publicKey);
        })
        .catch(() => {});
    }
    return undefined;
  }, [dispatch, getUsdcBalance]);

  return { walletAddress, usdcBalance, connectWallet, disconnectWallet };
}
