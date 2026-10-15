// @ts-nocheck
import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  lazy,
  Suspense,
} from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

// Lazy so Cart's Solana and PDF dependencies only load when the cart is
// opened. The navbar is on every route.
const Cart = lazy(() => import("../Cart/Cart"));
import { useSelector, useDispatch } from "react-redux";
import {
  selectIsAuthenticated,
  selectCurrentUser,
  logout,
  refreshCredentials,
} from "../../redux/authSlice";
import { logout as logoutRequest } from "../../api/authApi";
import { fetchAccount } from "../../api/accountApi";
import { detectCountry } from "../../lib/detectCountry";
import { fetchAreas } from "../../api/marketplaceApi";
import { tapFeedback } from "../../lib/native";
import { showToast } from "../../lib/toastStore";
import useBackButton from "../../hooks/useBackButton";
import WalletDialog from "./WalletDialog";
import SearchPanel from "../SearchPanel/SearchPanel";
import useWalletConnection from "../../hooks/useWalletConnection";
import { useAccountQueryKey } from "../../lib/accountQueryScope";
import useNavbarScroll from "./useNavbarScroll";
import MobileMenu from "./MobileMenu";
import DesktopNavLinks from "./DesktopNavLinks";
import NavbarActionControls from "./NavbarActionControls";

import "./Navbar.scss";

// Closes a dropdown on a press outside it or on Escape. pointerdown so it
// also closes when the press lands on a link.
function useDismissMenu(open, ref, close, triggerRef) {
  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (!ref.current?.contains(event.target)) close();
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        close();
        triggerRef?.current?.focus();
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, ref, close, triggerRef]);
}

// The pages about WRHSE itself and the IVANA payments engine behind it.
const INFO_LINKS = [
  { to: "/what-is-wrhse", label: "What is WRHSE" },
  { to: "/what-is-ivana", label: "What is IVANA" },
];

const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuTriggerRef = useRef(null);
  const accountTriggerRef = useRef(null);
  const accountMenuRef = useRef(null);
  const areasRetryForMenuRef = useRef(false);
  const logoutTimerRef = useRef(null);
  const [persistedStateReady, setPersistedStateReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const openSearch = () => {
    setAccountMenuOpen(false);
    setMenuOpen(false);
    setAreasMenuOpen(false);
    setInfoMenuOpen(false);
    setSearchOpen(true);
  };
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [areasMenuOpen, setAreasMenuOpen] = useState(false);
  const areasMenuRef = useRef(null);
  const [infoMenuOpen, setInfoMenuOpen] = useState(false);
  const infoMenuRef = useRef(null);

  // True while the logout animation plays (navAccountMenuOut in
  // Navbar.scss), so the menu fades out instead of vanishing.
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  const products = useSelector((state) => state.cart.products);
  const persistedIsAuthenticated = useSelector(selectIsAuthenticated);
  const persistedCurrentUser = useSelector(selectCurrentUser);
  const isAuthenticated = persistedStateReady && persistedIsAuthenticated;
  const currentUser = persistedStateReady ? persistedCurrentUser : null;
  const { walletAddress, usdcBalance, connectWallet, disconnectWallet } =
    useWalletConnection();
  // The persisted wallet can rehydrate mid-hydration. Show it only after
  // that, so the markup matches the prerendered "Connect Wallet".
  const shownWalletAddress = persistedStateReady ? walletAddress : null;
  const dispatch = useDispatch();

  useEffect(() => {
    setPersistedStateReady(true);
  }, [dispatch]);

  // Refresh the cached account once per load, so fields added since the
  // user logged in (like isAdmin) show up. Failures are ignored; this isn't
  // an auth check.
  const accountQuery = useQuery({
    queryKey: useAccountQueryKey(["account-profile"]),
    queryFn: ({ signal }) => fetchAccount({ signal }),
    enabled: persistedStateReady && isAuthenticated,
    retry: false,
  });
  const currentUserId = currentUser?.id;
  useEffect(() => {
    if (accountQuery.data && currentUserId !== undefined)
      dispatch(
        refreshCredentials({
          user: accountQuery.data,
          expectedUserId: currentUserId,
        }),
      );
  }, [accountQuery.data, currentUserId, dispatch]);
  const {
    data: areas = [],
    isError: areasFailed,
    isFetching: areasLoading,
    refetch: refetchAreas,
  } = useQuery({
    queryKey: ["areas"],
    queryFn: fetchAreas,
    staleTime: 5 * 60 * 1000,
  });
  const [countryCode, setCountryCode] = useState("ke");
  // The flag is cosmetic: if it ever fails to load, show nothing rather than
  // a broken-image icon.
  const [flagFailed, setFlagFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    detectCountry().then((country) => {
      if (cancelled) return;
      setCountryCode(country);
      setFlagFailed(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const location = useLocation();
  const { scrolled, navRef } = useNavbarScroll();

  const handleAccountIconClick = () => {
    setAreasMenuOpen(false);
    setInfoMenuOpen(false);
    setAccountMenuOpen((prev) => !prev);
  };

  const closeMobileMenu = useCallback(() => setMenuOpen(false), []);

  // An earlier failure (e.g. the API was asleep) would otherwise leave the
  // areas empty for as long as the page stays open, so opening the Shop menu
  // or search (the two places that list them) retries.
  useEffect(() => {
    if (!searchOpen && !areasMenuOpen) {
      areasRetryForMenuRef.current = false;
    } else if (areasFailed && !areasLoading && !areasRetryForMenuRef.current) {
      areasRetryForMenuRef.current = true;
      refetchAreas();
    }
  }, [searchOpen, areasMenuOpen, areasFailed, areasLoading, refetchAreas]);

  // Close panels on navigation.
  useEffect(() => {
    setMenuOpen(false);
    setAccountMenuOpen(false);
    setAreasMenuOpen(false);
    setInfoMenuOpen(false);
    setOpen(false);
    setSearchOpen(false);
    setWalletModalOpen(false);
  }, [location.key]);

  // The mobile panel only exists at the phone breakpoint. Close it when a
  // device rotates or a window is resized past that breakpoint.
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return undefined;
    const mobile = window.matchMedia("(max-width: 768px)");
    const closeAtDesktop = (event) => {
      if (!event.matches) closeMobileMenu();
    };
    mobile.addEventListener?.("change", closeAtDesktop);
    return () => mobile.removeEventListener?.("change", closeAtDesktop);
  }, [closeMobileMenu]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      closeMobileMenu();
      menuTriggerRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen, closeMobileMenu]);

  // Lock body scroll while the menu is open.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  const closeAreasMenu = useCallback(() => setAreasMenuOpen(false), []);
  const closeInfoMenu = useCallback(() => setInfoMenuOpen(false), []);
  const closeAccountMenu = useCallback(() => setAccountMenuOpen(false), []);
  useDismissMenu(areasMenuOpen, areasMenuRef, closeAreasMenu);
  useDismissMenu(infoMenuOpen, infoMenuRef, closeInfoMenu);
  useDismissMenu(
    accountMenuOpen,
    accountMenuRef,
    closeAccountMenu,
    accountTriggerRef,
  );

  // Registered last so the wallet picker (opened from the menu) handles
  // back before the menu does.
  useBackButton(menuOpen, closeMobileMenu);
  useBackButton(
    open,
    useCallback(() => setOpen(false), []),
  );
  useBackButton(
    accountMenuOpen,
    useCallback(() => setAccountMenuOpen(false), []),
  );
  useBackButton(areasMenuOpen, closeAreasMenu);
  useBackButton(infoMenuOpen, closeInfoMenu);

  // Kept in sync with navAccountMenuOut's duration in Navbar.scss.
  const LOGOUT_ANIMATION_MS = 200;

  const handleLogout = async () => {
    if (loggingOut || logoutPending) return;
    setLogoutPending(true);
    try {
      await logoutRequest();
    } catch {
      setLogoutPending(false);
      showToast(
        "Could not log out. Check your connection and try again.",
        "error",
      );
      return;
    }
    setLogoutPending(false);
    setLoggingOut(true);
    // The cookie is cleared by the API. Finish the animation before changing
    // the signed-in content, but never clear a session after a failed request.
    logoutTimerRef.current = setTimeout(() => {
      dispatch(logout());
      setAccountMenuOpen(false);
      closeMobileMenu();
      setLoggingOut(false);
    }, LOGOUT_ANIMATION_MS);
  };

  useEffect(() => () => clearTimeout(logoutTimerRef.current), []);

  // Opens the wallet picker, or disconnects if already connected.
  const handleWalletButtonClick = () => {
    closeMobileMenu();
    if (walletAddress) {
      disconnectWallet();
    } else {
      setWalletModalOpen(true);
    }
  };

  const formatBalance = (balance) => {
    if (balance === null || balance === undefined) return "...";

    const num = Number(balance);

    if (num >= 1_000_000_000) {
      return `${(num / 1_000_000_000).toFixed(1)}B`;
    }

    if (num >= 1_000_000) {
      return `${(num / 1_000_000).toFixed(1)}M`;
    }

    if (num >= 1_000) {
      return `${(num / 1_000).toFixed(1)}K`;
    }

    return num.toFixed(2);
  };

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
            shownWalletAddress,
            formatBalance,
            usdcBalance,
            setOpen,
            persistedStateReady,
            products,
            location,
            infoLinks: [...INFO_LINKS, { to: "/contact", label: "Contact" }],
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
            infoLinks: INFO_LINKS,
            closeInfoMenu,
          }}
        />{" "}
        <div className="center">
          <div className="logoLockup">
            <Link className="link" to="/">
              WRHSE
            </Link>
            <span className="devnetBadge" title="WRHSE BETA">
              BETA
            </span>
          </div>
        </div>
        <NavbarActionControls
          props={{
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
          }}
        />
      </div>

      {open && (
        <Suspense fallback={null}>
          <Cart onClose={() => setOpen(false)} />
        </Suspense>
      )}

      <SearchPanel open={searchOpen} onClose={closeSearch} areas={areas} />

      <WalletDialog
        open={walletModalOpen}
        onClose={() => setWalletModalOpen(false)}
        connectWallet={connectWallet}
      />
    </div>
  );
};

export default Navbar;
