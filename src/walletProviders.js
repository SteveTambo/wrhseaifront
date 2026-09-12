// walletProviders.js
//
// Central registry for supported Solana wallet providers. Navbar.jsx
// (connect/disconnect), Cart.jsx (transaction signing), and the mount-time
// reconnect effect all import from here so there's a single source of
// truth for "which wallet is the user currently using."
//
// To add another injected-provider wallet later (Backpack, Glow, etc.),
// add an entry here — no changes needed elsewhere.

import { isMwaAvailable, getMwaProvider } from "./lib/mwaBridge";

export const WALLET_PROVIDERS = {
  phantom: {
    id: "phantom",
    name: "Phantom",
    icon: "/img/phantom.png",
    downloadUrl: "https://phantom.app/",
    // Phantom injects at window.phantom.solana (preferred) and also
    // aliases window.solana when it's the only Solana wallet installed.
    // This only ever exists in a real browser — never inside the native
    // Android WebView — so it's naturally a no-op there.
    getProvider: () => {
      if (typeof window === "undefined") return null;
      if (window?.phantom?.solana?.isPhantom) return window.phantom.solana;
      if (window?.solana?.isPhantom) return window.solana;
      return null;
    },
  },
  solflare: {
    id: "solflare",
    name: "Solflare",
    icon: "/img/solflare.png",
    downloadUrl: "https://solflare.com/",
    // Solflare injects at window.solflare. Same story as Phantom above.
    getProvider: () => {
      if (typeof window === "undefined") return null;
      if (window?.solflare?.isSolflare) return window.solflare;
      return null;
    },
  },
  mwa: {
    id: "mwa",
    name: "Mobile Wallet",
    icon: "/img/phantom.png",
    // Nothing to download/redirect to — connecting is what surfaces the
    // OS's installed-wallet picker (Phantom, Solflare, etc. on-device).
    downloadUrl: null,
    // Only ever "available" on the native Android build — see mwaBridge.js.
    getProvider: () => (isMwaAvailable() ? getMwaProvider() : null),
  },
};

// Returns [{ ...providerConfig, installed: boolean }] for every wallet
// registered for the CURRENT platform. The native Android build exposes
// only MWA (there's no injected-extension equivalent inside a Capacitor
// WebView); everywhere else exposes the desktop-style injected providers.
export function listWalletProviders() {
  const ids = isMwaAvailable() ? ["mwa"] : ["phantom", "solflare"];
  return ids.map((id) => {
    const w = WALLET_PROVIDERS[id];
    return { ...w, installed: !!w.getProvider() };
  });
}

// Persist which wallet the user picked, so a page refresh (or Cart.jsx,
// in a different component) knows which injected provider to talk to.
export function setStoredWalletId(id) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem("walletProviderId", id);
}

export function getStoredWalletId() {
  if (typeof localStorage === "undefined") return null;
  return localStorage.getItem("walletProviderId");
}

export function clearStoredWallet() {
  if (typeof localStorage === "undefined") return;
  localStorage.removeItem("walletProviderId");
  localStorage.removeItem("walletAddress");
}


// The function Cart.jsx (and Navbar's reconnect-on-mount) should call
// instead of reading window.solana directly. Returns null if no
// previously-connected provider is available/installed.
export function getActiveProvider() {
  const id = getStoredWalletId();
  if (!id || !WALLET_PROVIDERS[id]) return null;
  return WALLET_PROVIDERS[id].getProvider();
}

// The ONLY place a wallet-connect prompt should ever be triggered on behalf
// of the user rather than in direct response to them tapping "Connect
// Wallet" — i.e. right before an action (checkout) that actually requires a
// signature. Returns the live provider with a matching publicKey, or throws
// if the user needs to pick a wallet from scratch.
//
// Note: provider.connect() is NOT silent for every provider. Browser
// extensions (Phantom/Solflare) respect { onlyIfTrusted: true } and fail
// quietly if not previously approved. The native Mobile Wallet Adapter
// (mwa) has no silent mode at all — calling connect() always surfaces the
// OS wallet picker/approval screen. That's fine here, because this helper
// is only called at the moment a wallet is actually needed (checkout), not
// on every page load — see Navbar.jsx's mount-time reconnect effect, which
// deliberately does NOT call this for mwa for exactly that reason.
export async function ensureConnected(walletId, expectedAddress) {
  const walletConfig = WALLET_PROVIDERS[walletId];
  const provider = walletConfig?.getProvider();
  if (!provider) {
    throw new Error("wallet_not_installed");
  }

  if (
    provider.publicKey &&
    provider.publicKey.toString() === expectedAddress
  ) {
    return provider;
  }

  const response = await provider.connect();
  const publicKey = response?.publicKey ?? provider.publicKey;
  if (!publicKey) {
    throw new Error("wallet_connect_failed");
  }

  if (publicKey.toString() !== expectedAddress) {
    throw new Error("wallet_account_mismatch");
  }

  return provider;
}
