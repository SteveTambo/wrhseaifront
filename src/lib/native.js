// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// native.js
//
// Everything that only matters when the app is running as the Capacitor
// Android build, in one place: edge-to-edge safe-area insets, the soft
// keyboard, the splash screen, the status bar, the hardware back button,
// external links, and haptics.
//
// Every export here is a no-op in a normal browser tab. That is the whole
// design constraint — the same bundle ships to wrhse.habixgroup.top and
// into the APK, so nothing in this file may assume a native runtime, and
// nothing else in the app should have to check which one it's in.

import { Capacitor, registerPlugin } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { Keyboard } from "@capacitor/keyboard";
import { Network } from "@capacitor/network";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { showToast } from "./toastStore";

// android/app/src/main/java/com/habixgroup/wrhse/SafeAreaPlugin.kt
const SafeArea = registerPlugin("SafeArea");

export const isNative = () => Capacitor.isNativePlatform();

// ─── Safe-area insets ───────────────────────────────────────────────────
// Written onto <html> as CSS custom properties; app.scss declares the
// same four with `env(safe-area-inset-*)` fallbacks, so stylesheets read
// var(--sat) and get the right answer in a browser, on iOS, and in the
// Android build alike. See SafeAreaPlugin.kt for why Android can't just
// use env().

function applyInsets({
  top = 0,
  right = 0,
  bottom = 0,
  left = 0,
  keyboard = 0,
}) {
  const root = document.documentElement;
  root.style.setProperty("--sat", `${top}px`);
  root.style.setProperty("--sar", `${right}px`);
  root.style.setProperty("--sab", `${bottom}px`);
  root.style.setProperty("--sal", `${left}px`);
  root.style.setProperty("--kb", `${keyboard}px`);
  root.classList.toggle("keyboard-open", keyboard > 0);
}

async function initSafeArea() {
  SafeArea.addListener("safeAreaChanged", applyInsets);
  try {
    // The plugin's inset listener fires during Activity setup, before this
    // document exists, so the first value has to be pulled rather than
    // pushed.
    applyInsets(await SafeArea.getInsets());
  } catch {
    // An older APK without the plugin: env() fallbacks in app.scss stand.
  }
}

// ─── Back button ────────────────────────────────────────────────────────
// Android's back gesture is a single global event, but at any moment the
// thing that should respond to it is whatever is visually on top: an open
// cart, a modal, the mobile menu, and only then the router.
//
// Layers register themselves here (newest wins) via useBackButton below.
// When none of them claims the press, the router goes back; at the root
// of the history stack, a second press within DOUBLE_BACK_MS exits — the
// Android convention, and much better than the default, which is to kill
// the app the instant someone taps back on the home screen.

const backHandlers = [];
const DOUBLE_BACK_MS = 2000;
let lastBackAt = 0;

export function pushBackHandler(handler) {
  backHandlers.push(handler);
  return () => {
    const i = backHandlers.indexOf(handler);
    if (i !== -1) backHandlers.splice(i, 1);
  };
}

function initBackButton() {
  App.addListener("backButton", () => {
    // Topmost registered layer first. A handler returns true for "I
    // consumed this".
    for (let i = backHandlers.length - 1; i >= 0; i--) {
      if (backHandlers[i]() === true) return;
    }

    // React Router's browser history stamps its position into
    // history.state as `idx`, which is the one reliable "is there anything
    // behind us" signal available here. window.history.length is not: it
    // counts the whole browsing session and never goes down, so it stays
    // above 1 forever once the user has navigated anywhere. And keying off
    // the pathname instead would exit the app whenever the user happened
    // to be on "/" -- including when they reached it by tapping the logo
    // from a product page, with real history behind them.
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
    showToast("Press back again to exit", "info", DOUBLE_BACK_MS);
  });
}

// ─── External links ─────────────────────────────────────────────────────
// A plain `target="_blank"` inside the WebView hands the URL to whatever
// browser the OS picks, which drops the user out of the app entirely. A
// Custom Tab keeps them one swipe away from coming back.

export async function openExternal(url) {
  if (!url) return;
  if (!isNative()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  await Browser.open({ url, presentationStyle: "popover" });
}

function initExternalLinks() {
  // Delegated rather than per-link, so `openExternal` doesn't have to be
  // threaded through every component that renders an off-site <a>.
  document.addEventListener(
    "click",
    (event) => {
      const anchor = event.target?.closest?.("a[href]");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;

      let url;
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

// ─── Connectivity ───────────────────────────────────────────────────────
// A browser tab that loses the network shows the browser's own error page.
// An installed app shows nothing at all: requests just fail, and the user
// is left looking at a store page whose products never arrive. This is the
// only signal they get, so it says which state changed rather than just
// "error".

async function initNetwork() {
  let online = (await Network.getStatus()).connected;
  Network.addListener("networkStatusChange", ({ connected }) => {
    // The listener also fires on transport changes (wifi -> cellular)
    // while still connected; only the transitions are worth a toast.
    if (connected === online) return;
    online = connected;
    if (connected) {
      showToast("Back online", "success");
    } else {
      showToast("You're offline. Some things won't load.", "error", 5000);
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

  await initSafeArea();
  initBackButton();
  initExternalLinks();
  initNetwork().catch(() => {});

  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    // Plugin naming: Style.Light is a *light bar*, i.e. dark icons, which
    // is what WRHSE's white chrome needs.
    await StatusBar.setStyle({ style: Style.Light });
  } catch {
    // Status bar hidden by the OS (some tablets/foldables) — harmless.
  }

  // The Keyboard plugin no longer resizes anything itself on Android
  // (SafeAreaPlugin.kt does that from the real IME inset); these listeners
  // exist so JS can react — e.g. blurring an input when the user dismisses
  // the keyboard with the back gesture rather than by tapping Done.
  Keyboard.addListener("keyboardWillHide", () => {
    const active = document.activeElement;
    if (
      active &&
      (active.tagName === "INPUT" || active.tagName === "TEXTAREA")
    ) {
      active.blur();
    }
  });

  // Hide as late as the first real paint, not on a timer: the splash
  // covering the white flash while React mounts is the entire point of
  // keeping launchAutoHide's 3s ceiling as a fallback rather than the
  // primary mechanism.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {});
    });
  });
}
