// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// installApp.js
//
// The platform detection behind components/InstallApp, kept out of the
// component so the branching is testable without rendering anything.
//
// One fact shapes all of it: iOS has no programmatic install. Safari fires
// no beforeinstallprompt and exposes no API, public or private, that adds a
// site to the home screen — the user has to tap Share -> Add to Home Screen
// themselves. So on iOS a button can only show them where that lives, while
// on Chromium (Android Chrome, desktop Chrome/Edge) the same button can do
// the real thing through the event captured below.

import { useEffect, useState, useSyncExternalStore } from "react";
import { isNative } from "./native";

// ─── Platform ───────────────────────────────────────────────────────────

export function isIos() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  // iPadOS 13+ reports a desktop Mac user agent; touch support gives it
  // away. Same test as walletProviders.isMobileBrowser().
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

// True when the page is already running as an installed app, which is the
// one case where offering to install it is actively insulting.
export function isStandalone() {
  if (typeof window === "undefined") return false;
  // Safari only gained display-mode media queries in 16.4; navigator
  // .standalone is how an installed PWA identifies itself on everything
  // older, and is still the cheaper check.
  if (navigator.standalone === true) return true;
  try {
    return window.matchMedia("(display-mode: standalone)").matches;
  } catch {
    // matchMedia missing (jsdom) or refused: assume a normal tab.
    return false;
  }
}

// Which flavour of iOS browser, purely so the instructions can name the
// right control. Every iOS browser is WebKit underneath and all of them can
// add to the home screen since iOS 16.4, but the Share button lives
// somewhere different in each one — and telling someone in Chrome to look
// in Safari's toolbar is how these sheets lose people.
export function getIosBrowser() {
  if (typeof navigator === "undefined") return "safari";
  const ua = navigator.userAgent || "";
  if (/CriOS/.test(ua)) return "chrome";
  if (/FxiOS/.test(ua)) return "firefox";
  if (/EdgiOS/.test(ua)) return "edge";
  if (/OPiOS|OPT\//.test(ua)) return "opera";
  return "safari";
}

// Apps that render pages in their own embedded WebView rather than handing
// them to the browser. This is the real failure case for Add to Home
// Screen: the menu simply isn't there, so instructions that describe it are
// worse than no button at all. Instagram is checked before the Facebook
// tokens because its user agent carries both.
const IN_APP_BROWSERS = [
  [/Instagram/i, "Instagram"],
  [/FBAN|FBAV|FB_IAB/i, "Facebook"],
  [/Messenger/i, "Messenger"],
  [/musical_ly|BytedanceWebview|Trill/i, "TikTok"],
  [/Snapchat/i, "Snapchat"],
  [/\bTwitter\b/i, "X"],
  [/LinkedInApp/i, "LinkedIn"],
  [/Pinterest/i, "Pinterest"],
  [/\bLine\//i, "LINE"],
  [/WhatsApp/i, "WhatsApp"],
  [/GSA\//, "the Google app"],
];

// Returns the app's name for the copy ("Instagram's browser can't..."), or
// null in a real browser.
export function getInAppBrowser() {
  if (typeof navigator === "undefined") return null;
  const ua = navigator.userAgent || "";
  const match = IN_APP_BROWSERS.find(([pattern]) => pattern.test(ua));
  if (match) return match[1];

  // Wallet browsers don't announce themselves in the user agent, but on iOS
  // an injected Solana provider gives them away: there is no wallet
  // extension for any iOS browser, so window.phantom can only exist here
  // because the page is open inside Phantom's own in-app browser — which is
  // exactly where Navbar's "Open in Phantom" link sends people, so it is a
  // route real buyers arrive by. See walletProviders.js. Gated on iOS
  // because on desktop the same objects are just an installed extension.
  if (typeof window !== "undefined" && isIos()) {
    if (window.phantom?.solana?.isPhantom) return "Phantom";
    if (window.solflare?.isSolflare) return "Solflare";
  }
  return null;
}

// Everything a caller needs to decide what to offer, in one mount-gated
// read. It returns null on the first render rather than the real answer
// because all of the above reads navigator, which the server has no version
// of: the Footer that renders this ships inside every prerendered route
// (scripts/prerender.mjs), so answering during render would hydrate
// different markup than the browser already painted.
export function useInstallPlatform() {
  const [platform, setPlatform] = useState(null);

  useEffect(() => {
    const ios = isIos();
    // Inside the APK or an installed home-screen app there is nothing left
    // to install, but `ios` still matters to callers deciding whether an
    // Android download link is worth showing.
    if (isNative() || isStandalone()) {
      setPlatform({ installed: true, ios });
      return;
    }
    setPlatform({
      installed: false,
      ios,
      browser: ios ? getIosBrowser() : null,
      inApp: ios ? getInAppBrowser() : null,
    });
  }, []);

  return platform;
}

// ─── The Chromium install prompt ────────────────────────────────────────
//
// beforeinstallprompt fires once, early, and usually before React has
// mounted anything — a listener registered inside a component's effect
// simply misses it. So this listens at module scope (the module is pulled
// in by the Footer, which is in the main bundle) and holds the event until
// something asks for it.

let deferredPrompt = null;
const listeners = new Set();

function emitChange() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return deferredPrompt !== null;
}

function getServerSnapshot() {
  return false;
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    // Suppresses Chrome's own install chip so the app's button is the only
    // offer on screen; holding the event is what makes that button work.
    event.preventDefault();
    deferredPrompt = event;
    emitChange();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    emitChange();
  });
}

export function useCanPromptInstall() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

// "accepted" | "dismissed" | "unavailable".
export async function promptInstall() {
  const event = deferredPrompt;
  if (!event) return "unavailable";
  // Single use: the browser refuses a second prompt() on the same event,
  // and fires a fresh one later if the user dismissed this one.
  deferredPrompt = null;
  emitChange();
  event.prompt();
  const choice = await event.userChoice;
  return choice?.outcome ?? "dismissed";
}
