// @ts-nocheck
import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  lazy,
  Suspense,
} from "react";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import SearchIcon from "@mui/icons-material/Search";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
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
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef(null);

  // Measure the navbar height (it changes with the status bar and
  // breakpoint) for the cart panel's position.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;
    const publish = (h) =>
      document.documentElement.style.setProperty("--navTotalH", `${h}px`);
    publish(nav.offsetHeight);
    const observer = new ResizeObserver(([entry]) =>
      publish(entry.target.offsetHeight),
    );
    observer.observe(nav);
    return () => observer.disconnect();
  }, []);

  const handleAccountIconClick = () => {
    setAreasMenuOpen(false);
    setInfoMenuOpen(false);
    setAccountMenuOpen((prev) => !prev);
  };

  const closeMobileMenu = useCallback(() => setMenuOpen(false), []);

  // An earlier failure (e.g. the API was asleep) would otherwise leave Shop
  // empty for as long as the page stays open, so opening the menu retries.
  useEffect(() => {
    if (!menuOpen && !areasMenuOpen) {
      areasRetryForMenuRef.current = false;
    } else if (areasFailed && !areasLoading && !areasRetryForMenuRef.current) {
      areasRetryForMenuRef.current = true;
      refetchAreas();
    }
  }, [menuOpen, areasMenuOpen, areasFailed, areasLoading, refetchAreas]);

  // Shadow when scrolled. Passive listener since it never prevents default.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
        {menuOpen && (
          <div
            className="mobileMenuScrim"
            onClick={closeMobileMenu}
            aria-hidden="true"
          />
        )}
        <div
          className={`mobileMenu ${menuOpen ? "active" : ""}`}
          // Stays mounted for the transition, so hide it from focus and screen
          // readers while closed.
          inert={menuOpen ? undefined : ""}
        >
          {/* Grouped and two-up so the menu fits on screen as areas are added. */}
          <div className="mobileMenuGroup">
            <span className="mobileMenuLabel">Shop</span>
            {areas.length === 0 &&
              (areasLoading ? (
                <p className="mobileMenuStatus" role="status">
                  Loading…
                </p>
              ) : (
                areasFailed && (
                  <p className="mobileMenuStatus" role="status">
                    Couldn&apos;t load the shop.{" "}
                    <button
                      type="button"
                      className="mobileMenuRetry"
                      onClick={() => refetchAreas()}
                    >
                      Retry
                    </button>
                  </p>
                )
              ))}
            <div className="mobileMenuGrid">
              {areas.map((area) => {
                const path = `/area/${area.slug}`;
                const active = location.pathname === path;
                return (
                  <Link
                    className={`link${active ? " mobileMenuLinkActive" : ""}`}
                    to={path}
                    key={area.id}
                    aria-current={active ? "page" : undefined}
                    onClick={closeMobileMenu}
                  >
                    {area.name}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="mobileMenuDivider" />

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
            <button className="walletBtn" onClick={handleWalletButtonClick}>
              {shownWalletAddress
                ? `${formatBalance(usdcBalance)} USDC`
                : "Connect Wallet"}
            </button>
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

          {/* The desktop "Store information" menu, as its own group. */}
          <div className="mobileMenuGroup">
            <span className="mobileMenuLabel">Store information</span>
            <div className="mobileMenuGrid">
              {[...INFO_LINKS, { to: "/contact", label: "Contact" }].map(
                (link) => {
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
        <div className="left">
          <div className="item">
            {/* Served from public/flags rather than a third-party CDN, which
                ad blockers and some networks block. */}
            {!flagFailed && (
              <img
                src={`/flags/${countryCode}.png`}
                alt={countryCode.toUpperCase()}
                width={24}
                height={18}
                onError={() => setFlagFailed(true)}
              />
            )}
          </div>

          {/* Areas behind one trigger so the wordmark stays centred however many
              the server seeds. .item lets the mobile rule hide it (phones get the
              areas in the mobile menu). */}
          <div className="item areasMenuWrapper" ref={areasMenuRef}>
            <button
              type="button"
              className={`areasMenuTrigger${areasMenuOpen ? " areasMenuTriggerOpen" : ""}`}
              onClick={() => {
                setInfoMenuOpen(false);
                setAccountMenuOpen(false);
                setAreasMenuOpen((prev) => !prev);
              }}
              aria-expanded={areasMenuOpen}
              aria-haspopup="true"
            >
              Shop
              <ExpandMoreIcon fontSize="small" className="areasMenuChevron" />
            </button>

            {areasMenuOpen && (
              <div className="areasMenu">
                {areas.length === 0 && areasLoading && (
                  <p className="areasMenuStatus" role="status">
                    Loading shop areas…
                  </p>
                )}
                {areas.length === 0 && areasFailed && (
                  <p className="areasMenuStatus" role="status">
                    Couldn&apos;t load shop areas.{" "}
                    <button
                      type="button"
                      className="mobileMenuRetry"
                      onClick={() => refetchAreas()}
                    >
                      Retry
                    </button>
                  </p>
                )}
                {areas.map((area) => {
                  const path = `/area/${area.slug}`;
                  const active = location.pathname === path;
                  return (
                    <Link
                      key={area.id}
                      to={path}
                      className={`areasMenuLink${active ? " areasMenuLinkActive" : ""}`}
                      aria-current={active ? "page" : undefined}
                      onClick={closeAreasMenu}
                    >
                      {area.name}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* About WRHSE rather than shopping, so beside Shop; the right side
              keeps the wallet and icons. */}
          <div className="item areasMenuWrapper" ref={infoMenuRef}>
            <button
              type="button"
              className={`areasMenuTrigger${infoMenuOpen ? " areasMenuTriggerOpen" : ""}`}
              onClick={() => {
                setAreasMenuOpen(false);
                setAccountMenuOpen(false);
                setInfoMenuOpen((prev) => !prev);
              }}
              aria-expanded={infoMenuOpen}
              aria-haspopup="true"
              aria-label="Store information"
            >
              <span className="navInfoLabel">Store information</span>
              <span className="navInfoLabelShort">Info</span>
            </button>

            {infoMenuOpen && (
              <div className="areasMenu">
                {INFO_LINKS.map((link) => {
                  const active = location.pathname === link.to;
                  return (
                    <Link
                      key={link.to}
                      to={link.to}
                      className={`areasMenuLink${active ? " areasMenuLinkActive" : ""}`}
                      aria-current={active ? "page" : undefined}
                      onClick={closeInfoMenu}
                    >
                      {link.label}
                    </Link>
                  );
                })}
                {/* Narrow desktops fold Contact in here to keep the
                    wordmark clear; see .navInfoContact in Navbar.scss. */}
                <Link
                  to="/contact"
                  className="areasMenuLink navInfoContact"
                  onClick={closeInfoMenu}
                >
                  Contact
                </Link>
              </div>
            )}
          </div>

          <div className="item navContactItem">
            <Link className="link" to="/contact">
              Contact
            </Link>
          </div>
        </div>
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
        <div className="right">
          <div className="icons">
            <button className="walletBtn" onClick={handleWalletButtonClick}>
              {shownWalletAddress
                ? `${formatBalance(usdcBalance)} USDC`
                : "Connect Wallet"}
            </button>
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
                          onClick={() => setAccountMenuOpen(false)}
                        >
                          Account settings
                        </Link>
                        <Link
                          className="link"
                          to="/account/payments"
                          onClick={() => setAccountMenuOpen(false)}
                        >
                          Payments setup
                        </Link>
                        <Link
                          className="link"
                          to="/account/store"
                          onClick={() => setAccountMenuOpen(false)}
                        >
                          My Profile
                        </Link>
                        <button
                          className="accountMenuLogout"
                          onClick={handleLogout}
                          disabled={loggingOut || logoutPending}
                        >
                          {loggingOut || logoutPending
                            ? "Logging out…"
                            : "Log out"}
                        </button>
                      </>
                    ) : (
                      <>
                        <Link
                          className="link"
                          to="/login"
                          onClick={() => setAccountMenuOpen(false)}
                        >
                          Log in
                        </Link>
                        <Link
                          className="link"
                          to="/signup"
                          onClick={() => setAccountMenuOpen(false)}
                        >
                          Sign up
                        </Link>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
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
              onClick={() => setOpen((prev) => !prev)}
              aria-label={`Cart (${persistedStateReady ? products.length : 0} items)`}
            >
              <ShoppingCartOutlinedIcon />
              <span>{persistedStateReady ? products.length : 0}</span>
            </button>
          </div>
          {/* Phones hide .icons, so search gets its own button here. */}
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
              setMenuOpen((prev) => !prev);
            }}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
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
