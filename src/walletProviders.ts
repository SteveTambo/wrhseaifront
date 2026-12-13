// Registry of supported Solana wallets, shared by Navbar, Cart and the
// reconnect-on-load logic. Add injected wallets (Backpack, Glow...) here.

import type {
  PublicKey,
  Transaction,
  VersionedTransaction,
} from "@solana/web3.js";
import i18n from "./i18n";
import { isMwaAvailable, getMwaProvider } from "./lib/mwaBridge";
import { localStore, sessionStore } from "./lib/safeStorage";
import { requestWalletProviderChanged } from "./lib/walletBalanceEvents";

/** The shape shared by the injected wallets (Phantom, Solflare) and the MWA bridge. */
export interface WalletProvider {
  publicKey: PublicKey | null;
  isPhantom?: boolean;
  isSolflare?: boolean;
  connect(options?: {
    onlyIfTrusted?: boolean;
  }): Promise<{ publicKey?: PublicKey } | undefined | void>;
  disconnect(): Promise<void>;
  signTransaction<T extends Transaction | VersionedTransaction>(
    transaction: T,
  ): Promise<T>;
  /** Event API of the injected wallets; the MWA bridge has none. */
  on?(event: string, handler: (...args: never[]) => void): void;
  off?(event: string, handler: (...args: never[]) => void): void;
  removeListener?(event: string, handler: (...args: never[]) => void): void;
}

export type WalletId = "phantom" | "solflare" | "mwa";

export interface WalletConfig {
  id: WalletId;
  name: string;
  icon: string;
  downloadUrl: string | null;
  getProvider: () => WalletProvider | null;
  openInAppUrl?: (href?: string) => string | null;
}

// Wallet extensions inject themselves on window.
interface InjectedWindow {
  phantom?: { solana?: WalletProvider };
  solana?: WalletProvider;
  solflare?: WalletProvider;
}
const injected = (): InjectedWindow => window as unknown as InjectedWindow;

// Phone or tablet, including an installed PWA or native app.
export function isMobileDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod|Android/i.test(ua)) return true;
  // iPadOS 13+ reports a desktop Mac user agent; touch support gives it away.
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

// Solana mobile browsers use wallet deep links; the Android app uses MWA.
export function isMobileBrowser() {
  return !isMwaAvailable() && isMobileDevice();
}

// Opens this page in MetaMask's in-app browser, retaining its route and query.
// The dapp segment requires the full URL, including the scheme; omitting it
// makes MetaMask open an ordinary browser without an injected provider.
export function metamaskBrowseUrl(href = window.location.href) {
  const url = new URL(href);
  return `https://metamask.app.link/dapp/${url.href}`;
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

export const WALLET_PROVIDERS: Record<WalletId, WalletConfig> = {
  phantom: {
    id: "phantom",
    name: "Phantom",
    icon: "/img/phantom.png",
    downloadUrl: "https://phantom.app/",
    // window.phantom.solana, or window.solana when Phantom is the only
    // wallet. Never present in the Android WebView.
    getProvider: () => {
      if (typeof window === "undefined") return null;
      if (injected().phantom?.solana?.isPhantom)
        return injected().phantom!.solana!;
      if (injected().solana?.isPhantom) return injected().solana!;
      return null;
    },
    // On mobile browsers, reopen this page inside Phantom rather than linking
    // to a download. `href` defaults to the current page; useWalletConnection
    // passes one carrying the cart (lib/cartHandoff.js).
    openInAppUrl: (href?: string) =>
      isMobileBrowser() ? phantomBrowseUrl(href) : null,
  },
  solflare: {
    id: "solflare",
    name: "Solflare",
    icon: "/img/solflare.png",
    downloadUrl: "https://solflare.com/",
    // Solflare injects at window.solflare. Same story as Phantom above.
    getProvider: () => {
      if (typeof window === "undefined") return null;
      if (injected().solflare?.isSolflare) return injected().solflare!;
      return null;
    },
    // Same reasoning as Phantom's openInAppUrl above.
    openInAppUrl: (href?: string) =>
      isMobileBrowser() ? solflareBrowseUrl(href) : null,
  },
  mwa: {
    id: "mwa",
    name: "Mobile Wallet",
    icon: "/img/phantom.png",
    // Connecting opens the OS wallet picker.
    downloadUrl: null,
    // Only available in the Android app (mwaBridge.js).
    getProvider: () =>
      isMwaAvailable() ? (getMwaProvider() as WalletProvider) : null,
  },
};

// Wallets for the current platform with an `installed` flag. The Android
// app only offers MWA; everywhere else gets injected wallets.
export function listWalletProviders() {
  const ids: WalletId[] = isMwaAvailable() ? ["mwa"] : ["phantom", "solflare"];
  return ids.map((id) => {
    const w = WALLET_PROVIDERS[id];
    const installed = !!w.getProvider();
    // Not needed inside Phantom's browser, where the provider is present.
    const canOpenInApp = !installed && !!w.openInAppUrl?.();
    return { ...w, installed, canOpenInApp };
  });
}

// Remember the chosen wallet across reloads and components.
export function setStoredWalletId(id: string) {
  localStore.set("walletProviderId", id);
  requestWalletProviderChanged();
}

export function getStoredWalletId(): string | null {
  return localStore.get("walletProviderId") as string | null;
}

export function getStoredWalletName(): string | null {
  const id = getStoredWalletId();
  return id ? (WALLET_PROVIDERS[id as WalletId]?.name ?? null) : null;
}

// The address ties a person to an on-chain identity, so it is kept for the
// tab only. The provider id (above) is enough to reconnect an extension
// wallet silently in a new session. The one exception is the Android mobile
// wallet adapter, which cannot reconnect without a saved address and whose
// WebView loses sessionStorage between launches.
export function saveWalletAddress(address: string) {
  sessionStore.set("walletAddress", address);
  if (getStoredWalletId() === "mwa") localStore.set("walletAddress", address);
  else localStore.remove("walletAddress");
}

export function readSavedWalletAddress(): string | null {
  const tabAddress = sessionStore.get("walletAddress") as string | null;
  if (tabAddress) return tabAddress;
  if (getStoredWalletId() === "mwa")
    return localStore.get("walletAddress") as string | null;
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
  requestWalletProviderChanged();
}

// Use this instead of window.solana. null if the saved wallet isn't
// available.
export function getActiveProvider() {
  const id = getStoredWalletId() as WalletId | null;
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
export async function ensureConnected(
  walletId: string,
  expectedAddress: string,
) {
  // Callers pass whatever was stored; an unknown id falls through to the throw.
  const walletConfig = WALLET_PROVIDERS[walletId as WalletId] as
    WalletConfig | undefined;
  const provider = walletConfig?.getProvider();
  if (!provider) {
    throw new Error(i18n.t("ui.walletProviders.walletNotInstalled"));
  }

  if (provider.publicKey && provider.publicKey.toString() === expectedAddress) {
    return provider;
  }

  const response = await provider.connect();
  const publicKey = response?.publicKey ?? provider.publicKey;
  if (!publicKey) {
    throw new Error(i18n.t("ui.walletProviders.walletConnectFailed"));
  }

  if (publicKey.toString() !== expectedAddress) {
    throw new Error(i18n.t("ui.walletProviders.walletAccountMismatch"));
  }

  return provider;
}
