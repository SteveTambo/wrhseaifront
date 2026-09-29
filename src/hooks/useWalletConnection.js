// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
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
import { WALLET_BALANCE_REFRESH_EVENT } from "../lib/walletBalanceEvents";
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
  const [hbxBalanceLoading, setHbxBalanceLoading] = useState(false);
  const [hbxBalanceError, setHbxBalanceError] = useState(null);
  const activeAddressRef = useRef(walletAddress);

  const setActiveAddress = useCallback(
    (address) => {
      const addressChanged = activeAddressRef.current !== address;
      activeAddressRef.current = address;
      dispatch(setWalletAddress(address));
      if (address) {
        localStore.set("walletAddress", address);
      }
      if (!address || addressChanged) {
        if (!address) localStore.remove("walletAddress");
        setUsdcBalance(null);
        setHbxBalance(null);
        setHbxBalanceLoading(false);
        setHbxBalanceError(null);
      }
    },
    [dispatch],
  );

  const getUsdcBalance = useCallback(async (addressOrPublicKey) => {
    const ownerAddress = addressOrPublicKey?.toString?.();
    try {
      const { Connection, PublicKey } = await import("@solana/web3.js");
      const owner =
        typeof addressOrPublicKey === "string"
          ? new PublicKey(addressOrPublicKey)
          : addressOrPublicKey;
      const connection = new Connection(config.solanaRpc, "confirmed");
      const accounts = await connection.getParsedTokenAccountsByOwner(
        owner,
        {
          mint: new PublicKey(config.usdcMintAddress),
        },
        "confirmed",
      );
      if (owner.toString() !== activeAddressRef.current) return;
      const total = accounts.value.reduce(
        (sum, item) =>
          sum + (item.account.data.parsed.info.tokenAmount.uiAmount || 0),
        0,
      );
      setUsdcBalance(total);
      return total;
    } catch (error) {
      console.error(error);
      if (ownerAddress === activeAddressRef.current) {
        setUsdcBalance(null);
      }
      return null;
    }
  }, []);

  const getHbxBalance = useCallback(async (addressOrPublicKey) => {
    const ownerAddress = addressOrPublicKey?.toString?.();
    if (!config.hbxMintAddress) {
      if (ownerAddress === activeAddressRef.current) {
        setHbxBalanceError("HBX balance is not configured.");
      }
      return null;
    }
    setHbxBalanceLoading(true);
    setHbxBalanceError(null);
    try {
      const { Connection, PublicKey } = await import("@solana/web3.js");
      const owner =
        typeof addressOrPublicKey === "string"
          ? new PublicKey(addressOrPublicKey)
          : addressOrPublicKey;
      const connection = new Connection(config.solanaRpc, "confirmed");
      const accounts = await connection.getParsedTokenAccountsByOwner(
        owner,
        {
          mint: new PublicKey(config.hbxMintAddress),
        },
        "confirmed",
      );
      const total = accounts.value.reduce(
        (sum, item) =>
          sum + (item.account.data.parsed.info.tokenAmount.uiAmount || 0),
        0,
      );
      if (owner.toString() !== activeAddressRef.current) return;
      setHbxBalance(total);
      setHbxBalanceError(null);
      return total;
    } catch (error) {
      console.error(error);
      if (ownerAddress === activeAddressRef.current) {
        setHbxBalance(null);
        setHbxBalanceError("Could not load the HBX balance.");
      }
      return null;
    } finally {
      if (ownerAddress === activeAddressRef.current) {
        setHbxBalanceLoading(false);
      }
    }
  }, []);

  const refreshBalances = useCallback(
    async (addressOrPublicKey) => {
      await Promise.all([
        getUsdcBalance(addressOrPublicKey),
        getHbxBalance(addressOrPublicKey),
      ]);
    },
    [getHbxBalance, getUsdcBalance],
  );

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
        refreshBalances(publicKey);
        tapFeedback();
        return true;
      } catch (error) {
        console.error(error);
        const securityError =
          error?.name === "SecurityError" ||
          /operation is insecure/i.test(error?.message || "");
        showToast(
          securityError
            ? "Your browser blocked secure wallet access. Open WRHSE over HTTPS in the wallet's browser and allow site data, then try again."
            : error?.message?.includes("wallet app")
              ? error.message
              : "Couldn't connect to that wallet. Please try again.",
          "error",
        );
        return false;
      }
    },
    [refreshBalances, setActiveAddress],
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
    setHbxBalanceLoading(false);
    setHbxBalanceError(null);
  }, [dispatch]);

  useEffect(() => {
    const savedAddress = localStore.get("walletAddress");
    if (!savedAddress) return undefined;
    const savedWalletId = getStoredWalletId();
    if (savedWalletId === "mwa") {
      activeAddressRef.current = savedAddress;
      dispatch(setWalletAddress(savedAddress));
      refreshBalances(savedAddress);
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
          setActiveAddress(address);
          refreshBalances(publicKey);
        })
        .catch(() => {});
    }
    return undefined;
  }, [dispatch, refreshBalances, setActiveAddress]);

  useEffect(() => {
    if (!walletAddress || walletAddress.length < 32) return undefined;
    // More than one component can use this hook at the same time (the
    // navbar owns the USDC label while the profile owns the HBX panel).
    // The wallet address is shared through Redux, but balances are local to
    // each hook instance. Refresh when another instance establishes the
    // connection so every mounted balance display catches up immediately.
    refreshBalances(walletAddress);
    return undefined;
  }, [refreshBalances, walletAddress]);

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
        setHbxBalanceLoading(false);
        setHbxBalanceError(null);
        return;
      }
      setActiveAddress(address);
      refreshBalances(publicKey);
    };
    provider.on("accountChanged", handleAccountChanged);
    return () => {
      provider.removeListener?.("accountChanged", handleAccountChanged);
      provider.off?.("accountChanged", handleAccountChanged);
    };
  }, [dispatch, refreshBalances, setActiveAddress, walletAddress]);

  useEffect(() => {
    if (!walletAddress) return undefined;
    const handleBalanceRefresh = () => {
      refreshBalances(activeAddressRef.current);
    };
    window.addEventListener(WALLET_BALANCE_REFRESH_EVENT, handleBalanceRefresh);
    return () =>
      window.removeEventListener(
        WALLET_BALANCE_REFRESH_EVENT,
        handleBalanceRefresh,
      );
  }, [refreshBalances, walletAddress]);

  return {
    walletAddress,
    usdcBalance,
    hbxBalance,
    hbxBalanceLoading,
    hbxBalanceError,
    connectWallet,
    disconnectWallet,
    refreshHbxBalance: getHbxBalance,
    refreshBalances,
  };
}
