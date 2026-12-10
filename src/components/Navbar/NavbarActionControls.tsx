import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import { useTranslation } from "../../i18n";
import SearchIcon from "@mui/icons-material/Search";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import WalletButton from "./WalletButton";
import AccountMenu from "./AccountMenu";
import LanguageSelector from "./LanguageSelector";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { CartItem } from "../../redux/cartReducer";

interface NavbarActionControlsProps {
  handleWalletButtonClick: () => void;
  shownWalletAddress: string | null;
  formatBalance: (balance: number | null) => string;
  usdcBalance: number | null;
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
  openSearch: () => void;
  setOpen: Dispatch<SetStateAction<boolean>>;
  persistedStateReady: boolean;
  products: Pick<CartItem, "id">[];
  menuOpen: boolean;
  menuTriggerRef: RefObject<HTMLButtonElement | null>;
  setMenuOpen: Dispatch<SetStateAction<boolean>>;
  tapFeedback: () => void;
}

export default function NavbarActionControls({
  props,
}: {
  props: NavbarActionControlsProps;
}) {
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
  const { t } = useTranslation();
  return (
    <div className="right">
      <LanguageSelector />
      <div className="icons">
        <WalletButton
          onClick={handleWalletButtonClick}
          label={
            shownWalletAddress
              ? `${formatBalance(usdcBalance)} USDC`
              : t("nav.connectWallet")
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
          aria-label={t("nav.searchProducts")}
        >
          <SearchIcon />
        </button>
        <button
          type="button"
          className="cartIcon"
          onClick={() =>
            setOpen((/** @type {boolean} */ previous) => !previous)
          }
          aria-label={t("nav.cartLabel", {
            count: persistedStateReady ? products.length : 0,
          })}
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
        aria-label={t("nav.searchProducts")}
      >
        <SearchIcon />
      </button>
      <button
        type="button"
        className="hamburger"
        ref={menuTriggerRef as React.Ref<HTMLButtonElement>}
        onClick={() => {
          tapFeedback();
          setMenuOpen((/** @type {boolean} */ previous) => !previous);
        }}
        aria-label={menuOpen ? t("nav.closeMenu") : t("nav.openMenu")}
        aria-expanded={menuOpen}
      >
        {menuOpen ? <CloseIcon /> : <MenuIcon />}
      </button>
    </div>
  );
}
