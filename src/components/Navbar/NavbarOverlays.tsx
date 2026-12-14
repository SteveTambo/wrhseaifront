import { lazy, Suspense } from "react";
import type useNavbarController from "./useNavbarController";
import type useNavbarMetaMask from "./useNavbarMetaMask";

const Cart = lazy(() => import("../Cart/Cart"));
const SearchPanel = lazy(() => import("../SearchPanel/SearchPanel"));
const WalletDialog = lazy(() => import("./WalletDialog"));

type Controller = ReturnType<typeof useNavbarController>;
type MetaMask = ReturnType<typeof useNavbarMetaMask>;

type NavbarOverlaysProps = Pick<
  Controller,
  | "cartOpen"
  | "setCartOpen"
  | "searchOpen"
  | "closeSearch"
  | "areas"
  | "areasLoading"
  | "walletDialogLoaded"
  | "walletModalOpen"
  | "setWalletModalOpen"
  | "connectWallet"
> &
  Pick<MetaMask, "connectMetaMask" | "evmWalletAddress">;

export default function NavbarOverlays({
  cartOpen,
  setCartOpen,
  searchOpen,
  closeSearch,
  areas,
  areasLoading,
  walletDialogLoaded,
  walletModalOpen,
  setWalletModalOpen,
  connectWallet,
  connectMetaMask,
  evmWalletAddress,
}: NavbarOverlaysProps) {
  return (
    <>
      {cartOpen && (
        <Suspense fallback={null}>
          <Cart onClose={() => setCartOpen(false)} />
        </Suspense>
      )}
      {searchOpen && (
        <Suspense fallback={null}>
          <SearchPanel
            open
            onClose={closeSearch}
            areas={areas}
            areasLoading={areasLoading}
          />
        </Suspense>
      )}
      {walletDialogLoaded && (
        <Suspense fallback={null}>
          <WalletDialog
            open={walletModalOpen}
            onClose={() => setWalletModalOpen(false)}
            connectWallet={connectWallet}
            connectMetaMask={connectMetaMask}
            evmWalletAddress={evmWalletAddress}
          />
        </Suspense>
      )}
    </>
  );
}
