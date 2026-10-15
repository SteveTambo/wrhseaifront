import { Link } from "react-router-dom";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import WalletButton from "./WalletButton";

/** @param {{props: any}} param0 */
export default function MobileMenu({ props }) {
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
  const inertProps = /** @type {any} */ ({
    inert: menuOpen ? undefined : "",
  });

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
        // Keep mounted for the transition, but hide it from focus and screen readers while closed.
        {...inertProps}
      >
        <div className="mobileMenuGroup">
          <span className="mobileMenuLabel">
            {isAuthenticated ? currentUser?.username : "Account"}
          </span>
          <div className="mobileMenuGrid">
            {isAuthenticated ? (
              <>
                <Link
                  className="link"
                  to="/account/profile"
                  onClick={closeMobileMenu}
                >
                  Settings
                </Link>
                <Link
                  className="link"
                  to="/account/payments"
                  onClick={closeMobileMenu}
                >
                  Payments
                </Link>
                <Link
                  className="link"
                  to="/account/store"
                  onClick={closeMobileMenu}
                >
                  My Profile
                </Link>
                <button
                  className="mobileMenuButton"
                  onClick={handleLogout}
                  disabled={loggingOut || logoutPending}
                >
                  {loggingOut || logoutPending ? "Logging out…" : "Log out"}
                </button>
              </>
            ) : (
              <>
                <Link className="link" to="/login" onClick={closeMobileMenu}>
                  Log in
                </Link>
                <Link className="link" to="/signup" onClick={closeMobileMenu}>
                  Sign up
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
                : "Connect Wallet"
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
            Cart ({persistedStateReady ? products.length : 0})
          </button>
        </div>
        <div className="mobileMenuDivider" />
        <div className="mobileMenuGroup">
          <span className="mobileMenuLabel">Store information</span>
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
