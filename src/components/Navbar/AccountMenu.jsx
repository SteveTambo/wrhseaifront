import { Link } from "react-router-dom";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";

/** @param {{props: any}} param0 */
export default function AccountMenu({ props }) {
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

  return (
    <div className="accountIconWrapper">
      <div ref={accountMenuRef}>
        <button
          type="button"
          className="accountIcon"
          ref={accountTriggerRef}
          aria-label={isAuthenticated ? "Account menu" : "Account"}
          aria-haspopup="menu"
          aria-expanded={accountMenuOpen}
          onClick={handleAccountIconClick}
          title={isAuthenticated ? currentUser?.username : "Account"}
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
                  {currentUser?.username}
                </span>
                <Link
                  className="link"
                  to="/account/profile"
                  onClick={closeAccountMenu}
                >
                  Account settings
                </Link>
                <Link
                  className="link"
                  to="/account/payments"
                  onClick={closeAccountMenu}
                >
                  Payments setup
                </Link>
                <Link
                  className="link"
                  to="/account/store"
                  onClick={closeAccountMenu}
                >
                  My Profile
                </Link>
                <button
                  className="accountMenuLogout"
                  onClick={handleLogout}
                  disabled={loggingOut || logoutPending}
                >
                  {loggingOut || logoutPending ? "Logging out…" : "Log out"}
                </button>
              </>
            ) : (
              <>
                <Link className="link" to="/login" onClick={closeAccountMenu}>
                  Log in
                </Link>
                <Link className="link" to="/signup" onClick={closeAccountMenu}>
                  Sign up
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
