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
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { Link, useLocation } from "react-router-dom";

// Navbar (and everything it statically imports) is mounted on every
// route via App.jsx's Layout — so a top-level `import Cart from
// "../Cart/Cart"` would put Cart's own @solana/web3.js import, and
// jsPDF/jsQR's already-deferred chunks, back on the critical path for
// every visitor, wallet or no wallet. Cart is already only ever rendered
// once `open` is true (below), so lazy() is a pure win here: nothing
// changes about when Cart itself loads, it just stops loading for
// everyone who never opens the cart.
const Cart = lazy(() => import("../Cart/Cart"));
import { useSelector, useDispatch } from "react-redux";
import {
  selectIsAuthenticated,
  selectCurrentUser,
  logout,
  setCredentials,
} from "../../redux/authSlice";
import { logout as logoutRequest } from "../../api/authApi";
import { fetchAccount } from "../../api/accountApi";
import { fetchAreas } from "../../api/marketplaceApi";
import { fetchMyOrders } from "../../api/storeApi";
import { getLastSeenOrdersAt } from "../../lib/orderNotifications";
import { detectCountry } from "../../lib/detectCountry";
import { showToast } from "../../lib/toastStore";
import { isSessionEnded } from "../../lib/sessionExpiry";
import { openExternal, tapFeedback } from "../../lib/native";
import useBackButton from "../../hooks/useBackButton";
import {
  listWalletProviders,
  setStoredWalletId,
  getStoredWalletId,
  clearStoredWallet,
  WALLET_PROVIDERS,
} from "../../walletProviders";
import "./Navbar.scss";

const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [walletAddress, setWalletAddress] = useState(null);
  const [usdcBalance, setUsdcBalance] = useState(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [areasMenuOpen, setAreasMenuOpen] = useState(false);
  const areasMenuRef = useRef(null);
  // Drives the logout exit animation (see navAccountMenuOut in
  // Navbar.scss) -- true for the animation's duration, during which the
  // menu stays mounted showing "Logging out..." instead of vanishing
  // instantly the moment isAuthenticated flips.
  const [loggingOut, setLoggingOut] = useState(false);
  const products = useSelector((state) => state.cart.products);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const currentUser = useSelector(selectCurrentUser);
  const dispatch = useDispatch();

  // Refresh the cached account once per load.
  //
  // redux-persist stores whatever shape the user had at their last login,
  // so any field added to the API since then stays missing until they log
  // out and back in — which is how an account that had just been granted
  // admin still saw no admin links. Re-reading it here keeps the cached
  // identity current for this and anything added later.
  //
  // Failures are ignored on purpose: this is a refresh, not an auth
  // check, and logging someone out over a flaky request would be a much
  // worse outcome than a slightly stale menu.
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    fetchAccount()
      .then((user) => {
        if (!cancelled) dispatch(setCredentials({ user }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);
  const [areas, setAreas] = useState([]);
  const [countryCode, setCountryCode] = useState("ke");
  const [newOrdersCount, setNewOrdersCount] = useState(0);

  useEffect(() => {
    fetchAreas()
      .then(setAreas)
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    detectCountry().then((country) => {
      if (!cancelled) setCountryCode(country);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef(null);

  // Purple badge on the account icon: how many of this merchant's orders
  // are still PLACED and newer than the last time they opened Store
  // Setup's Orders tab (OrdersList.jsx clears this on load). Silently
  // yields 0 for a buyer account with no tenant payments key registered
  // (fetchMyOrders 403s) — this is a merchant-only nicety, not an error
  // worth surfacing here. Re-checked on route change too, so the badge
  // clears immediately on navigating back from Orders rather than
  // waiting out the poll interval.
  //
  // Polled only while the tab is visible, every 10 minutes, and not at all
  // once an account turns out not to be a merchant. Every check reaches
  // the database, and Neon only suspends its compute after 5 quiet
  // minutes: the old 60-second poll, from every signed-in tab (buyers'
  // included, background tabs included), kept the database awake whenever
  // anyone signed in had the site open anywhere. Coming back to the tab
  // re-checks straight away, so a merchant still sees new orders promptly.
  const notMerchantUserRef = useRef(null);
  useEffect(() => {
    if (!isAuthenticated) {
      setNewOrdersCount(0);
      return undefined;
    }

    const NEW_ORDERS_POLL_MS = 10 * 60 * 1000;
    let cancelled = false;
    const checkForNewOrders = () => {
      if (document.hidden || notMerchantUserRef.current === currentUser?.id)
        return;
      fetchMyOrders()
        .then(({ orders }) => {
          if (cancelled) return;
          const lastSeen = getLastSeenOrdersAt(currentUser?.id);
          const count = orders.filter(
            (o) =>
              o.status === "PLACED" &&
              new Date(o.createdAt).getTime() > lastSeen,
          ).length;
          setNewOrdersCount(count);
        })
        .catch((err) => {
          // 403: signed in, but no registered tenant — a buyer. Nothing to
          // badge for this account, so stop asking. An expired token is
          // also a 403, but that's an ended session (signed out by
          // lib/sessionExpiry.js), not a buyer: marking it here used to
          // keep the badge off for the rest of the visit, even after the
          // merchant signed back in.
          if (err?.response?.status === 403 && !isSessionEnded(err)) {
            notMerchantUserRef.current = currentUser?.id;
          }
        });
    };
    const onVisibilityChange = () => {
      if (!document.hidden) checkForNewOrders();
    };

    checkForNewOrders();
    const interval = setInterval(checkForNewOrders, NEW_ORDERS_POLL_MS);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [isAuthenticated, currentUser?.id, location.pathname]);

  // The cart panel hangs off the bottom of the navbar, whose height moves
  // with the status-bar inset on the native build and with the breakpoint.
  // Measured rather than recomputed from constants in two stylesheets.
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
    setAccountMenuOpen((prev) => !prev);
  };

  const closeMobileMenu = useCallback(() => setMenuOpen(false), []);

  // The navbar is sticky, so it needs to tell the user whether there is
  // page above it. Passive because this runs on every scroll frame and
  // never calls preventDefault.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Every navigation happens through a panel that is itself covering the
  // page, so nothing here should survive the route change that it caused.
  useEffect(() => {
    setMenuOpen(false);
    setAccountMenuOpen(false);
    setAreasMenuOpen(false);
    setOpen(false);
  }, [location.pathname]);

  // With the menu open the page behind it is inert (see .mobileMenuScrim),
  // but it will still scroll under the panel unless the body is pinned.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  // A dropdown that only closes by re-tapping its own trigger feels
  // stuck. Pointerdown rather than click so it also closes when the press
  // starts on something that will itself navigate away.
  useEffect(() => {
    if (!areasMenuOpen) return undefined;

    const onPointerDown = (event) => {
      if (!areasMenuRef.current?.contains(event.target))
        setAreasMenuOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setAreasMenuOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [areasMenuOpen]);

  // Android's back gesture dismisses whatever is on top before it
  // navigates. Registered innermost-last so the wallet picker, which can
  // be opened from inside the menu, wins over the menu itself.
  useBackButton(menuOpen, closeMobileMenu);
  useBackButton(
    open,
    useCallback(() => setOpen(false), []),
  );
  useBackButton(
    accountMenuOpen,
    useCallback(() => setAccountMenuOpen(false), []),
  );
  useBackButton(
    walletModalOpen,
    useCallback(() => setWalletModalOpen(false), []),
  );
  useBackButton(
    areasMenuOpen,
    useCallback(() => setAreasMenuOpen(false), []),
  );

  // Kept in sync with navAccountMenuOut's duration in Navbar.scss.
  const LOGOUT_ANIMATION_MS = 200;

  const handleLogout = () => {
    if (loggingOut) return; // already animating out — ignore a second click
    // Best-effort — clears the httpOnly auth cookie server-side. Even if
    // this fails (network blip), local state below still clears the UI.
    logoutRequest().catch(() => {});
    // Play the exit animation (menu still shows the logged-in content,
    // just fading/sliding out) before actually flipping auth state —
    // dispatching logout() first would swap the menu to its logged-out
    // content mid-animation instead of letting it close cleanly.
    setLoggingOut(true);
    setTimeout(() => {
      dispatch(logout());
      setAccountMenuOpen(false);
      closeMobileMenu();
      setLoggingOut(false);
    }, LOGOUT_ANIMATION_MS);
  };

  // Opens the wallet-selection modal instead of connecting straight to
  // Phantom. If the user is already connected, clicking disconnects.
  const handleWalletButtonClick = () => {
    closeMobileMenu();
    if (walletAddress) {
      disconnectWallet();
    } else {
      setWalletModalOpen(true);
    }
  };

  const connectWallet = async (walletId) => {
    const walletConfig = WALLET_PROVIDERS[walletId];
    const provider = walletConfig?.getProvider();

    if (!provider) {
      // Mobile browser (iOS Safari, an installed PWA, Android Chrome): the
      // wallet can't inject here at all, so an install page is the wrong
      // answer. Reopen this page inside the wallet's own browser, where it
      // does inject -- see phantomBrowseUrl() in walletProviders.js.
      const openInAppUrl = walletConfig?.openInAppUrl?.();
      if (openInAppUrl) {
        // A universal link either opens the app or, when it is not
        // installed, lands on the wallet's website -- and nothing tells
        // the page which happened. Said up front, that second outcome
        // reads as the answer to a question rather than a dead end.
        showToast(
          `Opening ${walletConfig.name}. Without the app installed you'll land on their site instead.`,
          "info",
          6000,
        );
        openExternal(openInAppUrl);
        return;
      }

      // MWA is the only provider with no downloadUrl (nothing for WRHSE to
      // link to -- connecting is what surfaces the OS's picker of the wallet
      // apps already on the phone), so a missing provider there means
      // something else went wrong.
      if (!walletConfig?.downloadUrl) {
        showToast("That wallet isn't available on this device", "error");
        return;
      }
      // openExternal, not window.open: inside the WebView a plain
      // window.open hands the wallet's install page to the system browser
      // and drops the user out of WRHSE entirely.
      openExternal(walletConfig.downloadUrl);
      return;
    }

    try {
      const response = await provider.connect();
      // Some providers (notably Solflare) don't reliably return
      // { publicKey } from the resolved connect() value — they set
      // provider.publicKey as a side-effect instead. Fall back to that.
      const publicKey = response?.publicKey ?? provider.publicKey;

      if (!publicKey) {
        throw new Error(`${walletId} connected but returned no publicKey`);
      }

      const address = publicKey.toString();

      setWalletAddress(address);
      setStoredWalletId(walletId);
      localStorage.setItem("walletAddress", address);

      getUsdcBalance(publicKey);
      setWalletModalOpen(false);
      tapFeedback();
    } catch (error) {
      console.error(error);
      // On the Android build this is the *only* signal the user gets. MWA
      // failures are routine and specific -- no wallet app installed, the
      // approval screen dismissed, an auth token the wallet has since
      // revoked -- and a console message alone leaves the picker sitting open
      // as if the tap did nothing at all.
      showToast(
        error?.message?.includes("wallet app")
          ? error.message
          : "Couldn't connect to that wallet. Please try again.",
        "error",
      );
    }
  };

  const disconnectWallet = async () => {
    const walletId = getStoredWalletId();
    const provider = walletId
      ? WALLET_PROVIDERS[walletId]?.getProvider()
      : null;

    try {
      if (provider?.disconnect) await provider.disconnect();
    } catch (error) {
      console.error(error);
    }

    clearStoredWallet();
    setWalletAddress(null);
    setUsdcBalance(null);
  };

  // USDC is WRHSE's primary currency (see the wallet button below) — HBX
  // is still a supported payment method at checkout (see Cart.jsx), just
  // not what's shown at a glance in the navbar.
  //
  // Takes a base58 address string OR an already-constructed PublicKey
  // (the wallet provider's own connect() response hands back the latter)
  // — accepting both means this can dynamically import @solana/web3.js
  // itself rather than requiring every caller to have already loaded it,
  // which is what keeps the whole package off the eager bundle every
  // other route pays for (see the Cart lazy-import above for the same
  // reasoning).
  const getUsdcBalance = async (addressOrPublicKey) => {
    try {
      const { Connection, PublicKey } = await import("@solana/web3.js");
      const owner =
        typeof addressOrPublicKey === "string"
          ? new PublicKey(addressOrPublicKey)
          : addressOrPublicKey;
      const connection = new Connection(import.meta.env.VITE_SOLANA_RPC);

      const accounts = await connection.getParsedTokenAccountsByOwner(owner, {
        mint: new PublicKey(import.meta.env.VITE_USDC_MINT_ADDRESS),
      });

      if (accounts.value.length > 0) {
        const balance =
          accounts.value[0].account.data.parsed.info.tokenAmount.uiAmount;

        setUsdcBalance(balance);
      } else {
        setUsdcBalance(0);
      }
    } catch (error) {
      console.error(error);
    }
  };

  // Auto-reconnect on mount if a wallet address was previously saved,
  // using whichever provider the user connected with last time.
  useEffect(() => {
    const savedAddress = localStorage.getItem("walletAddress");
    if (!savedAddress) return;

    const savedWalletId = getStoredWalletId();

    // MWA has no silent "only if already trusted" reconnect mode — unlike
    // Phantom/Solflare below, connect() always surfaces the OS wallet
    // picker, which would pop up on every single app launch if verified
    // live here the same way. Trust the cached address instead; Cart.jsx's
    // ensureConnected() does the real, live reconnect right before it's
    // actually needed (checkout), not on every page load.
    if (savedWalletId === "mwa") {
      setWalletAddress(savedAddress);
      getUsdcBalance(savedAddress);
      return;
    }

    const walletConfig = savedWalletId ? WALLET_PROVIDERS[savedWalletId] : null;
    const provider = walletConfig?.getProvider();

    if (provider) {
      provider
        .connect({ onlyIfTrusted: true })
        .then((response) => {
          const publicKey = response?.publicKey ?? provider.publicKey;
          if (!publicKey) return;

          const address = publicKey.toString();
          setWalletAddress(address);
          getUsdcBalance(publicKey);
        })
        .catch(() => {
          // Not trusted / not previously approved — ignore silently
        });
    }
  }, []);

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
          // Kept mounted for the slide transition, so it has to be taken
          // out of the tab order and off the screen reader while closed.
          inert={menuOpen ? undefined : ""}
        >
          {/* Grouped under headings and laid out two-up, rather than as one
              flat column of full-width rows. Flat, the menu was 578px tall
              signed out and would have run past the viewport signed in --
              and it grows with every area seeded. Two columns halves the
              row count without hiding anything behind an extra tap, which
              matters most for the areas: they are the primary navigation
              on this screen. */}
          <div className="mobileMenuGroup">
            <span className="mobileMenuLabel">Shop</span>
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
                    disabled={loggingOut}
                  >
                    {loggingOut ? "Logging out…" : "Log out"}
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
              {walletAddress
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
              Cart ({products.length})
            </button>
          </div>

          {/* Grouped with Contact rather than the area links above: both
              are about WRHSE itself, not somewhere to shop. */}
          <Link
            className="mobileMenuFootLink"
            to="/what-is-wrhse"
            onClick={closeMobileMenu}
          >
            What is WRHSE
          </Link>

          {/* Was an off-site link to habixgroup.top/contact, which dropped
              a buyer out of the app (into a Custom Tab on Android) just to
              ask about their own order. Now an in-app page that posts to
              /contact. */}
          <Link
            className="mobileMenuFootLink"
            to="/contact"
            onClick={closeMobileMenu}
          >
            Contact
          </Link>
        </div>
        <div className="left">
          <div className="item">
            <img
              src={`https://flagcdn.com/24x18/${countryCode}.png`}
              alt={countryCode.toUpperCase()}
            />
          </div>

          {/* The marketplace areas, behind one trigger rather than laid out
              as N links. The list is server-seeded (wrhseapi's
              scripts/seed-areas.js), so its width isn't something the row
              can budget for -- collapsing it to a single fixed-width
              control is what keeps the wordmark centred no matter how many
              areas exist. Wrapped in .item so the mobile rule that hides
              everything but the flag covers it for free; on phones the
              areas are already in the mobile menu. */}
          {areas.length > 0 && (
            <div className="item areasMenuWrapper" ref={areasMenuRef}>
              <button
                type="button"
                className={`areasMenuTrigger${areasMenuOpen ? " areasMenuTriggerOpen" : ""}`}
                onClick={() => setAreasMenuOpen((prev) => !prev)}
                aria-expanded={areasMenuOpen}
                aria-haspopup="true"
              >
                Shop
                <ExpandMoreIcon fontSize="small" className="areasMenuChevron" />
              </button>

              {areasMenuOpen && (
                <div className="areasMenu">
                  {areas.map((area) => {
                    const path = `/area/${area.slug}`;
                    const active = location.pathname === path;
                    return (
                      <Link
                        key={area.id}
                        to={path}
                        className={`areasMenuLink${active ? " areasMenuLinkActive" : ""}`}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setAreasMenuOpen(false)}
                      >
                        {area.name}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
        <div className="center">
          <div className="logoLockup">
            <Link className="link" to="/">
              WRHSE
            </Link>
            <span className="devnetBadge" title="Solana Devnet">
              DEVNET
            </span>
          </div>
        </div>
        <div className="right">
          <div className="item">
            <Link className="link" to="/what-is-wrhse">
              What is WRHSE
            </Link>
          </div>

          <div className="item">
            <Link className="link" to="/contact">
              Contact
            </Link>
          </div>

          <div className="icons">
            <button className="walletBtn" onClick={handleWalletButtonClick}>
              {walletAddress
                ? `${formatBalance(usdcBalance)} USDC`
                : "Connect Wallet"}
            </button>
            <div className="accountIconWrapper">
              <div
                className="accountIcon"
                onClick={handleAccountIconClick}
                title={isAuthenticated ? currentUser?.username : "Account"}
              >
                <PersonOutlineOutlinedIcon />
                {newOrdersCount > 0 && (
                  <span className="accountIconBadge">{newOrdersCount}</span>
                )}
              </div>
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
                        Store setup
                      </Link>
                      <button
                        className="accountMenuLogout"
                        onClick={handleLogout}
                        disabled={loggingOut}
                      >
                        {loggingOut ? "Logging out…" : "Log out"}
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
            <button
              type="button"
              className="cartIcon"
              onClick={() => setOpen((prev) => !prev)}
              aria-label={`Cart (${products.length} items)`}
            >
              <ShoppingCartOutlinedIcon />
              <span>{products.length}</span>
            </button>
          </div>
          <button
            type="button"
            className="hamburger"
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

      {walletModalOpen && (
        <div
          className="walletModalOverlay"
          onClick={() => setWalletModalOpen(false)}
        >
          <div className="walletModal" onClick={(e) => e.stopPropagation()}>
            <div className="walletModalHeader">
              <span>Connect a wallet</span>
              <button
                className="walletModalClose"
                onClick={() => setWalletModalOpen(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="walletModalList">
              {listWalletProviders().map((w) => (
                <button
                  key={w.id}
                  className="walletModalOption"
                  onClick={() => connectWallet(w.id)}
                >
                  <img src={w.icon} alt={w.name} className="walletIcon" />
                  <span>{w.name}</span>
                  <span
                    className={`walletStatus ${w.installed ? "installed" : ""}`}
                  >
                    {w.installed
                      ? "Detected"
                      : w.canOpenInApp
                        ? `Open in ${w.name}`
                        : "Install"}
                    {/* The one requirement this path has, said before the
                        tap rather than discovered afterwards: the link
                        opens the wallet's app, and there is no way for a
                        page to know whether it is there. */}
                    {w.canOpenInApp && (
                      <span className="walletStatusHint">needs the app</span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Navbar;
