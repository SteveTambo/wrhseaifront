import i18n from "../../i18n";
import MobileMenu from "./MobileMenu";
import DesktopNavLinks from "./DesktopNavLinks";
import NavbarActionControls from "./NavbarActionControls";
import NavbarBrand from "./NavbarBrand";
import NavbarOverlays from "./NavbarOverlays";
import useNavbarController from "./useNavbarController";
import useNavbarMetaMask from "./useNavbarMetaMask";
import { tapFeedback } from "../../lib/native";
import { getStoredWalletName } from "../../walletProviders";
import "./Navbar.scss";

// The mobile menu lists Contact and Analytics after the info pages; on desktop
// they are separate navbar items (DesktopNavLinks).
function withSupportLinks(links: { to: string; label: string }[]) {
  return [
    ...links,
    { to: "/contact", label: i18n.t("nav.contact") },
    { to: "/status", label: i18n.t("nav.analytics") },
  ];
}

export default function Navbar() {
  const {
    evmWalletAddress,
    evmWalletName,
    evmUsdcBalance,
    evmUsdcBalanceLoading,
    connectMetaMask,
  } = useNavbarMetaMask();
  const {
    menuOpen,
    menuTriggerRef,
    accountTriggerRef,
    accountMenuRef,
    persistedStateReady,
    cartOpen,
    setCartOpen,
    searchOpen,
    closeSearch,
    walletModalOpen,
    walletDialogLoaded,
    setWalletModalOpen,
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
    walletAddress,
    usdcBalance,
    connectWallet,
    location,
    countryCode,
    flagFailed,
    setFlagFailed,
    areas,
    areasFailed,
    areasLoading,
    refetchAreas,
    scrolled,
    navRef,
    infoLinks,
    closeMobileMenu,
    closeAreasMenu,
    closeInfoMenu,
    closeAccountMenu,
    openSearch,
    handleAccountIconClick,
    handleLogout,
    handleWalletButtonClick: handleSolanaWalletButtonClick,
    formatBalance,
    setMenuOpen,
  } = useNavbarController();
  const walletButtonLabel = evmWalletAddress
    ? evmUsdcBalanceLoading
      ? `${formatBalance(null)} USDC`
      : evmUsdcBalance !== null
        ? `${formatBalance(evmUsdcBalance)} USDC`
        : i18n.t("nav.balanceUnavailable")
    : walletAddress
      ? `${formatBalance(usdcBalance)} USDC`
      : i18n.t("nav.connectWallet");
  const connectedWalletName = evmWalletAddress
    ? (evmWalletName ?? "MetaMask")
    : walletAddress
      ? getStoredWalletName()
      : null;
  const handleWalletButtonClick = evmWalletAddress
    ? () => setWalletModalOpen(true)
    : handleSolanaWalletButtonClick;

  return (
    <div className={`navbar${scrolled ? " navbarScrolled" : ""}`} ref={navRef}>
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
      <NavbarOverlays
        cartOpen={cartOpen}
        setCartOpen={setCartOpen}
        searchOpen={searchOpen}
        closeSearch={closeSearch}
        areas={areas}
        walletDialogLoaded={walletDialogLoaded}
        walletModalOpen={walletModalOpen}
        setWalletModalOpen={setWalletModalOpen}
        connectWallet={connectWallet}
        connectMetaMask={connectMetaMask}
        evmWalletAddress={evmWalletAddress}
      />
    </div>
  );
}
