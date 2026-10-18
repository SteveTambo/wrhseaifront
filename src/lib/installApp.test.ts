// installApp: which install offer a given browser can actually honour.
//
// The branching here is invisible in development — a desktop Chrome tab
// only ever sees one of these paths — so these pin the cases that only
// exist on someone else's phone: iPadOS pretending to be a Mac, the
// embedded browsers with no Add to Home Screen menu, and the single-use
// Chromium prompt event.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import {
  getInAppBrowser,
  getIosBrowser,
  isIos,
  isStandalone,
  promptInstall,
} from "./installApp";

const UA = {
  iphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/128.0.0.0 Mobile/15E148 Safari/604.1",
  instagram:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 329.0.0.41.93 (iPhone14,2; iOS 17_5; en_GB)",
  tiktok:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_34.5.0 JsSdk/2.0 BytedanceWebview/d8a21c6",
  android:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36",
  desktop:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
  // iPadOS 13+ presents itself as desktop Safari on a Mac.
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
};

// Own properties shadow jsdom's prototype getters; deleting them restores
// the originals. Same approach as walletProviders.test.js.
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

const iphone = (userAgent: string = UA.iphone) =>
  setDevice({ userAgent, platform: "iPhone", maxTouchPoints: 5 });

// The event Chromium hands the page. Dispatched for real rather than
// stubbed, because the listener that captures it runs at module load —
// there is no exported seam to inject it through.
type InstallPromptEvent = Event & {
  prompt: ReturnType<typeof vi.fn>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function fireInstallPrompt({
  outcome = "accepted",
}: { outcome?: "accepted" | "dismissed" } = {}): InstallPromptEvent {
  const event = new Event("beforeinstallprompt") as InstallPromptEvent;
  event.prompt = vi.fn();
  event.userChoice = Promise.resolve({ outcome });
  window.dispatchEvent(event);
  return event;
}

beforeEach(() => {
  setDevice({ userAgent: UA.desktop });
  const walletWindow = window as Window & {
    phantom?: unknown;
    solflare?: unknown;
  };
  delete walletWindow.phantom;
  delete walletWindow.solflare;
});

afterEach(() => {
  Reflect.deleteProperty(navigator, "userAgent");
  Reflect.deleteProperty(navigator, "platform");
  Reflect.deleteProperty(navigator, "maxTouchPoints");
  Reflect.deleteProperty(navigator, "standalone");
  window.dispatchEvent(new Event("appinstalled"));
});

describe("isIos", () => {
  it("is true for an iPhone", () => {
    iphone();
    expect(isIos()).toBe(true);
  });

  it("is true for an iPad reporting itself as a Mac", () => {
    setDevice({ userAgent: UA.mac, platform: "MacIntel", maxTouchPoints: 5 });
    expect(isIos()).toBe(true);
  });

  it("is false for a real Mac, which has no home screen", () => {
    setDevice({ userAgent: UA.mac, platform: "MacIntel", maxTouchPoints: 0 });
    expect(isIos()).toBe(false);
  });

  it("is false on Android and desktop", () => {
    setDevice({ userAgent: UA.android });
    expect(isIos()).toBe(false);
    setDevice({ userAgent: UA.desktop });
    expect(isIos()).toBe(false);
  });
});

describe("isStandalone", () => {
  it("trusts navigator.standalone, the only signal older iOS gives", () => {
    iphone();
    Object.defineProperty(navigator, "standalone", {
      value: true,
      configurable: true,
    });
    expect(isStandalone()).toBe(true);
  });

  it("falls back to the display-mode query", () => {
    // jsdom has no matchMedia, and Vitest 5 will not spy on a missing method.
    const matchMedia = vi.fn().mockReturnValue({ matches: true });
    Object.defineProperty(window, "matchMedia", {
      value: matchMedia,
      configurable: true,
      writable: true,
    });
    try {
      expect(isStandalone()).toBe(true);
      expect(matchMedia).toHaveBeenCalledWith("(display-mode: standalone)");
    } finally {
      Reflect.deleteProperty(window, "matchMedia");
    }
  });

  it("reads an ordinary tab as not installed", () => {
    expect(isStandalone()).toBe(false);
  });
});

describe("getIosBrowser", () => {
  it("names Chrome, whose Share control sits somewhere else", () => {
    iphone(UA.iphoneChrome);
    expect(getIosBrowser()).toBe("chrome");
  });

  it("defaults to Safari", () => {
    iphone();
    expect(getIosBrowser()).toBe("safari");
  });
});

describe("getInAppBrowser", () => {
  const walletWindow = window as Window & {
    phantom?: { solana?: { isPhantom?: boolean } };
  };

  it("catches Instagram, whose user agent also carries Facebook's tokens", () => {
    iphone(UA.instagram);
    expect(getInAppBrowser()).toBe("Instagram");
  });

  it("catches TikTok's WebView", () => {
    iphone(UA.tiktok);
    expect(getInAppBrowser()).toBe("TikTok");
  });

  it("is null in a real browser", () => {
    iphone();
    expect(getInAppBrowser()).toBeNull();
  });

  it("reads an injected wallet on iOS as the wallet's own browser", () => {
    iphone();
    walletWindow.phantom = { solana: { isPhantom: true } };
    expect(getInAppBrowser()).toBe("Phantom");
  });

  it("ignores the same objects on desktop, where they are an extension", () => {
    setDevice({ userAgent: UA.desktop });
    walletWindow.phantom = { solana: { isPhantom: true } };
    expect(getInAppBrowser()).toBeNull();
  });
});

describe("promptInstall", () => {
  it("is unavailable until the browser offers an event", async () => {
    await expect(promptInstall()).resolves.toBe("unavailable");
  });

  it("prompts with the captured event and reports the choice", async () => {
    const event = fireInstallPrompt({ outcome: "accepted" });
    await expect(promptInstall()).resolves.toBe("accepted");
    expect(event.prompt).toHaveBeenCalledTimes(1);
  });

  it("spends the event: the browser refuses a second prompt on it", async () => {
    fireInstallPrompt();
    await promptInstall();
    await expect(promptInstall()).resolves.toBe("unavailable");
  });

  it("drops the event once the app is installed", async () => {
    fireInstallPrompt();
    window.dispatchEvent(new Event("appinstalled"));
    await expect(promptInstall()).resolves.toBe("unavailable");
  });
});
