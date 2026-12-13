import {
  useCallback,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import i18n from "../../i18n";
import { logout } from "../../redux/authSlice";
import type { AppDispatch } from "../../redux/store";
import { showToast } from "../../lib/toastStore";

interface Options {
  dispatch: AppDispatch;
  walletAddress: string | null;
  disconnectWallet: () => void;
  setWalletModalOpen: (open: boolean) => void;
  setMenuOpen: Dispatch<SetStateAction<boolean>>;
  setAccountMenuOpen: Dispatch<SetStateAction<boolean>>;
  setAreasMenuOpen: Dispatch<SetStateAction<boolean>>;
  setInfoMenuOpen: Dispatch<SetStateAction<boolean>>;
  setSearchOpen: Dispatch<SetStateAction<boolean>>;
  loggingOut: boolean;
  setLoggingOut: (value: boolean) => void;
  logoutPending: boolean;
  setLogoutPending: (value: boolean) => void;
  logoutTimerRef: MutableRefObject<ReturnType<typeof setTimeout> | null>;
  getSessionGeneration: () => number;
}

export default function useNavbarActions(options: Options) {
  const {
    setMenuOpen,
    setAreasMenuOpen,
    setInfoMenuOpen,
    setAccountMenuOpen,
    setSearchOpen,
  } = options;
  const closeMobileMenu = useCallback(() => setMenuOpen(false), [setMenuOpen]);
  const closeAreasMenu = useCallback(
    () => setAreasMenuOpen(false),
    [setAreasMenuOpen],
  );
  const closeInfoMenu = useCallback(
    () => setInfoMenuOpen(false),
    [setInfoMenuOpen],
  );
  const closeAccountMenu = useCallback(
    () => setAccountMenuOpen(false),
    [setAccountMenuOpen],
  );
  const openSearch = () => {
    setAccountMenuOpen(false);
    setMenuOpen(false);
    setAreasMenuOpen(false);
    setInfoMenuOpen(false);
    setSearchOpen(true);
  };
  const handleAccountIconClick = () => {
    setAreasMenuOpen(false);
    setInfoMenuOpen(false);
    setAccountMenuOpen((previous) => !previous);
  };
  const handleLogout = async () => {
    if (options.loggingOut || options.logoutPending) return;
    options.setLogoutPending(true);
    try {
      const { logout: logoutRequest } = await import("../../api/authApi");
      await logoutRequest();
    } catch {
      options.setLogoutPending(false);
      showToast(i18n.t("ui.useNavbarActions.couldNotLogOutCheck"), "error");
      return;
    }
    options.setLogoutPending(false);
    options.setLoggingOut(true);
    const sessionGeneration = options.getSessionGeneration();
    options.logoutTimerRef.current = setTimeout(() => {
      options.logoutTimerRef.current = null;
      if (options.getSessionGeneration() !== sessionGeneration) {
        options.setLoggingOut(false);
        return;
      }
      options.dispatch(logout());
      setAccountMenuOpen(false);
      closeMobileMenu();
      options.setLoggingOut(false);
    }, 200);
  };
  const handleWalletButtonClick = () => {
    closeMobileMenu();
    if (options.walletAddress) options.disconnectWallet();
    else options.setWalletModalOpen(true);
  };
  const formatBalance = (balance: number | null | undefined) => {
    if (balance === null || balance === undefined) return "...";
    const value = Number(balance);
    if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
    return value.toFixed(2);
  };

  return {
    closeMobileMenu,
    closeAreasMenu,
    closeInfoMenu,
    closeAccountMenu,
    openSearch,
    handleAccountIconClick,
    handleLogout,
    handleWalletButtonClick,
    formatBalance,
  };
}
