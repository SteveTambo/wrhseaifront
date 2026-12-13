// walletProviders: the mobile "Open in <wallet>" fallback.
//
// No mobile browser injects a wallet -- not iOS Safari, not an installed
// PWA, not Android Chrome -- so on mobile the picker must offer to reopen
// the page inside the wallet's own in-app browser rather than an install
// page. These pin when that offer appears and what URL it produces.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("./lib/mwaBridge", () => ({
  isMwaAvailable: vi.fn(() => false),
  getMwaProvider: vi.fn(() => null),
}));

import { getMwaProvider, isMwaAvailable } from "./lib/mwaBridge";
import {
  getStoredWalletName,
  isMobileDevice,
  isMobileBrowser,
  metamaskBrowseUrl,
  phantomBrowseUrl,
  solflareBrowseUrl,
  listWalletProviders,
  setStoredWalletId,
  clearStoredWallet,
  WALLET_PROVIDERS,
  type WalletId,
} from "./walletProviders";
import { WALLET_PROVIDER_CHANGED_EVENT } from "./lib/walletBalanceEvents";

// What the wallet extensions inject; the tests set and clear these directly.
const injected = window as unknown as {
  phantom?: unknown;
  solana?: unknown;
  solflare?: unknown;
};

const UA = {
  iphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  android:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36",
  desktop:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
  // iPadOS 13+ presents itself as desktop Safari on a Mac.
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
};

const PAGE = "https://www.wrhse.top/product/42?x=1";
const ENC_PAGE = "https%3A%2F%2Fwww.wrhse.top%2Fproduct%2F42%3Fx%3D1";
const ENC_ORIGIN = "https%3A%2F%2Fwww.wrhse.top";

// Own properties shadow jsdom's prototype getters; deleting them restores
// the originals.
function setDevice({
  userAgent,
  platform = "Win32",
  maxTouchPoints = 0,
}: {
  userAgent: string;
  platform?: string;
  maxTouchPoints?: number;
}) {
  Object.defineProperty(navigator, "userAgent", {
    value: userAgent,
    configurable: true,
  });
  Object.defineProperty(navigator, "platform", {
    value: platform,
    configurable: true,
  });
  Object.defineProperty(navigator, "maxTouchPoints", {
    value: maxTouchPoints,
    configurable: true,
  });
}

const iphone = () =>
  setDevice({ userAgent: UA.iphone, platform: "iPhone", maxTouchPoints: 5 });
const row = (id: WalletId) => listWalletProviders().find((w) => w.id === id);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(isMwaAvailable).mockReturnValue(false);
  delete injected.phantom;
  delete injected.solana;
  delete injected.solflare;
});

afterEach(() => {
  Reflect.deleteProperty(navigator, "userAgent");
  Reflect.deleteProperty(navigator, "platform");
  Reflect.deleteProperty(navigator, "maxTouchPoints");
  delete injected.phantom;
  delete injected.solana;
  delete injected.solflare;
});

describe("browse URLs", () => {
  it("Phantom: URL-encodes the page and passes its origin as ref", () => {
    expect(phantomBrowseUrl(PAGE)).toBe(
      `https://phantom.app/ul/browse/${ENC_PAGE}?ref=${ENC_ORIGIN}`,
    );
  });

  it("Solflare: same encoding, under Solflare's /ul/v1/ path", () => {
    expect(solflareBrowseUrl(PAGE)).toBe(
      `https://solflare.com/ul/v1/browse/${ENC_PAGE}?ref=${ENC_ORIGIN}`,
    );
  });

  it("MetaMask: opens the matching route and preserves its query and hash", () => {
    expect(metamaskBrowseUrl("https://www.wrhse.top/cart?cart=abc#pay")).toBe(
      "https://metamask.app.link/dapp/https://www.wrhse.top/cart?cart=abc#pay",
    );
  });

  it("both default to the current page", () => {
    const enc = encodeURIComponent(window.location.href);
    expect(phantomBrowseUrl()).toContain(enc);
    expect(solflareBrowseUrl()).toContain(enc);
  });
});

describe("isMobileBrowser", () => {
  it("is true on iPhone", () => {
    iphone();
    expect(isMobileDevice()).toBe(true);
    expect(isMobileBrowser()).toBe(true);
  });

  it("is true on Android Chrome", () => {
    setDevice({
      userAgent: UA.android,
      platform: "Linux armv8l",
      maxTouchPoints: 5,
    });
    expect(isMobileDevice()).toBe(true);
    expect(isMobileBrowser()).toBe(true);
  });

  it("is true on an iPad presenting a desktop Mac user agent", () => {
    setDevice({ userAgent: UA.mac, platform: "MacIntel", maxTouchPoints: 5 });
    expect(isMobileDevice()).toBe(true);
    expect(isMobileBrowser()).toBe(true);
  });

  it("is false on a real Mac (no touch)", () => {
    setDevice({ userAgent: UA.mac, platform: "MacIntel", maxTouchPoints: 0 });
    expect(isMobileBrowser()).toBe(false);
  });

  it("is false on desktop", () => {
    setDevice({ userAgent: UA.desktop });
    expect(isMobileBrowser()).toBe(false);
  });

  it("is false in the native Android build, which uses MWA instead", () => {
    setDevice({
      userAgent: UA.android,
      platform: "Linux armv8l",
      maxTouchPoints: 5,
    });
    vi.mocked(isMwaAvailable).mockReturnValue(true);
    expect(isMobileDevice()).toBe(true);
    expect(isMobileBrowser()).toBe(false);
  });
});

describe("listWalletProviders on mobile", () => {
  it("offers to open Phantom when it isn't injected (iOS PWA / Safari)", () => {
    iphone();
    expect(row("phantom")).toMatchObject({
      installed: false,
      canOpenInApp: true,
    });
    expect(WALLET_PROVIDERS.phantom.openInAppUrl?.()).toMatch(
      /^https:\/\/phantom\.app\/ul\/browse\//,
    );
  });

  it("offers to open Solflare when it isn't injected", () => {
    iphone();
    expect(row("solflare")).toMatchObject({
      installed: false,
      canOpenInApp: true,
    });
    expect(WALLET_PROVIDERS.solflare.openInAppUrl?.()).toMatch(
      /^https:\/\/solflare\.com\/ul\/v1\/browse\//,
    );
  });

  it("uses Phantom's injected provider normally once inside Phantom's browser", () => {
    iphone();
    injected.phantom = { solana: { isPhantom: true } };
    expect(row("phantom")).toMatchObject({
      installed: true,
      canOpenInApp: false,
    });
  });

  it("uses Solflare's injected provider normally once inside Solflare's browser", () => {
    iphone();
    injected.solflare = { isSolflare: true };
    expect(row("solflare")).toMatchObject({
      installed: true,
      canOpenInApp: false,
    });
  });

  it("reopens the page it is given, so the cart can travel with it", () => {
    iphone();
    const page = "https://www.wrhse.top/cart?cart=abc";
    for (const id of ["phantom", "solflare"] as const) {
      const url = WALLET_PROVIDERS[id].openInAppUrl?.(page);
      expect(url).toContain(encodeURIComponent(page));
    }
  });

  it("still offers the other wallet while inside one wallet's browser", () => {
    iphone();
    injected.phantom = { solana: { isPhantom: true } };
    expect(row("solflare")).toMatchObject({
      installed: false,
      canOpenInApp: true,
    });
  });
});

describe("listWalletProviders on desktop", () => {
  it("keeps the install path for both when the extensions are missing", () => {
    setDevice({ userAgent: UA.desktop });
    for (const id of ["phantom", "solflare"] as const) {
      expect(row(id)).toMatchObject({ installed: false, canOpenInApp: false });
      expect(WALLET_PROVIDERS[id].openInAppUrl?.()).toBeNull();
    }
  });
});

describe("listWalletProviders with MWA", () => {
  it("uses the native wallet option instead of injected wallets", () => {
    vi.mocked(isMwaAvailable).mockReturnValue(true);

    expect(listWalletProviders()).toMatchObject([
      {
        id: "mwa",
        installed: false,
        canOpenInApp: false,
      },
    ]);
    expect(getMwaProvider).toHaveBeenCalledOnce();
  });
});

describe("getStoredWalletName", () => {
  afterEach(() => {
    localStorage.removeItem("walletProviderId");
  });

  it("resolves supported ids and ignores unknown or missing ids", () => {
    setStoredWalletId("phantom");
    expect(getStoredWalletName()).toBe("Phantom");

    setStoredWalletId("unknown");
    expect(getStoredWalletName()).toBeNull();

    localStorage.removeItem("walletProviderId");
    expect(getStoredWalletName()).toBeNull();
  });
});

describe("wallet provider selection events", () => {
  it("notifies connected views when the selected wallet changes", () => {
    const listener = vi.fn();
    window.addEventListener(WALLET_PROVIDER_CHANGED_EVENT, listener);

    setStoredWalletId("phantom");
    clearStoredWallet();

    window.removeEventListener(WALLET_PROVIDER_CHANGED_EVENT, listener);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
