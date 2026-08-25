import React, { useState, useEffect } from "react";
import { Connection, PublicKey } from "@solana/web3.js";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import SearchIcon from "@mui/icons-material/Search";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import FavoriteBorderOutlinedIcon from "@mui/icons-material/FavoriteBorderOutlined";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import { Link } from "react-router-dom";
import Cart from "../Cart/Cart";
import { useSelector, useDispatch } from "react-redux";
import { selectIsAuthenticated, selectCurrentUser, logout } from "../../redux/authSlice";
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
  const [hbxBalance, setHbxBalance] = useState(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const products = useSelector((state) => state.cart.products);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const currentUser = useSelector(selectCurrentUser);
  const dispatch = useDispatch();

  const handleAccountIconClick = () => {
    setAccountMenuOpen((prev) => !prev);
  };

  const handleLogout = () => {
    dispatch(logout());
    setAccountMenuOpen(false);
  };

  // TODO: move this to an env var (e.g. import.meta.env.VITE_HBX_MINT_ADDRESS)

  // TODO: move the Helius RPC URL + API key to an env var so it isn't hardcoded client-side

  // Opens the wallet-selection modal instead of connecting straight to
  // Phantom. If the user is already connected, clicking disconnects.
  const handleWalletButtonClick = () => {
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
      window.open(walletConfig.downloadUrl, "_blank", "noopener,noreferrer");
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

      getHBXBalance(publicKey);
      setWalletModalOpen(false);
    } catch (error) {
      console.log(error);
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
      console.log(error);
    }

    clearStoredWallet();
    setWalletAddress(null);
    setHbxBalance(null);
  };

  const getHBXBalance = async (publicKey) => {
    try {
      const connection = new Connection(import.meta.env.VITE_SOLANA_RPC);

      const accounts = await connection.getParsedTokenAccountsByOwner(
        publicKey,
        {
          mint: new PublicKey(import.meta.env.VITE_HBX_MINT_ADDRESS),
        },
      );

      if (accounts.value.length > 0) {
        const balance =
          accounts.value[0].account.data.parsed.info.tokenAmount.uiAmount;

        setHbxBalance(balance);
      } else {
        setHbxBalance(0);
      }
    } catch (error) {
      console.log(error);
    }
  };

  // Auto-reconnect on mount if a wallet address was previously saved,
  // using whichever provider the user connected with last time.
  useEffect(() => {
    const savedAddress = localStorage.getItem("walletAddress");
    const savedWalletId = getStoredWalletId();
    const walletConfig = savedWalletId ? WALLET_PROVIDERS[savedWalletId] : null;
    const provider = walletConfig?.getProvider();

    if (savedAddress && provider) {
      provider
        .connect({ onlyIfTrusted: true })
        .then((response) => {
          const publicKey = response?.publicKey ?? provider.publicKey;
          if (!publicKey) return;

          const address = publicKey.toString();
          setWalletAddress(address);
          getHBXBalance(publicKey);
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
    <div className="navbar">
      <div className="wrapper">
        <div className={`mobileMenu ${menuOpen ? "active" : ""}`}>
          <Link className="link" to="/products/9">
            Women
          </Link>
          <Link className="link" to="/products/10">
            Men
          </Link>
          <Link className="link" to="/products/7">
            Accessories
          </Link>

          <Link className="link" to="https://habixgroup.top/giveaway.pdf">
            Giveaway
          </Link>
          <a
            className="link"
            href="https://habixgroup.top/contact"
            target="_blank"
            rel="noopener noreferrer"
          >
            Contact
          </a>
        </div>
        <div className="left">
          <div className="item">
            <img src="/img/ken.png" alt="" />
          </div>

          <div className="item">
            <Link className="link" to="/products/9">
              Women
            </Link>
          </div>
          <div className="item">
            <Link className="link" to="/products/10">
              Men
            </Link>
          </div>
          <div className="item">
            <Link className="link" to="/products/7">
              Accessories
            </Link>
          </div>
        </div>
        <div className="center">
          <Link className="link" to="/">
            WRHSE
          </Link>
        </div>
        <div className="right">
          <div className="item">
            <Link className="link" to="https://habixgroup.top/giveaway.pdf">
              Giveaway
            </Link>
          </div>

          <div className="item">
            <a
              className="link"
              href="https://habixgroup.top/contact"
              target="_blank"
              rel="noopener noreferrer"
            >
              Contact
            </a>
          </div>

          <div className="icons">
            <button className="walletBtn" onClick={handleWalletButtonClick}>
              {walletAddress
                ? `${formatBalance(hbxBalance)} $HBX`
                : "Connect Wallet"}
            </button>
            <div className="accountIconWrapper">
              <div
                className="accountIcon"
                onClick={handleAccountIconClick}
                title={isAuthenticated ? currentUser?.username : "Account"}
              >
                <PersonOutlineOutlinedIcon />
              </div>
              {accountMenuOpen && (
                <div className="accountMenu">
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
                      <button className="accountMenuLogout" onClick={handleLogout}>
                        Log out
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
            <div className="cartIcon" onClick={() => setOpen(!open)}>
              <ShoppingCartOutlinedIcon />
              <span>{products.length}</span>
            </div>
          </div>
          <div className="hamburger" onClick={() => setMenuOpen(!menuOpen)}>
            ☰
          </div>
        </div>
      </div>
      {open && <Cart />}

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
                    {w.installed ? "Detected" : "Install"}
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
 