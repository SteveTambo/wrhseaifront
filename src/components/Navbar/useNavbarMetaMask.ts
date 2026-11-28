import { useCallback, useState } from "react";
import { useStore } from "react-redux";
import { discoverEvmWallets } from "../../lib/evmWallet";
import type { EvmWallet } from "../../lib/evmWallet";
import { openExternal } from "../../lib/native";
import { withCartParam } from "../../lib/cartHandoff";
import type { RootState } from "../../redux/store";
import { isMobileDevice, metamaskBrowseUrl } from "../../walletProviders";
import { showToast } from "../../lib/toastStore";
import i18n from "../../i18n";

export default function useNavbarMetaMask() {
  const [evmWalletAddress, setEvmWalletAddress] = useState<string | null>(null);
  const store = useStore<RootState>();
  const connectMetaMask = useCallback(
    async (wallet?: EvmWallet) => {
      try {
        const selectedWallet =
          wallet ||
          (await discoverEvmWallets()).find(
            (item) => item.brand === "metamask",
          );
        if (!selectedWallet) {
          const url = isMobileDevice()
            ? metamaskBrowseUrl(
                withCartParam(
                  window.location.href,
                  store.getState().cart.products,
                ),
              )
            : "https://metamask.io/download/";
          openExternal(url);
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
        setEvmWalletAddress(accounts[0]);
        return true;
      } catch (error) {
        console.error(error);
        showToast(
          i18n.t("ui.useWalletConnection.couldnTConnectToThat"),
          "error",
        );
        return false;
      }
    },
    [store],
  );

  return { evmWalletAddress, connectMetaMask };
}
