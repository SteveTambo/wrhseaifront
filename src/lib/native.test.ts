// The Android shell: safe-area insets, back button, external links,
// connectivity toasts, haptics and splash. In a browser every export must be
// a no-op, since the same bundle serves www.wrhse.top.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const listeners: Record<string, (...args: unknown[]) => unknown> = {};
const on =
  (name: string) => (event: string, fn: (...args: unknown[]) => unknown) => {
    listeners[`${name}:${event}`] = fn;
    return Promise.resolve({ remove() {} });
  };
const cap = vi.hoisted(() => ({ native: true, platform: "android" }));
const plugins = vi.hoisted(() => ({
  safeArea: { getInsets: vi.fn() },
  exitApp: vi.fn(),
  browserOpen: vi.fn(),
  impact: vi.fn(),
  networkStatus: vi.fn(),
  setOverlays: vi.fn(),
  setStyle: vi.fn(),
  splashHide: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => cap.native,
    getPlatform: () => cap.platform,
  },
  registerPlugin: () => ({
    addListener: on("safeArea"),
    getInsets: plugins.safeArea.getInsets,
  }),
}));
vi.mock("@capacitor/app", () => ({
  App: {
    addListener: on("app"),
    exitApp: plugins.exitApp,
  },
}));
vi.mock("@capacitor/browser", () => ({
  Browser: { open: plugins.browserOpen },
}));
vi.mock("@capacitor/haptics", () => ({
  Haptics: { impact: plugins.impact },
  ImpactStyle: { Light: "LIGHT" },
}));
vi.mock("@capacitor/keyboard", () => ({
  Keyboard: { addListener: on("keyboard") },
}));
vi.mock("@capacitor/network", () => ({
  Network: {
    getStatus: plugins.networkStatus,
    addListener: on("network"),
  },
}));
vi.mock("@capacitor/splash-screen", () => ({
  SplashScreen: { hide: plugins.splashHide },
}));
vi.mock("@capacitor/status-bar", () => ({
  StatusBar: {
    setOverlaysWebView: plugins.setOverlays,
    setStyle: plugins.setStyle,
  },
  Style: { Light: "LIGHT" },
}));
vi.mock("./toastStore", () => ({ showToast: plugins.toast }));

async function boot() {
  vi.resetModules();
  const native = await import("./native");
  await native.initNative();
  await new Promise((resolve) => setTimeout(resolve, 0));
  return native;
}

describe("native shell", () => {
  beforeEach(() => {
    cap.native = true;
    cap.platform = "android";
    for (const key of Object.keys(listeners)) delete listeners[key];
    vi.clearAllMocks();
    plugins.safeArea.getInsets.mockResolvedValue({ top: 24, bottom: 16 });
    plugins.networkStatus.mockResolvedValue({ connected: true });
    plugins.setOverlays.mockResolvedValue(undefined);
    plugins.setStyle.mockResolvedValue(undefined);
    plugins.splashHide.mockResolvedValue(undefined);
    plugins.impact.mockResolvedValue(undefined);
    vi.stubGlobal("requestAnimationFrame", (fn: () => void) => fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.className = "";
    document.documentElement.removeAttribute("style");
  });

  it("writes the insets as CSS variables and marks the keyboard open", async () => {
    await boot();
    const root = document.documentElement;
    expect(root.classList.contains("native")).toBe(true);
    expect(root.classList.contains("platform-android")).toBe(true);
    expect(root.style.getPropertyValue("--sat")).toBe("24px");
    listeners["safeArea:safeAreaChanged"]({ top: 30, keyboard: 300 });
    expect(root.style.getPropertyValue("--kb")).toBe("300px");
    expect(root.classList.contains("keyboard-open")).toBe(true);
    expect(plugins.splashHide).toHaveBeenCalled();
  });

  it("starts once, and an older APK without the inset plugin still boots", async () => {
    plugins.safeArea.getInsets.mockRejectedValue(new Error("not implemented"));
    plugins.setOverlays.mockRejectedValue(new Error("no status bar"));
    const native = await boot();
    await native.initNative();
    expect(plugins.networkStatus).toHaveBeenCalledTimes(1);
  });

  it("the back button closes the top layer first, then goes back, then exits on a double press", async () => {
    const native = await boot();
    const back = listeners["app:backButton"];
    const closeCart = vi.fn(() => true);
    const remove = native.pushBackHandler(closeCart);
    back();
    expect(closeCart).toHaveBeenCalled();
    remove();
    remove();

    window.history.replaceState({ idx: 2 }, "");
    const goBack = vi
      .spyOn(window.history, "back")
      .mockImplementation(() => {});
    back();
    expect(goBack).toHaveBeenCalled();

    window.history.replaceState({ idx: 0 }, "");
    back();
    expect(plugins.toast).toHaveBeenCalledWith(
      "Press back again to exit",
      "info",
      2000,
    );
    expect(plugins.exitApp).not.toHaveBeenCalled();
    back();
    expect(plugins.exitApp).toHaveBeenCalled();
  });

  it("external links open in a Custom Tab; same-site, anchors and mailto do not", async () => {
    await boot();
    const click = (href: string) => {
      const a = document.createElement("a");
      a.setAttribute("href", href);
      document.body.appendChild(a);
      const event = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      a.dispatchEvent(event);
      a.remove();
      return event.defaultPrevented;
    };
    expect(click("https://solscan.io/tx/1")).toBe(true);
    expect(plugins.browserOpen).toHaveBeenCalledWith({
      url: "https://solscan.io/tx/1",
      presentationStyle: "popover",
    });
    expect(click("/store/osx")).toBe(false);
    expect(click("#top")).toBe(false);
    expect(click("mailto:hi@wrhse.top")).toBe(false);
    expect(click("http://[bad")).toBe(false);
  });

  it("toasts real connectivity changes only", async () => {
    await boot();
    const change = listeners["network:networkStatusChange"];
    change({ connected: true });
    expect(plugins.toast).not.toHaveBeenCalled();
    change({ connected: false });
    expect(plugins.toast).toHaveBeenLastCalledWith(
      "You're offline. Some things won't load.",
      "error",
      5000,
    );
    change({ connected: true });
    expect(plugins.toast).toHaveBeenLastCalledWith("Back online", "success");
  });

  it("dismissing the keyboard blurs the field", async () => {
    await boot();
    const input = document.createElement("input");
    document.body.appendChild(input);
    input.focus();
    listeners["keyboard:keyboardWillHide"]();
    expect(document.activeElement).not.toBe(input);
    input.remove();
  });

  it("haptics fire on native and never throw", async () => {
    const native = await boot();
    await native.tapFeedback();
    expect(plugins.impact).toHaveBeenCalledWith({ style: "LIGHT" });
    plugins.impact.mockRejectedValue(new Error("no vibrator"));
    await expect(native.tapFeedback()).resolves.toBeUndefined();
  });

  it("openExternal never rejects when the Custom Tab cannot open", async () => {
    cap.native = true;
    plugins.browserOpen.mockRejectedValue(new Error("no handler"));
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    const native = await boot();
    await expect(
      native.openExternal("https://ivana.example"),
    ).resolves.toBeUndefined();
    expect(open).toHaveBeenCalledWith(
      "https://ivana.example",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("in a browser, everything is a no-op and links open in a new tab", async () => {
    cap.native = false;
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    const native = await boot();
    expect(document.documentElement.classList.contains("native")).toBe(false);
    await native.tapFeedback();
    expect(plugins.impact).not.toHaveBeenCalled();
    await native.openExternal("https://ivana.example");
    expect(open).toHaveBeenCalledWith(
      "https://ivana.example",
      "_blank",
      "noopener,noreferrer",
    );
    await native.openExternal("");
    expect(open).toHaveBeenCalledTimes(1);
  });
});

describe("native iOS safe areas", () => {
  beforeEach(() => {
    cap.native = true;
    cap.platform = "ios";
    for (const key of Object.keys(listeners)) delete listeners[key];
    vi.clearAllMocks();
    plugins.safeArea.getInsets.mockResolvedValue({ top: 24, bottom: 16 });
    plugins.networkStatus.mockResolvedValue({ connected: true });
    plugins.setOverlays.mockResolvedValue(undefined);
    plugins.setStyle.mockResolvedValue(undefined);
    plugins.splashHide.mockResolvedValue(undefined);
    vi.stubGlobal("requestAnimationFrame", (fn: () => void) => fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.className = "";
    document.documentElement.removeAttribute("style");
  });

  it("uses CSS safe areas without calling the Android inset plugin", async () => {
    await boot();
    expect(document.documentElement.classList.contains("platform-ios")).toBe(
      true,
    );
    expect(plugins.safeArea.getInsets).not.toHaveBeenCalled();
    expect(listeners["safeArea:safeAreaChanged"]).toBeUndefined();
    expect(document.documentElement.style.getPropertyValue("--sat")).toBe("");
  });
});
