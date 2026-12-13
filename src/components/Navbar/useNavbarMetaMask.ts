import { useCallback, useEffect, useRef, useState } from "react";
import { discoverEvmWallets, readEvmUsdcBalance } from "../../lib/evmWallet";
import type { EvmWallet } from "../../lib/evmWallet";
import { openExternal } from "../../lib/native";
import { isMobileDevice } from "../../walletProviders";
import { showToast } from "../../lib/toastStore";
import i18n from "../../i18n";

export default function useNavbarMetaMask() {
  const [evmWalletAddress, setEvmWalletAddress] = useState<string | null>(null);
  const [selectedWallet, setSelectedWallet] = useState<EvmWallet | null>(null);
  const [evmUsdcBalance, setEvmUsdcBalance] = useState<number | null>(null);
  const [evmUsdcBalanceLoading, setEvmUsdcBalanceLoading] = useState(false);
  const activeWalletRef = useRef<EvmWallet | null>(null);
  const activeAddressRef = useRef<string | null>(null);

  const clearEvmWallet = useCallback(() => {
    activeWalletRef.current = null;
    activeAddressRef.current = null;
    setSelectedWallet(null);
    setEvmWalletAddress(null);
    setEvmUsdcBalance(null);
    setEvmUsdcBalanceLoading(false);
  }, []);

  useEffect(() => {
    if (!selectedWallet || !evmWalletAddress) {
      setEvmUsdcBalance(null);
      setEvmUsdcBalanceLoading(false);
      return undefined;
    }

    let active = true;
    const refreshBalance = async () => {
      setEvmUsdcBalanceLoading(true);
      try {
        const balance = await readEvmUsdcBalance(
          selectedWallet.provider,
          evmWalletAddress,
        );
        if (
          active &&
          activeWalletRef.current === selectedWallet &&
          activeAddressRef.current === evmWalletAddress
        ) {
          setEvmUsdcBalance(balance);
        }
      } catch (error) {
        if (
          active &&
          activeWalletRef.current === selectedWallet &&
          activeAddressRef.current === evmWalletAddress
        ) {
          console.error("Could not load MetaMask USDC balance.", error);
        }
      } finally {
        if (
          active &&
          activeWalletRef.current === selectedWallet &&
          activeAddressRef.current === evmWalletAddress
        )
          setEvmUsdcBalanceLoading(false);
      }
    };
    const handleAccountsChanged = (accounts: unknown) => {
      if (activeWalletRef.current !== selectedWallet) return;
      const address =
        Array.isArray(accounts) &&
        typeof accounts[0] === "string" &&
        /^0x[0-9a-fA-F]{40}$/.test(accounts[0])
          ? accounts[0]
          : null;
      if (!address) {
        activeWalletRef.current = null;
        activeAddressRef.current = null;
        setSelectedWallet(null);
        setEvmWalletAddress(null);
        setEvmUsdcBalance(null);
        setEvmUsdcBalanceLoading(false);
        return;
      }
      if (address !== activeAddressRef.current) setEvmUsdcBalance(null);
      activeAddressRef.current = address;
      setEvmWalletAddress(address);
    };
    const provider = selectedWallet.provider;
    provider.on?.("accountsChanged", handleAccountsChanged);
    provider.on?.("chainChanged", refreshBalance);
    window.addEventListener("focus", refreshBalance);
    void refreshBalance();

    return () => {
      active = false;
      const removeListener = provider.removeListener ?? provider.off;
      removeListener?.call(provider, "accountsChanged", handleAccountsChanged);
      removeListener?.call(provider, "chainChanged", refreshBalance);
      window.removeEventListener("focus", refreshBalance);
    };
  }, [evmWalletAddress, selectedWallet]);

  const connectMetaMask = useCallback(async (wallet?: EvmWallet) => {
    try {
      if (isMobileDevice()) return false;
      const selectedWallet =
        wallet ||
        (await discoverEvmWallets()).find((item) => item.brand === "metamask");
      if (!selectedWallet) {
        openExternal("https://metamask.io/download/");
        return false;
      }
      const accounts = await selectedWallet.provider.request({
        method: "eth_requestAccounts",
      });
      if (
        !Array.isArray(accounts) ||
        typeof accounts[0] !== "string" ||
        !/^0x[0-9a-fA-F]{40}$/.test(accounts[0])
      )
        throw new Error("MetaMask returned no EVM account.");
      const sameConnection =
        activeWalletRef.current?.provider === selectedWallet.provider &&
        activeAddressRef.current === accounts[0];
      activeWalletRef.current = selectedWallet;
      activeAddressRef.current = accounts[0];
      setSelectedWallet(selectedWallet);
      setEvmWalletAddress(accounts[0]);
      if (!sameConnection) setEvmUsdcBalance(null);
      setEvmUsdcBalanceLoading(true);
      return true;
    } catch (error) {
      console.error(error);
      showToast(i18n.t("ui.useWalletConnection.couldnTConnectToThat"), "error");
      return false;
    }
  }, []);

  return {
    evmWalletAddress,
    evmWalletName: selectedWallet?.name ?? null,
    evmUsdcBalance,
    evmUsdcBalanceLoading,
    connectMetaMask,
    clearEvmWallet,
  };
}
