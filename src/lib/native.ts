// Capacitor Android integration: safe-area insets, keyboard, splash,
// status bar, back button, external links and haptics.
//
// Every export is a no-op in a normal browser. The same bundle serves
// www.wrhse.top and the APK, so nothing here may assume a native runtime.

import { Capacitor, registerPlugin } from "@capacitor/core";
import i18n from "../i18n";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { Keyboard } from "@capacitor/keyboard";
import { Network } from "@capacitor/network";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { showToast } from "./toastStore";

// android/app/src/main/java/com/habixgroup/wrhse/SafeAreaPlugin.kt
interface SafeAreaInsets {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
  keyboard?: number;
}

interface SafeAreaPlugin {
  addListener(
    eventName: "safeAreaChanged",
    listener: (insets: SafeAreaInsets) => void,
  ): Promise<unknown>;
  getInsets(): Promise<SafeAreaInsets>;
}

const SafeArea = registerPlugin<SafeAreaPlugin>("SafeArea");

export const isNative = () => Capacitor.isNativePlatform();

// Safe-area insets, written to <html> as CSS variables. app.scss falls
// back to env(safe-area-inset-*), so var(--sat) works everywhere. See
// SafeAreaPlugin.kt for why Android can't rely on env().

function applyInsets({
  top = 0,
  right = 0,
  bottom = 0,
  left = 0,
  keyboard = 0,
}: SafeAreaInsets) {
  const root = document.documentElement;
  root.style.setProperty("--sat", `${top}px`);
  root.style.setProperty("--sar", `${right}px`);
  root.style.setProperty("--sab", `${bottom}px`);
  root.style.setProperty("--sal", `${left}px`);
  root.style.setProperty("--kb", `${keyboard}px`);
  root.classList.toggle("keyboard-open", keyboard > 0);
}

async function initSafeArea() {
  try {
    await SafeArea.addListener("safeAreaChanged", applyInsets);
  } catch {
    // Older Android builds may not include the inset event listener.
  }
  try {
    // The plugin's first inset event fires before this page exists, so read
    // the current value.
    applyInsets(await SafeArea.getInsets());
  } catch {
    // An older Android APK without the plugin: env() fallbacks in app.scss stand.
  }
}

// Back button. Open layers (cart, modals, mobile menu) register through
// useBackButton and the newest handles the press first. Otherwise the
// router goes back, and at the root a second press within DOUBLE_BACK_MS
// exits instead of closing the app on the first tap.

type BackHandler = () => boolean | void;

const backHandlers: BackHandler[] = [];
const DOUBLE_BACK_MS = 2000;
let lastBackAt = 0;

export function pushBackHandler(handler: BackHandler): () => void {
  backHandlers.push(handler);
  return () => {
    const i = backHandlers.indexOf(handler);
    if (i !== -1) backHandlers.splice(i, 1);
  };
}

function initBackButton() {
  App.addListener("backButton", () => {
    // Topmost layer first; a handler returns true if it handled the press.
    for (let i = backHandlers.length - 1; i >= 0; i--) {
      if (backHandlers[i]() === true) return;
    }

    // React Router's history.state.idx is the reliable way to tell whether
    // there's history behind us. history.length never shrinks, and checking
    // for "/" would exit even when the user navigated there.
    const idx = window.history.state?.idx;
    if (typeof idx === "number" ? idx > 0 : window.history.length > 1) {
      window.history.back();
      return;
    }

    const now = Date.now();
    if (now - lastBackAt < DOUBLE_BACK_MS) {
      App.exitApp();
      return;
    }
    lastBackAt = now;
    showToast(i18n.t("ui.native.pressBackAgainToExit"), "info", DOUBLE_BACK_MS);
  });
}

// External links open in a Custom Tab so the user stays one swipe from
// the app, instead of being handed off to another browser.

export async function openExternal(url: string | null | undefined) {
  if (!url) return;
  if (!isNative()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  try {
    await Browser.open({ url, presentationStyle: "popover" });
  } catch {
    // No Custom Tab handler (or the plugin refused): callers fire this without awaiting,
    // so a rejection would be unhandled. Fall back to the WebView's own window.
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

function initExternalLinks() {
  // Delegated, so components don't need to call openExternal themselves.
  document.addEventListener(
    "click",
    (event) => {
      const anchor =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;

      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }
      if (url.origin === window.location.origin) return;
      // mailto:/tel: are for the OS to route, not for a Custom Tab.
      if (url.protocol !== "http:" && url.protocol !== "https:") return;

      event.preventDefault();
      openExternal(url.href);
    },
    true,
  );
}

// Connectivity. An installed app has no browser error page, so tell the
// user when they go offline or come back.

async function initNetwork() {
  let online = (await Network.getStatus()).connected;
  Network.addListener("networkStatusChange", ({ connected }) => {
    // Also fires on wifi/cellular switches; only toast real changes.
    if (connected === online) return;
    online = connected;
    if (connected) {
      showToast(i18n.t("ui.native.backOnline"), "success");
    } else {
      showToast(i18n.t("ui.native.youReOfflineSomeThings"), "error", 5000);
    }
  });
}

// ─── Haptics ────────────────────────────────────────────────────────────

export async function tapFeedback(style = ImpactStyle.Light) {
  if (!isNative()) return;
  try {
    await Haptics.impact({ style });
  } catch {
    // No vibrator, or the user disabled haptics: not worth surfacing.
  }
}

// ─── Bootstrap ──────────────────────────────────────────────────────────

let started = false;

export async function initNative() {
  if (started) return;
  started = true;

  if (!isNative()) return;

  document.documentElement.classList.add(
    "native",
    `platform-${Capacitor.getPlatform()}`,
  );

  // SafeArea is a WRHSE Android plugin. iOS uses CSS env(safe-area-inset-*).
  if (Capacitor.getPlatform() === "android") await initSafeArea();
  initBackButton();
  initExternalLinks();
  initNetwork().catch(() => {});

  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    // Style.Light means a light bar with dark icons.
    await StatusBar.setStyle({ style: Style.Light });
  } catch {
    // Some tablets and foldables hide the status bar; harmless.
  }

  // SafeAreaPlugin.kt handles resizing for the keyboard. This just blurs the
  // input when the keyboard is dismissed with the back gesture.
  Keyboard.addListener("keyboardWillHide", () => {
    const active = document.activeElement;
    if (
      active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement
    ) {
      active.blur();
    }
  });

  // Hide on first paint. launchAutoHide's 3s limit is only a fallback.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {});
    });
  });
}
