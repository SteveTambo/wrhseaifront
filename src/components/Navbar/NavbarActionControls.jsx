import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import SearchIcon from "@mui/icons-material/Search";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import WalletButton from "./WalletButton";
import AccountMenu from "./AccountMenu";

/** @param {{props: any}} param0 */
export default function NavbarActionControls({ props }) {
  const {
    handleWalletButtonClick,
    shownWalletAddress,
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
    setOpen,
    persistedStateReady,
    products,
    menuOpen,
    menuTriggerRef,
    setMenuOpen,
    tapFeedback,
  } = props;
  return (
    <div className="right">
      <div className="icons">
        <WalletButton
          onClick={handleWalletButtonClick}
          label={
            shownWalletAddress
              ? `${formatBalance(usdcBalance)} USDC`
              : "Connect Wallet"
          }
        />
        <AccountMenu
          props={{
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
          }}
        />
        <button
          type="button"
          className="searchIcon"
          onClick={openSearch}
          aria-label="Search products"
        >
          <SearchIcon />
        </button>
        <button
          type="button"
          className="cartIcon"
          onClick={() =>
            setOpen((/** @type {boolean} */ previous) => !previous)
          }
          aria-label={`Cart (${persistedStateReady ? products.length : 0} items)`}
        >
          <ShoppingCartOutlinedIcon />
          <span>{persistedStateReady ? products.length : 0}</span>
        </button>
      </div>
      <button
        type="button"
        className="mobileSearchBtn"
        onClick={() => {
          tapFeedback();
          openSearch();
        }}
        aria-label="Search products"
      >
        <SearchIcon />
      </button>
      <button
        type="button"
        className="hamburger"
        ref={menuTriggerRef}
        onClick={() => {
          tapFeedback();
          setMenuOpen((/** @type {boolean} */ previous) => !previous);
        }}
        aria-label={menuOpen ? "Close menu" : "Open menu"}
        aria-expanded={menuOpen}
      >
        {menuOpen ? <CloseIcon /> : <MenuIcon />}
      </button>
    </div>
  );
}
