// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// Registry of supported Solana wallets, shared by Navbar, Cart and the
// reconnect-on-load logic. Add injected wallets (Backpack, Glow...) here.

import { isMwaAvailable, getMwaProvider } from "./lib/mwaBridge";
import { localStore, sessionStore } from "./lib/safeStorage";

// Phone or tablet browser, including an installed PWA, but not the
// Android app (which uses MWA). Mobile browsers never have an injected
// wallet except inside the wallet's own in-app browser.
export function isMobileBrowser() {
  if (typeof navigator === "undefined") return false;
  if (isMwaAvailable()) return false;
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod|Android/i.test(ua)) return true;
  // iPadOS 13+ reports a desktop Mac user agent; touch support gives it away.
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

// Opens `href` in Phantom's in-app browser, where window.phantom.solana is
// available. Used instead of the connect deeplink, whose redirect lands in
// Safari on iOS and loses the PWA's session. Both parts must be URL-encoded.
export function phantomBrowseUrl(href = window.location.href) {
  const { origin } = new URL(href);
  return `https://phantom.app/ul/browse/${encodeURIComponent(href)}?ref=${encodeURIComponent(origin)}`;
}

// Solflare's equivalent. Its path has an extra /v1/ segment.
export function solflareBrowseUrl(href = window.location.href) {
  const { origin } = new URL(href);
  return `https://solflare.com/ul/v1/browse/${encodeURIComponent(href)}?ref=${encodeURIComponent(origin)}`;
}

export const WALLET_PROVIDERS = {
  phantom: {
    id: "phantom",
    name: "Phantom",
    icon: "/img/phantom.png",
    downloadUrl: "https://phantom.app/",
    // window.phantom.solana, or window.solana when Phantom is the only
    // wallet. Never present in the Android WebView.
    getProvider: () => {
      if (typeof window === "undefined") return null;
      if (window?.phantom?.solana?.isPhantom) return window.phantom.solana;
      if (window?.solana?.isPhantom) return window.solana;
      return null;
    },
    // On mobile browsers, reopen this page inside Phantom rather than linking
    // to a download. `href` defaults to the current page; useWalletConnection
    // passes one carrying the cart (lib/cartHandoff.js).
    openInAppUrl: (href) => (isMobileBrowser() ? phantomBrowseUrl(href) : null),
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
    // Same reasoning as Phantom's openInAppUrl above.
    openInAppUrl: (href) =>
      isMobileBrowser() ? solflareBrowseUrl(href) : null,
  },
  mwa: {
    id: "mwa",
    name: "Mobile Wallet",
    icon: "/img/phantom.png",
    // Connecting opens the OS wallet picker.
    downloadUrl: null,
    // Only available in the Android app (mwaBridge.js).
    getProvider: () => (isMwaAvailable() ? getMwaProvider() : null),
  },
};

// Wallets for the current platform with an `installed` flag. The Android
// app only offers MWA; everywhere else gets injected wallets.
export function listWalletProviders() {
  const ids = isMwaAvailable() ? ["mwa"] : ["phantom", "solflare"];
  return ids.map((id) => {
    const w = WALLET_PROVIDERS[id];
    const installed = !!w.getProvider();
    // Not needed inside Phantom's browser, where the provider is present.
    const canOpenInApp = !installed && !!w.openInAppUrl?.();
    return { ...w, installed, canOpenInApp };
  });
}

// Remember the chosen wallet across reloads and components.
export function setStoredWalletId(id) {
  localStore.set("walletProviderId", id);
}

export function getStoredWalletId() {
  return localStore.get("walletProviderId");
}

// The address ties a person to an on-chain identity, so it is kept for the
// tab only. The provider id (above) is enough to reconnect an extension
// wallet silently in a new session. The one exception is the Android mobile
// wallet adapter, which cannot reconnect without a saved address and whose
// WebView loses sessionStorage between launches.
export function saveWalletAddress(address) {
  sessionStore.set("walletAddress", address);
  if (getStoredWalletId() === "mwa") localStore.set("walletAddress", address);
  else localStore.remove("walletAddress");
}

export function readSavedWalletAddress() {
  const tabAddress = sessionStore.get("walletAddress");
  if (tabAddress) return tabAddress;
  if (getStoredWalletId() === "mwa") return localStore.get("walletAddress");
  // Saved by an earlier version: drop it rather than keep it around.
  localStore.remove("walletAddress");
  return null;
}

export function clearSavedWalletAddress() {
  localStore.remove("walletAddress");
  sessionStore.remove("walletAddress");
}

export function clearStoredWallet() {
  localStore.remove("walletProviderId");
  localStore.remove("walletAddress");
  sessionStore.remove("walletAddress");
}

// Use this instead of window.solana. null if the saved wallet isn't
// available.
export function getActiveProvider() {
  const id = getStoredWalletId();
  if (!id || !WALLET_PROVIDERS[id]) return null;
  return WALLET_PROVIDERS[id].getProvider();
}

// Connect right before an action that needs a signature (checkout).
// Returns the provider for the expected address, or throws if the user
// has to pick a wallet.
//
// Extensions honour { onlyIfTrusted: true } and stay silent, but MWA
// always shows the wallet picker. That's why this runs at checkout and
// Navbar's reconnect-on-load skips MWA.
export async function ensureConnected(walletId, expectedAddress) {
  const walletConfig = WALLET_PROVIDERS[walletId];
  const provider = walletConfig?.getProvider();
  if (!provider) {
    throw new Error("wallet_not_installed");
  }

  if (provider.publicKey && provider.publicKey.toString() === expectedAddress) {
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
