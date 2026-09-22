import { useCallback, useEffect, useRef, useState } from "react";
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
  const [hbxBalance, setHbxBalance] = useState(null);
  const activeAddressRef = useRef(walletAddress);

  const setActiveAddress = useCallback(
    (address) => {
      activeAddressRef.current = address;
      dispatch(setWalletAddress(address));
      if (address) {
        localStore.set("walletAddress", address);
      } else {
        localStore.remove("walletAddress");
        setUsdcBalance(null);
        setHbxBalance(null);
      }
    },
    [dispatch],
  );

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
      if (owner.toString() !== activeAddressRef.current) return;
      setUsdcBalance(
        accounts.value.length > 0
          ? accounts.value[0].account.data.parsed.info.tokenAmount.uiAmount
          : 0,
      );
    } catch (error) {
      console.error(error);
    }
  }, []);

  const getHbxBalance = useCallback(async (addressOrPublicKey) => {
    if (!config.hbxMintAddress) return;
    const ownerAddress = addressOrPublicKey?.toString?.();
    try {
      const { Connection, PublicKey } = await import("@solana/web3.js");
      const owner =
        typeof addressOrPublicKey === "string"
          ? new PublicKey(addressOrPublicKey)
          : addressOrPublicKey;
      const connection = new Connection(config.solanaRpc);
      const accounts = await connection.getParsedTokenAccountsByOwner(owner, {
        mint: new PublicKey(config.hbxMintAddress),
      });
      const total = accounts.value.reduce(
        (sum, item) =>
          sum + (item.account.data.parsed.info.tokenAmount.uiAmount || 0),
        0,
      );
      if (owner.toString() !== activeAddressRef.current) return;
      setHbxBalance(total);
    } catch (error) {
      console.error(error);
      if (ownerAddress === activeAddressRef.current) {
        setHbxBalance(null);
      }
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
        setActiveAddress(address);
        setStoredWalletId(walletId);
        getUsdcBalance(publicKey);
        getHbxBalance(publicKey);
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
    [getHbxBalance, getUsdcBalance, setActiveAddress],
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
    activeAddressRef.current = null;
    dispatch(clearWalletAddress());
    setUsdcBalance(null);
    setHbxBalance(null);
  }, [dispatch]);

  useEffect(() => {
    const savedAddress = localStore.get("walletAddress");
    if (!savedAddress) return undefined;
    const savedWalletId = getStoredWalletId();
    if (savedWalletId === "mwa") {
      activeAddressRef.current = savedAddress;
      dispatch(setWalletAddress(savedAddress));
      getUsdcBalance(savedAddress);
      getHbxBalance(savedAddress);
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
          const address = publicKey.toString();
          activeAddressRef.current = address;
          dispatch(setWalletAddress(address));
          getUsdcBalance(publicKey);
          getHbxBalance(publicKey);
        })
        .catch(() => {});
    }
    return undefined;
  }, [dispatch, getHbxBalance, getUsdcBalance, setActiveAddress]);

  useEffect(() => {
    if (!walletAddress) return undefined;
    const walletId = getStoredWalletId();
    const provider = walletId
      ? WALLET_PROVIDERS[walletId]?.getProvider()
      : null;
    if (!provider?.on) return undefined;

    const handleAccountChanged = (publicKey) => {
      const address = publicKey?.toString?.() || null;
      if (!address) {
        clearStoredWallet();
        activeAddressRef.current = null;
        dispatch(clearWalletAddress());
        setUsdcBalance(null);
        setHbxBalance(null);
        return;
      }
      setActiveAddress(address);
      getUsdcBalance(publicKey);
      getHbxBalance(publicKey);
    };
    provider.on("accountChanged", handleAccountChanged);
    return () => {
      provider.removeListener?.("accountChanged", handleAccountChanged);
      provider.off?.("accountChanged", handleAccountChanged);
    };
  }, [
    dispatch,
    getHbxBalance,
    getUsdcBalance,
    setActiveAddress,
    walletAddress,
  ]);

  return {
    walletAddress,
    usdcBalance,
    hbxBalance,
    connectWallet,
    disconnectWallet,
    refreshHbxBalance: getHbxBalance,
  };
}
