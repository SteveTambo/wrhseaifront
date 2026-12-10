import { Link } from "react-router-dom";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import FavoriteBorderOutlinedIcon from "@mui/icons-material/FavoriteBorderOutlined";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
import type { RefObject } from "react";
import { useTranslation } from "../../i18n";

interface AccountMenuProps {
  accountMenuRef: RefObject<HTMLDivElement | null>;
  accountTriggerRef: RefObject<HTMLButtonElement | null>;
  isAuthenticated: boolean;
  currentUser: {
    username?: string | null;
    accountMode?: "CONSUMER" | "BUSINESS" | null;
  } | null;
  accountMenuOpen: boolean;
  handleAccountIconClick: () => void;
  loggingOut: boolean;
  logoutPending: boolean;
  handleLogout: () => void;
  closeAccountMenu: () => void;
}

export default function AccountMenu({ props }: { props: AccountMenuProps }) {
  const { t } = useTranslation();
  const {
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
  } = props;
  const isConsumer = currentUser?.accountMode === "CONSUMER";

  return (
    <div className="accountIconWrapper">
      <div ref={accountMenuRef as React.Ref<HTMLDivElement>}>
        <button
          type="button"
          className="accountIcon"
          ref={accountTriggerRef as React.Ref<HTMLButtonElement>}
          aria-label={isAuthenticated ? t("nav.accountMenu") : t("nav.account")}
          aria-haspopup="menu"
          aria-expanded={accountMenuOpen}
          onClick={handleAccountIconClick}
          title={
            isAuthenticated
              ? (currentUser?.username ?? undefined)
              : t("nav.account")
          }
        >
          <PersonOutlineOutlinedIcon />
        </button>
        {accountMenuOpen && (
          <div
            className={`accountMenu${loggingOut ? " accountMenuClosing" : ""}`}
          >
            {isAuthenticated ? (
              <>
                <span className="accountMenuLabel">
                  <PersonOutlineOutlinedIcon aria-hidden="true" />
                  <span className="accountMenuUsername">
                    {currentUser?.username}
                  </span>
                </span>
                <Link
                  className="link"
                  to="/account/profile"
                  onClick={closeAccountMenu}
                >
                  <SettingsOutlinedIcon aria-hidden="true" />
                  {t("nav.accountSettings")}
                </Link>
                {!isConsumer && (
                  <Link
                    className="link"
                    to="/account/payments"
                    onClick={closeAccountMenu}
                  >
                    <PaymentsOutlinedIcon aria-hidden="true" />
                    {t("nav.paymentsSetup")}
                  </Link>
                )}
                {isConsumer ? (
                  <Link
                    className="link"
                    to="/account/onboarding?intent=business"
                    onClick={closeAccountMenu}
                  >
                    <StorefrontOutlinedIcon aria-hidden="true" />
                    {t("accountMode.startSelling")}
                  </Link>
                ) : (
                  <Link
                    className="link"
                    to="/account/store"
                    onClick={closeAccountMenu}
                  >
                    <StorefrontOutlinedIcon aria-hidden="true" />
                    {t("nav.myProfile")}
                  </Link>
                )}
                <Link
                  className="link accountMenuWishlist"
                  to="/account/wishlist"
                  onClick={closeAccountMenu}
                >
                  <FavoriteBorderOutlinedIcon aria-hidden="true" />
                  {t("nav.wishlist")}
                </Link>
                <button
                  className="accountMenuLogout"
                  onClick={handleLogout}
                  disabled={loggingOut || logoutPending}
                >
                  <LogoutOutlinedIcon aria-hidden="true" />
                  {loggingOut || logoutPending
                    ? t("nav.loggingOut")
                    : t("nav.logout")}
                </button>
              </>
            ) : (
              <>
                <Link className="link" to="/login" onClick={closeAccountMenu}>
                  {t("nav.login")}
                </Link>
                <Link className="link" to="/signup" onClick={closeAccountMenu}>
                  {t("nav.signup")}
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
