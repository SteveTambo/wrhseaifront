import { useCallback, useRef, useState } from "react";
import i18n from "../i18n";
import { useDispatch } from "react-redux";
import type { PublicKey } from "@solana/web3.js";
import { clearSavedWalletAddress, saveWalletAddress } from "../walletProviders";
import { config } from "../config";
import { setWalletAddress } from "../redux/walletSlice";

type AddressLike =
  string | PublicKey | { toString(): string } | null | undefined;

const NETWORK_FETCH_ERROR =
  /failed to fetch|network changed|networkerror|load failed/i;

function isNetworkFetchError(error: unknown): error is TypeError {
  return error instanceof TypeError && NETWORK_FETCH_ERROR.test(error.message);
}

async function fetchWithNetworkRetry<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (!isNetworkFetchError(error)) throw error;
    await new Promise((resolve) => setTimeout(resolve, 500));
    return request();
  }
}

export default function useWalletConnectionBalances(
  walletAddress: string | null,
) {
  const dispatch = useDispatch();
  const [usdcBalance, setUsdcBalance] = useState<number | null>(null);
  const [hbxBalance, setHbxBalance] = useState<number | null>(null);
  const [hbxBalanceLoading, setHbxBalanceLoading] = useState(false);
  const [hbxBalanceError, setHbxBalanceError] = useState<string | null>(null);
  const activeAddressRef = useRef(walletAddress);

  const resetBalances = useCallback(() => {
    setUsdcBalance(null);
    setHbxBalance(null);
    setHbxBalanceLoading(false);
    setHbxBalanceError(null);
  }, []);

  const setActiveAddress = useCallback(
    (address: string | null) => {
      const addressChanged = activeAddressRef.current !== address;
      activeAddressRef.current = address;
      dispatch(setWalletAddress(address));
      if (address) saveWalletAddress(address);
      if (!address || addressChanged) {
        if (!address) clearSavedWalletAddress();
        resetBalances();
      }
    },
    [dispatch, resetBalances],
  );

  const getUsdcBalance = useCallback(
    async (addressOrPublicKey: AddressLike) => {
      const ownerAddress = addressOrPublicKey?.toString?.();
      try {
        const { Connection, PublicKey } = await import("@solana/web3.js");
        const owner = new PublicKey(ownerAddress as string);
        const connection = new Connection(config.solanaRpc, "confirmed");
        const accounts = await fetchWithNetworkRetry(() =>
          connection.getParsedTokenAccountsByOwner(
            owner,
            { mint: new PublicKey(config.usdcMintAddress) },
            "confirmed",
          ),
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
        if (!isNetworkFetchError(error)) console.error(error);
        if (ownerAddress === activeAddressRef.current) setUsdcBalance(null);
        return null;
      }
    },
    [],
  );

  const getHbxBalance = useCallback(async (addressOrPublicKey: AddressLike) => {
    const ownerAddress = addressOrPublicKey?.toString?.();
    if (!config.hbxMintAddress) {
      if (ownerAddress === activeAddressRef.current)
        setHbxBalanceError(
          i18n.t("ui.useWalletConnectionBalances.hbxBalanceIsNotConfigured"),
        );
      return null;
    }
    setHbxBalanceLoading(true);
    setHbxBalanceError(null);
    try {
      const { Connection, PublicKey } = await import("@solana/web3.js");
      const owner = new PublicKey(ownerAddress as string);
      const connection = new Connection(config.solanaRpc, "confirmed");
      const accounts = await fetchWithNetworkRetry(() =>
        connection.getParsedTokenAccountsByOwner(
          owner,
          { mint: new PublicKey(config.hbxMintAddress) },
          "confirmed",
        ),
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
      if (!isNetworkFetchError(error)) console.error(error);
      if (ownerAddress === activeAddressRef.current) {
        setHbxBalance(null);
        setHbxBalanceError(
          i18n.t("ui.useWalletConnectionBalances.couldNotLoadTheHbx"),
        );
      }
      return null;
    } finally {
      if (ownerAddress === activeAddressRef.current)
        setHbxBalanceLoading(false);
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

  return {
    activeAddressRef,
    usdcBalance,
    hbxBalance,
    hbxBalanceLoading,
    hbxBalanceError,
    resetBalances,
    setActiveAddress,
    refreshHbxBalance: getHbxBalance,
    refreshBalances,
  };
}
