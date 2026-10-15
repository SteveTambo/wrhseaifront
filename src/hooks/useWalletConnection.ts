import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";
import type { PublicKey } from "@solana/web3.js";
import {
  clearWalletAddress,
  selectWalletAddress,
  setWalletAddress,
} from "../redux/walletSlice";
import type { RootState } from "../redux/store";
import { showToast } from "../lib/toastStore";
import { withCartParam } from "../lib/cartHandoff";
import { config } from "../config";
import { openExternal, tapFeedback } from "../lib/native";
import { WALLET_BALANCE_REFRESH_EVENT } from "../lib/walletBalanceEvents";
import {
  clearSavedWalletAddress,
  clearStoredWallet,
  getStoredWalletId,
  readSavedWalletAddress,
  saveWalletAddress,
  setStoredWalletId,
  WALLET_PROVIDERS,
  type WalletId,
} from "../walletProviders";
import { asApiError } from "../lib/apiErrorMessage";

/** A wallet address, or the PublicKey a provider hands back. */
type AddressLike =
  string | PublicKey | { toString(): string } | null | undefined;

// Several screens own this hook at once. A single generation keeps an old
// trusted reconnect or another screen's pending connect from undoing the
// most recent explicit connect/disconnect.
let walletConnectionGeneration = 0;

export default function useWalletConnection() {
  const dispatch = useDispatch();
  const store = useStore<RootState>();
  const walletAddress = useSelector(selectWalletAddress);
  const [usdcBalance, setUsdcBalance] = useState<number | null>(null);
  const [hbxBalance, setHbxBalance] = useState<number | null>(null);
  const [hbxBalanceLoading, setHbxBalanceLoading] = useState(false);
  const [hbxBalanceError, setHbxBalanceError] = useState<string | null>(null);
  const activeAddressRef = useRef(walletAddress);

  const setActiveAddress = useCallback(
    (address: string | null) => {
      const addressChanged = activeAddressRef.current !== address;
      activeAddressRef.current = address;
      dispatch(setWalletAddress(address));
      if (address) {
        saveWalletAddress(address);
      }
      if (!address || addressChanged) {
        if (!address) clearSavedWalletAddress();
        setUsdcBalance(null);
        setHbxBalance(null);
        setHbxBalanceLoading(false);
        setHbxBalanceError(null);
      }
    },
    [dispatch],
  );

  const getUsdcBalance = useCallback(
    async (addressOrPublicKey: AddressLike) => {
      const ownerAddress = addressOrPublicKey?.toString?.();
      try {
        const { Connection, PublicKey } = await import("@solana/web3.js");
        const owner = new PublicKey(ownerAddress as string);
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
          (sum: number, item) =>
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
    },
    [],
  );

  const getHbxBalance = useCallback(async (addressOrPublicKey: AddressLike) => {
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
      const owner = new PublicKey(ownerAddress as string);
      const connection = new Connection(config.solanaRpc, "confirmed");
      const accounts = await connection.getParsedTokenAccountsByOwner(
        owner,
        {
          mint: new PublicKey(config.hbxMintAddress),
        },
        "confirmed",
      );
      const total = accounts.value.reduce(
        (sum: number, item) =>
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
    async (addressOrPublicKey: AddressLike) => {
      await Promise.all([
        getUsdcBalance(addressOrPublicKey),
        getHbxBalance(addressOrPublicKey),
      ]);
    },
    [getHbxBalance, getUsdcBalance],
  );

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

      const connectionGeneration = ++walletConnectionGeneration;
      try {
        const response = await provider.connect();
        if (connectionGeneration !== walletConnectionGeneration) return false;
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
            ? "Your browser blocked secure wallet access. Open WRHSE over HTTPS in the wallet's browser and allow site data, then try again."
            : message?.includes("wallet app")
              ? message
              : "Couldn't connect to that wallet. Please try again.",
          "error",
        );
        return false;
      }
    },
    [refreshBalances, setActiveAddress, store],
  );

  const disconnectWallet = useCallback(async () => {
    walletConnectionGeneration += 1;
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
    setUsdcBalance(null);
    setHbxBalance(null);
    setHbxBalanceLoading(false);
    setHbxBalanceError(null);
  }, [dispatch]);

  useEffect(() => {
    // An extension wallet reconnects from its provider id alone; only the
    // mobile wallet adapter needs the saved address (see walletProviders.js).
    const savedWalletId = getStoredWalletId() as WalletId | null;
    const savedAddress = readSavedWalletAddress();
    if (!savedWalletId) return undefined;
    if (savedWalletId === "mwa") {
      if (!savedAddress) return undefined;
      activeAddressRef.current = savedAddress;
      dispatch(setWalletAddress(savedAddress));
      refreshBalances(savedAddress);
      return undefined;
    }
    const provider = savedWalletId
      ? WALLET_PROVIDERS[savedWalletId]?.getProvider()
      : null;
    if (provider) {
      const connectionGeneration = ++walletConnectionGeneration;
      provider
        .connect({ onlyIfTrusted: true })
        .then((response?: { publicKey?: PublicKey } | void) => {
          if (connectionGeneration !== walletConnectionGeneration) return;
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
    // Several components use this hook (navbar USDC, profile HBX) and each
    // keeps its own active address. When another instance connects or
    // disconnects, adopt the shared address first: the balance fetches drop
    // any result whose owner isn't the active address, which left this
    // instance stuck on "Loading…" or "..." until a reload.
    if (activeAddressRef.current !== walletAddress) {
      activeAddressRef.current = walletAddress;
      setUsdcBalance(null);
      setHbxBalance(null);
      setHbxBalanceLoading(false);
      setHbxBalanceError(null);
    }
    if (!walletAddress || walletAddress.length < 32) return undefined;
    refreshBalances(walletAddress);
    return undefined;
  }, [refreshBalances, walletAddress]);

  useEffect(() => {
    if (!walletAddress) return undefined;
    const walletId = getStoredWalletId() as WalletId | null;
    const provider = walletId
      ? WALLET_PROVIDERS[walletId]?.getProvider()
      : null;
    if (!provider?.on) return undefined;

    const handleAccountChanged = (publicKey?: PublicKey | null) => {
      walletConnectionGeneration += 1;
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
