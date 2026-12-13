import { useEffect } from "react";
import { useDispatch } from "react-redux";
import type { MutableRefObject } from "react";
import type { PublicKey } from "@solana/web3.js";
import { clearWalletAddress, setWalletAddress } from "../redux/walletSlice";
import {
  clearStoredWallet,
  getStoredWalletId,
  readSavedWalletAddress,
  WALLET_PROVIDERS,
  type WalletId,
} from "../walletProviders";
import { WALLET_BALANCE_REFRESH_EVENT } from "../lib/walletBalanceEvents";
import {
  getWalletConnectionGeneration,
  nextWalletConnectionGeneration,
} from "./walletConnectionGeneration";

type AddressLike =
  string | PublicKey | { toString(): string } | null | undefined;

type Options = {
  walletAddress: string | null;
  walletId: WalletId | null;
  activeAddressRef: MutableRefObject<string | null>;
  setWalletId: (walletId: WalletId | null) => void;
  setActiveAddress: (address: string | null) => void;
  refreshBalances: (address: AddressLike) => Promise<void>;
  resetBalances: () => void;
};

export default function useWalletConnectionEffects({
  walletAddress,
  walletId,
  activeAddressRef,
  setWalletId,
  setActiveAddress,
  refreshBalances,
  resetBalances,
}: Options) {
  const dispatch = useDispatch();

  useEffect(() => {
    const savedAddress = readSavedWalletAddress();
    if (!walletId) return undefined;
    if (walletId === "mwa") {
      if (!savedAddress) return undefined;
      activeAddressRef.current = savedAddress;
      dispatch(setWalletAddress(savedAddress));
      refreshBalances(savedAddress);
      return undefined;
    }
    const provider = WALLET_PROVIDERS[walletId]?.getProvider();
    if (provider) {
      // Read, not bump: every mounted hook instance runs this, and bumping would cancel a
      // connect the buyer just started from another instance. A newer connect, disconnect
      // or account change still supersedes this silent restore.
      const connectionGeneration = getWalletConnectionGeneration();
      provider
        .connect({ onlyIfTrusted: true })
        .then((response?: { publicKey?: PublicKey } | void) => {
          if (connectionGeneration !== getWalletConnectionGeneration()) return;
          const publicKey = response?.publicKey ?? provider.publicKey;
          if (!publicKey) return;
          setActiveAddress(publicKey.toString());
          refreshBalances(publicKey);
        })
        .catch(() => {});
    }
    return undefined;
  }, [dispatch, refreshBalances, setActiveAddress, activeAddressRef, walletId]);

  useEffect(() => {
    if (activeAddressRef.current !== walletAddress) {
      activeAddressRef.current = walletAddress;
      resetBalances();
    }
    if (!walletAddress || walletAddress.length < 32) return undefined;
    refreshBalances(walletAddress);
    return undefined;
  }, [refreshBalances, walletAddress, resetBalances, activeAddressRef]);

  useEffect(() => {
    if (!walletAddress) return undefined;
    const provider = walletId
      ? WALLET_PROVIDERS[walletId]?.getProvider()
      : null;
    if (!provider?.on) return undefined;

    const handleAccountChanged = (publicKey?: PublicKey | null) => {
      if (getStoredWalletId() !== walletId) return;
      nextWalletConnectionGeneration();
      const address = publicKey?.toString?.() || null;
      if (!address) {
        clearStoredWallet();
        setWalletId(null);
        activeAddressRef.current = null;
        dispatch(clearWalletAddress());
        resetBalances();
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
  }, [
    dispatch,
    refreshBalances,
    resetBalances,
    setWalletId,
    setActiveAddress,
    walletAddress,
    walletId,
    activeAddressRef,
  ]);

  useEffect(() => {
    if (!walletAddress) return undefined;
    const handleBalanceRefresh = () =>
      refreshBalances(activeAddressRef.current);
    window.addEventListener(WALLET_BALANCE_REFRESH_EVENT, handleBalanceRefresh);
    return () =>
      window.removeEventListener(
        WALLET_BALANCE_REFRESH_EVENT,
        handleBalanceRefresh,
      );
  }, [refreshBalances, walletAddress, activeAddressRef]);
}
