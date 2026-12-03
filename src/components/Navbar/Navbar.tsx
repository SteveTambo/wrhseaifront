import { lazy, Suspense } from "react";
import i18n, { useTranslation } from "../../i18n";
import { Link } from "react-router-dom";
import MobileMenu from "./MobileMenu";
import DesktopNavLinks from "./DesktopNavLinks";
import NavbarActionControls from "./NavbarActionControls";
import useNavbarController from "./useNavbarController";
import useNavbarMetaMask from "./useNavbarMetaMask";
import { tapFeedback } from "../../lib/native";
import { prefetchRouteOnIntent } from "../../lib/routePrefetch";
import "./Navbar.scss";

const Cart = lazy(() => import("../Cart/Cart"));
const SearchPanel = lazy(() => import("../SearchPanel/SearchPanel"));
const WalletDialog = lazy(() => import("./WalletDialog"));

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
  const { t } = useTranslation();
  const { evmWalletAddress, connectMetaMask } = useNavbarMetaMask();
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
    handleWalletButtonClick,
    formatBalance,
    setMenuOpen,
  } = useNavbarController();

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
            shownWalletAddress: walletAddress,
            formatBalance,
            usdcBalance,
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
        <div className="center">
          <div className="logoLockup">
            <Link className="link" to="/" {...prefetchRouteOnIntent("/")}>
              WRHSE
            </Link>
            <span className="devnetBadge" title={t("nav.betaTitle")}>
              {t("nav.beta")}
            </span>
          </div>
        </div>
        <NavbarActionControls
          props={{
            handleWalletButtonClick,
            shownWalletAddress: walletAddress,
            formatBalance,
            usdcBalance,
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
      {cartOpen && (
        <Suspense fallback={null}>
          <Cart onClose={() => setCartOpen(false)} />
        </Suspense>
      )}
      {searchOpen && (
        <Suspense fallback={null}>
          <SearchPanel open onClose={closeSearch} areas={areas} />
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
    </div>
  );
}
