import { Link } from "react-router-dom";
import type { Location } from "react-router-dom";
import type { Dispatch, SetStateAction } from "react";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import WalletButton from "./WalletButton";
import MobileMenuLanguage from "./MobileMenuLanguage";
import type { CartItem } from "../../redux/cartReducer";
import { useTranslation } from "../../i18n";
import { prefetchRouteOnIntent } from "../../lib/routePrefetch";

interface InfoLink {
  to: string;
  label: string;
}

interface MobileMenuProps {
  menuOpen: boolean;
  closeMobileMenu: () => void;
  isAuthenticated: boolean;
  currentUser: {
    username?: string | null;
    accountMode?: "CONSUMER" | "BUSINESS" | null;
  } | null;
  handleLogout: () => void;
  loggingOut: boolean;
  logoutPending: boolean;
  handleWalletButtonClick: () => void;
  shownWalletAddress: string | null;
  formatBalance: (balance: number | null) => string;
  usdcBalance: number | null;
  setOpen: Dispatch<SetStateAction<boolean>>;
  persistedStateReady: boolean;
  products: CartItem[];
  location: Pick<Location, "pathname">;
  infoLinks: InfoLink[];
}

function getMobileMenuInertProps(menuOpen: boolean) {
  return { inert: menuOpen ? undefined : "" };
}

function MobileAuthenticatedLinks({
  currentUser,
  closeMobileMenu,
  handleLogout,
  loggingOut,
  logoutPending,
}: Pick<
  MobileMenuProps,
  | "currentUser"
  | "closeMobileMenu"
  | "handleLogout"
  | "loggingOut"
  | "logoutPending"
>) {
  const { t } = useTranslation();
  const isConsumer = currentUser?.accountMode === "CONSUMER";
  return (
    <>
      <Link
        className="link"
        to="/account/profile"
        onClick={closeMobileMenu}
        {...prefetchRouteOnIntent("/account/profile")}
      >
        {t("nav.settings")}
      </Link>
      {!isConsumer && (
        <Link
          className="link"
          to="/account/payments"
          onClick={closeMobileMenu}
          {...prefetchRouteOnIntent("/account/payments")}
        >
          {t("nav.payments")}
        </Link>
      )}
      {isConsumer ? (
        <Link
          className="link"
          to="/account/onboarding?intent=business"
          onClick={closeMobileMenu}
        >
          {t("accountMode.startSelling")}
        </Link>
      ) : (
        <Link
          className="link"
          to="/account/store"
          onClick={closeMobileMenu}
          {...prefetchRouteOnIntent("/account/store")}
        >
          {t("nav.myProfile")}
        </Link>
      )}
      <button
        className="mobileMenuButton"
        onClick={handleLogout}
        disabled={loggingOut || logoutPending}
      >
        {loggingOut || logoutPending ? t("nav.loggingOut") : t("nav.logout")}
      </button>
    </>
  );
}

export default function MobileMenu({ props }: { props: MobileMenuProps }) {
  const { t } = useTranslation();
  const {
    menuOpen,
    closeMobileMenu,
    isAuthenticated,
    currentUser,
    handleLogout,
    loggingOut,
    logoutPending,
    handleWalletButtonClick,
    shownWalletAddress,
    formatBalance,
    usdcBalance,
    setOpen,
    persistedStateReady,
    products,
    location,
    infoLinks,
  } = props;
  return (
    <>
      {menuOpen && (
        <div
          className="mobileMenuScrim"
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      )}
      <div
        className={`mobileMenu ${menuOpen ? "active" : ""}`}
        {...getMobileMenuInertProps(menuOpen)}
      >
        <div className="mobileMenuGroup">
          <span
            className={`mobileMenuLabel${isAuthenticated ? " mobileMenuUsername" : ""}`}
          >
            {isAuthenticated ? currentUser?.username : t("nav.account")}
          </span>
          <div className="mobileMenuGrid">
            {isAuthenticated ? (
              <MobileAuthenticatedLinks
                currentUser={currentUser}
                closeMobileMenu={closeMobileMenu}
                handleLogout={handleLogout}
                loggingOut={loggingOut}
                logoutPending={logoutPending}
              />
            ) : (
              <>
                <Link
                  className="link"
                  to="/login"
                  onClick={closeMobileMenu}
                  {...prefetchRouteOnIntent("/login")}
                >
                  {t("nav.login")}
                </Link>
                <Link
                  className="link"
                  to="/signup"
                  onClick={closeMobileMenu}
                  {...prefetchRouteOnIntent("/signup")}
                >
                  {t("nav.signup")}
                </Link>
              </>
            )}
          </div>
        </div>
        <div className="mobileMenuDivider" />
        <div className="mobileMenuSection mobileMenuActions">
          <WalletButton
            onClick={handleWalletButtonClick}
            label={
              shownWalletAddress
                ? `${formatBalance(usdcBalance)} USDC`
                : t("nav.connectWallet")
            }
          />
          <button
            className="mobileMenuButton"
            onClick={() => {
              setOpen(true);
              closeMobileMenu();
            }}
          >
            <ShoppingCartOutlinedIcon fontSize="small" />
            {t("ui.mobileMenu.cart")}
            {persistedStateReady ? products.length : 0})
          </button>
        </div>
        <div className="mobileMenuDivider" />
        <MobileMenuLanguage />
        <div className="mobileMenuDivider" />
        <div className="mobileMenuGroup">
          <span className="mobileMenuLabel">{t("nav.storeInformation")}</span>
          <div className="mobileMenuGrid">
            {infoLinks.map(
              (/** @type {{to: string, label: string}} */ link) => {
                const active = location.pathname === link.to;
                return (
                  <Link
                    key={link.to}
                    className={`link${active ? " mobileMenuLinkActive" : ""}`}
                    to={link.to}
                    aria-current={active ? "page" : undefined}
                    onClick={closeMobileMenu}
                    {...prefetchRouteOnIntent(link.to)}
                  >
                    {link.label}
                  </Link>
                );
              },
            )}
          </div>
        </div>
      </div>
    </>
  );
}
