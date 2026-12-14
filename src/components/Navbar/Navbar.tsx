import { useCallback } from "react";
import i18n from "../../i18n";
import MobileMenu from "./MobileMenu";
import DesktopNavLinks from "./DesktopNavLinks";
import NavbarActionControls from "./NavbarActionControls";
import NavbarBrand from "./NavbarBrand";
import NavbarOverlays from "./NavbarOverlays";
import useNavbarController from "./useNavbarController";
import useNavbarMetaMask from "./useNavbarMetaMask";
import { tapFeedback } from "../../lib/native";
import { getStoredWalletName, type WalletId } from "../../walletProviders";
import "./Navbar.scss";

function getWalletButtonPresentation({
  evmWalletAddress,
  evmWalletName,
  evmUsdcBalance,
  evmUsdcBalanceLoading,
  walletAddress,
  usdcBalance,
  formatBalance,
}: {
  evmWalletAddress: string | null;
  evmWalletName: string | null;
  evmUsdcBalance: number | null;
  evmUsdcBalanceLoading: boolean;
  walletAddress: string | null;
  usdcBalance: number | null;
  formatBalance: (balance: number | null | undefined) => string;
}) {
  let walletButtonLabel = i18n.t("nav.connectWallet");
  if (evmWalletAddress) {
    if (evmUsdcBalanceLoading)
      walletButtonLabel = `${formatBalance(null)} USDC`;
    else if (evmUsdcBalance !== null)
      walletButtonLabel = `${formatBalance(evmUsdcBalance)} USDC`;
    else walletButtonLabel = i18n.t("nav.balanceUnavailable");
  } else if (walletAddress) {
    walletButtonLabel = `${formatBalance(usdcBalance)} USDC`;
  }

  const connectedWalletName = evmWalletAddress
    ? (evmWalletName ?? "MetaMask")
    : walletAddress
      ? getStoredWalletName()
      : null;
  return { walletButtonLabel, connectedWalletName };
}

// The mobile menu lists Contact and Analytics after the info pages; on desktop
// they are separate navbar items (DesktopNavLinks).
function withSupportLinks(links: { to: string; label: string }[]) {
  return [
    ...links,
    { to: "/contact", label: i18n.t("nav.contact") },
    { to: "/status", label: i18n.t("nav.analytics") },
  ];
}

type NavbarController = ReturnType<typeof useNavbarController>;

function NavbarContent({
  controller,
  evmWalletAddress,
  walletButtonLabel,
  connectedWalletName,
}: {
  controller: NavbarController;
  evmWalletAddress: string | null;
  walletButtonLabel: string;
  connectedWalletName: string | null;
}) {
  const {
    menuOpen,
    menuTriggerRef,
    accountTriggerRef,
    accountMenuRef,
    persistedStateReady,
    setCartOpen,
    accountMenuOpen,
    setAccountMenuOpen,
    areasMenuOpen,
    setAreasMenuOpen,
    areasMenuRef,
    infoMenuOpen,
    setInfoMenuOpen,
    infoMenuRef,
    loggingOut,
    logoutPending,
    products,
    isAuthenticated,
    currentUser,
    location,
    countryCode,
    flagFailed,
    setFlagFailed,
    areas,
    areasFailed,
    areasLoading,
    refetchAreas,
    infoLinks,
    closeMobileMenu,
    closeAreasMenu,
    closeInfoMenu,
    closeAccountMenu,
    openSearch,
    handleAccountIconClick,
    handleLogout,
    setMenuOpen,
  } = controller;
  const handleWalletButtonClick = evmWalletAddress
    ? () => controller.openWalletDialog(true)
    : controller.handleWalletButtonClick;

  return (
    <div className="wrapper">
      <MobileMenu
        props={{
          menuOpen,
          closeMobileMenu,
          isAuthenticated,
          currentUser,
          handleLogout,
          loggingOut,
          logoutPending,
          handleWalletButtonClick,
          walletButtonLabel,
          connectedWalletName,
          setOpen: setCartOpen,
          persistedStateReady,
          products,
          location,
          infoLinks: withSupportLinks(infoLinks),
        }}
      />
      <DesktopNavLinks
        props={{
          countryCode,
          flagFailed,
          setFlagFailed,
          areasMenuRef,
          areasMenuOpen,
          setAreasMenuOpen,
          setInfoMenuOpen,
          setAccountMenuOpen,
          areas,
          areasLoading,
          areasFailed,
          refetchAreas,
          closeAreasMenu,
          infoMenuRef,
          infoMenuOpen,
          infoLinks,
          closeInfoMenu,
        }}
      />{" "}
      <NavbarBrand />
      <NavbarActionControls
        props={{
          handleWalletButtonClick,
          walletButtonLabel,
          connectedWalletName,
          accountMenuRef,
          accountTriggerRef,
          isAuthenticated,
          currentUser,
          accountMenuOpen,
          handleAccountIconClick,
          loggingOut,
          logoutPending,
          handleLogout,
          closeAccountMenu,
          openSearch,
          setOpen: setCartOpen,
          persistedStateReady,
          products,
          menuOpen,
          menuTriggerRef,
          setMenuOpen,
          tapFeedback,
        }}
      />
    </div>
  );
}

export default function Navbar() {
  const evmWallet = useNavbarMetaMask();
  const controller = useNavbarController();
  const { clearEvmWallet, connectMetaMask: connectToMetaMask } = evmWallet;
  const {
    connectWallet: connectToSolanaWallet,
    disconnectWallet: disconnectSolanaWallet,
  } = controller;
  const connectWallet = useCallback(
    async (walletId: WalletId) => {
      const connected = await connectToSolanaWallet(walletId);
      if (connected) clearEvmWallet();
      return connected;
    },
    [clearEvmWallet, connectToSolanaWallet],
  );
  const connectMetaMask = useCallback(
    async (...args: Parameters<typeof connectToMetaMask>) => {
      const connected = await connectToMetaMask(...args);
      if (connected) await disconnectSolanaWallet();
      return connected;
    },
    [connectToMetaMask, disconnectSolanaWallet],
  );
  const { walletButtonLabel, connectedWalletName } =
    getWalletButtonPresentation({
      evmWalletAddress: evmWallet.evmWalletAddress,
      evmWalletName: evmWallet.evmWalletName,
      evmUsdcBalance: evmWallet.evmUsdcBalance,
      evmUsdcBalanceLoading: evmWallet.evmUsdcBalanceLoading,
      walletAddress: controller.walletAddress,
      usdcBalance: controller.usdcBalance,
      formatBalance: controller.formatBalance,
    });

  return (
    <div
      className={`navbar${controller.scrolled ? " navbarScrolled" : ""}`}
      ref={controller.navRef}
    >
      <NavbarContent
        controller={controller}
        evmWalletAddress={evmWallet.evmWalletAddress}
        walletButtonLabel={walletButtonLabel}
        connectedWalletName={connectedWalletName}
      />
      <NavbarOverlays
        cartOpen={controller.cartOpen}
        setCartOpen={controller.setCartOpen}
        searchOpen={controller.searchOpen}
        closeSearch={controller.closeSearch}
        areas={controller.areas}
        areasLoading={controller.areasLoading}
        walletDialogLoaded={controller.walletDialogLoaded}
        walletModalOpen={controller.walletModalOpen}
        setWalletModalOpen={controller.setWalletModalOpen}
        connectWallet={connectWallet}
        connectMetaMask={connectMetaMask}
        evmWalletAddress={evmWallet.evmWalletAddress}
      />
    </div>
  );
}
