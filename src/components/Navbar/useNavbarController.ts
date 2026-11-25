import { useState, useRef, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useDispatch, useSelector } from "react-redux";
import {
  selectCurrentUser,
  selectIsAuthenticated,
  selectSessionGeneration,
} from "../../redux/authSlice";
import { fetchAccount } from "../../api/accountApi";
import { fetchAreas } from "../../api/marketplaceApi";
import { useAccountQueryKey } from "../../lib/accountQueryScope";
import useWalletConnection from "../../hooks/useWalletConnection";
import useNavbarActions from "./useNavbarActions";
import useNavbarEffects from "./useNavbarEffects";
import useNavbarScroll from "./useNavbarScroll";
import type { RootState, AppDispatch } from "../../redux/store";
import type { Area } from "../../api/marketplaceApi";
import { discoverEvmWallets } from "../../lib/evmWallet";
import type { EvmWallet } from "../../lib/evmWallet";
import { openExternal } from "../../lib/native";
import { showToast } from "../../lib/toastStore";
import i18n from "../../i18n";

const INFO_LINKS = [
  { to: "/what-is-wrhse", label: "What is WRHSE" },
  { to: "/what-is-ivana", label: "What is IVANA" },
  { to: "/agentic-ai-integration", label: "Agentic AI Integration" },
];

export default function useNavbarController() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const accountTriggerRef = useRef<HTMLButtonElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const areasRetryForMenuRef = useRef(false);
  const logoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionGeneration = useSelector(selectSessionGeneration);
  const sessionGenerationRef = useRef(sessionGeneration);
  sessionGenerationRef.current = sessionGeneration;
  const [persistedStateReady, setPersistedStateReady] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [evmWalletAddress, setEvmWalletAddress] = useState<string | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [areasMenuOpen, setAreasMenuOpen] = useState(false);
  const areasMenuRef = useRef<HTMLDivElement>(null);
  const [infoMenuOpen, setInfoMenuOpen] = useState(false);
  const infoMenuRef = useRef<HTMLDivElement>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  const products = useSelector((state: RootState) => state.cart.products);
  const persistedIsAuthenticated = useSelector((state: RootState) =>
    selectIsAuthenticated(state),
  );
  const isAuthenticated = persistedStateReady && persistedIsAuthenticated;
  const persistedCurrentUser = useSelector((state: RootState) =>
    selectCurrentUser(state),
  );
  const currentUser = persistedStateReady ? persistedCurrentUser : null;
  const { walletAddress, usdcBalance, connectWallet, disconnectWallet } =
    useWalletConnection();
  const connectMetaMask = useCallback(async (wallet?: EvmWallet) => {
    try {
      const selectedWallet =
        wallet ||
        (await discoverEvmWallets()).find((item) => item.brand === "metamask");
      if (!selectedWallet) {
        openExternal("https://metamask.io/download/");
        return false;
      }
      const accounts = await selectedWallet.provider.request({
        method: "eth_requestAccounts",
      });
      if (
        !Array.isArray(accounts) ||
        typeof accounts[0] !== "string" ||
        !/^0x[0-9a-fA-F]{40}$/.test(accounts[0])
      )
        throw new Error("MetaMask returned no EVM account.");
      setEvmWalletAddress(accounts[0]);
      return true;
    } catch (error) {
      console.error(error);
      showToast(i18n.t("ui.useWalletConnection.couldnTConnectToThat"), "error");
      return false;
    }
  }, []);
  const shownWalletAddress = persistedStateReady ? walletAddress : null;
  const dispatch = useDispatch<AppDispatch>();
  const accountQuery = useQuery({
    queryKey: useAccountQueryKey(["account-profile"]),
    queryFn: ({ signal }) => fetchAccount({ signal }),
    enabled: persistedStateReady && isAuthenticated,
    retry: false,
  });
  const currentUserId = currentUser?.id;
  const areasQuery = useQuery({
    queryKey: ["areas"],
    queryFn: fetchAreas,
    staleTime: 5 * 60 * 1000,
  });
  const areas: Area[] = areasQuery.data ?? [];
  const [countryCode, setCountryCode] = useState("ke");
  const [flagFailed, setFlagFailed] = useState(false);
  const location = useLocation();
  const { scrolled, navRef } = useNavbarScroll();
  const actions = useNavbarActions({
    dispatch,
    walletAddress,
    disconnectWallet,
    setWalletModalOpen,
    setMenuOpen,
    setAccountMenuOpen,
    setAreasMenuOpen,
    setInfoMenuOpen,
    setSearchOpen,
    loggingOut,
    setLoggingOut,
    logoutPending,
    setLogoutPending,
    logoutTimerRef,
    getSessionGeneration: () => sessionGenerationRef.current,
  });
  useNavbarEffects({
    dispatch,
    setPersistedStateReady,
    setCountryCode,
    setFlagFailed,
    accountData: accountQuery.data,
    currentUserId,
    areasFailed: areasQuery.isError,
    areasLoading: areasQuery.isFetching,
    refetchAreas: areasQuery.refetch,
    searchOpen,
    areasMenuOpen,
    infoMenuOpen,
    areasRetryForMenuRef,
    locationKey: location.key,
    setMenuOpen,
    setAccountMenuOpen,
    setAreasMenuOpen,
    setInfoMenuOpen,
    setOpen: setCartOpen,
    setSearchOpen,
    setWalletModalOpen,
    closeMobileMenu: actions.closeMobileMenu,
    menuOpen,
    menuTriggerRef,
    areasMenuRef,
    closeAreasMenu: actions.closeAreasMenu,
    infoMenuRef,
    closeInfoMenu: actions.closeInfoMenu,
    accountMenuOpen,
    accountMenuRef,
    accountTriggerRef,
    closeAccountMenu: actions.closeAccountMenu,
    cartOpen,
    logoutTimerRef,
    sessionGeneration,
    setLoggingOut,
  });

  return {
    menuOpen,
    setMenuOpen,
    menuTriggerRef,
    accountTriggerRef,
    accountMenuRef,
    persistedStateReady,
    cartOpen,
    setCartOpen,
    searchOpen,
    closeSearch,
    walletModalOpen,
    setWalletModalOpen,
    evmWalletAddress,
    connectMetaMask,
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
    walletAddress: shownWalletAddress,
    usdcBalance,
    connectWallet,
    location,
    countryCode,
    flagFailed,
    setFlagFailed,
    areas,
    areasFailed: areasQuery.isError,
    areasLoading: areasQuery.isFetching,
    refetchAreas: areasQuery.refetch,
    scrolled,
    navRef,
    infoLinks: INFO_LINKS,
    ...actions,
  };
}
