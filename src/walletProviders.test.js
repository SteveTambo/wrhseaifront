// walletProviders: the mobile "Open in Phantom" fallback.
//
// No mobile browser injects window.phantom -- not iOS Safari, not an
// installed PWA, not Android Chrome -- so on mobile the picker must offer to
// reopen the page inside Phantom's in-app browser rather than an install
// page. These pin when that offer appears and what URL it produces.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("./lib/mwaBridge", () => ({
  isMwaAvailable: vi.fn(() => false),
  getMwaProvider: vi.fn(() => null),
}));

import { isMwaAvailable } from "./lib/mwaBridge";
import {
  isMobileBrowser,
  phantomBrowseUrl,
  listWalletProviders,
  WALLET_PROVIDERS,
} from "./walletProviders";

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

// Own properties shadow jsdom's prototype getters; deleting them restores
// the originals.
function setDevice({ userAgent, platform = "Win32", maxTouchPoints = 0 }) {
  Object.defineProperty(navigator, "userAgent", { value: userAgent, configurable: true });
  Object.defineProperty(navigator, "platform", { value: platform, configurable: true });
  Object.defineProperty(navigator, "maxTouchPoints", { value: maxTouchPoints, configurable: true });
}

beforeEach(() => {
  isMwaAvailable.mockReturnValue(false);
  delete window.phantom;
  delete window.solana;
});

afterEach(() => {
  delete navigator.userAgent;
  delete navigator.platform;
  delete navigator.maxTouchPoints;
  delete window.phantom;
  delete window.solana;
});

describe("phantomBrowseUrl", () => {
  it("URL-encodes the page and passes its origin as ref", () => {
    expect(phantomBrowseUrl("https://www.wrhse.top/product/42?x=1")).toBe(
      "https://phantom.app/ul/browse/https%3A%2F%2Fwww.wrhse.top%2Fproduct%2F42%3Fx%3D1" +
        "?ref=https%3A%2F%2Fwww.wrhse.top",
    );
  });

  it("defaults to the current page", () => {
    expect(phantomBrowseUrl()).toContain(encodeURIComponent(window.location.href));
  });
});

describe("isMobileBrowser", () => {
  it("is true on iPhone", () => {
    setDevice({ userAgent: UA.iphone, platform: "iPhone", maxTouchPoints: 5 });
    expect(isMobileBrowser()).toBe(true);
  });

  it("is true on Android Chrome", () => {
    setDevice({ userAgent: UA.android, platform: "Linux armv8l", maxTouchPoints: 5 });
    expect(isMobileBrowser()).toBe(true);
  });

  it("is true on an iPad presenting a desktop Mac user agent", () => {
    setDevice({ userAgent: UA.mac, platform: "MacIntel", maxTouchPoints: 5 });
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
    setDevice({ userAgent: UA.android, platform: "Linux armv8l", maxTouchPoints: 5 });
    isMwaAvailable.mockReturnValue(true);
    expect(isMobileBrowser()).toBe(false);
  });
});

describe("listWalletProviders on mobile", () => {
  it("offers to open Phantom when it isn't injected (iOS PWA / Safari)", () => {
    setDevice({ userAgent: UA.iphone, platform: "iPhone", maxTouchPoints: 5 });
    const phantom = listWalletProviders().find((w) => w.id === "phantom");
    expect(phantom.installed).toBe(false);
    expect(phantom.canOpenInApp).toBe(true);
    expect(WALLET_PROVIDERS.phantom.openInAppUrl()).toMatch(/^https:\/\/phantom\.app\/ul\/browse\//);
  });

  it("uses the injected provider normally once inside Phantom's browser", () => {
    setDevice({ userAgent: UA.iphone, platform: "iPhone", maxTouchPoints: 5 });
    window.phantom = { solana: { isPhantom: true } };
    const phantom = listWalletProviders().find((w) => w.id === "phantom");
    expect(phantom.installed).toBe(true);
    expect(phantom.canOpenInApp).toBe(false);
  });

  it("does not offer it for wallets without a browse link", () => {
    setDevice({ userAgent: UA.iphone, platform: "iPhone", maxTouchPoints: 5 });
    const solflare = listWalletProviders().find((w) => w.id === "solflare");
    expect(solflare.canOpenInApp).toBe(false);
  });
});

describe("listWalletProviders on desktop", () => {
  it("keeps the install path when the extension is missing", () => {
    setDevice({ userAgent: UA.desktop });
    const phantom = listWalletProviders().find((w) => w.id === "phantom");
    expect(phantom.installed).toBe(false);
    expect(phantom.canOpenInApp).toBe(false);
    expect(WALLET_PROVIDERS.phantom.openInAppUrl()).toBeNull();
  });
});
