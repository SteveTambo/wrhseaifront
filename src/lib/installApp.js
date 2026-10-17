// Platform detection for components/InstallApp, kept separate so it can be
// tested. iOS has no install API, so there we can only show where Share >
// Add to Home Screen is. Chromium can prompt via beforeinstallprompt.

import { useEffect, useState, useSyncExternalStore } from "react";
import { isNative } from "./native";

/** @typedef {{installed: boolean, ios: boolean, browser?: "safari"|"chrome"|"edge"|"firefox"|"opera"|null, inApp?: string|null}} InstallPlatform */
/** @typedef {Event & {prompt: () => Promise<void>, userChoice: Promise<{outcome: "accepted"|"dismissed"}>}} InstallPromptEvent */

// ─── Platform ───────────────────────────────────────────────────────────

export function isIos() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  // iPadOS reports a Mac user agent; touch support gives it away.
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

// Already running as an installed app.
export function isStandalone() {
  if (typeof window === "undefined") return false;
  // navigator.standalone covers Safari before 16.4 and is cheaper.
  if (
    /** @type {Navigator & {standalone?: boolean}} */ (navigator).standalone ===
    true
  )
    return true;
  try {
    return window.matchMedia("(display-mode: standalone)").matches;
  } catch {
    // matchMedia missing (jsdom) or refused: assume a normal tab.
    return false;
  }
}

// Which iOS browser, so the instructions point at the right Share button.
/** @returns {"safari"|"chrome"|"edge"|"firefox"|"opera"} */
export function getIosBrowser() {
  if (typeof navigator === "undefined") return "safari";
  const ua = navigator.userAgent || "";
  if (/CriOS/.test(ua)) return "chrome";
  if (/FxiOS/.test(ua)) return "firefox";
  if (/EdgiOS/.test(ua)) return "edge";
  if (/OPiOS|OPT\//.test(ua)) return "opera";
  return "safari";
}

// In-app browsers have no Add to Home Screen, so instructions would be
// wrong. Instagram comes first because its user agent also has the
// Facebook tokens.
/** @type {[RegExp, string][]} */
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

// App name for the copy, or null in a real browser.
export function getInAppBrowser() {
  if (typeof navigator === "undefined") return null;
  const ua = navigator.userAgent || "";
  const match = IN_APP_BROWSERS.find(([pattern]) => pattern.test(ua));
  if (match) return match[1];

  // Wallet browsers don't identify themselves, but on iOS an injected
  // Solana provider only exists inside a wallet's in-app browser (where
  // "Open in Phantom" sends buyers). Limited to iOS because on desktop it's
  // just an extension.
  if (typeof window !== "undefined" && isIos()) {
    const walletWindow = /** @type {Window & {
      phantom?: {solana?: {isPhantom?: boolean}};
      solflare?: {isSolflare?: boolean};
    }} */ (window);
    if (walletWindow.phantom?.solana?.isPhantom) return "Phantom";
    if (walletWindow.solflare?.isSolflare) return "Solflare";
  }
  return null;
}

// null on first render: navigator isn't available during prerender, and
// the Footer that uses this is on every prerendered page, so answering
// during render would break hydration.
export function useInstallPlatform() {
  const [platform, setPlatform] = useState(
    /** @type {InstallPlatform|null} */ (null),
  );

  useEffect(() => {
    const ios = isIos();
    // Nothing to install here, but callers still use `ios` to decide on the
    // Android download link.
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

// beforeinstallprompt fires once, usually before React mounts, so listen
// at module scope (loaded with the Footer) and keep the event.

/** @type {InstallPromptEvent|null} */
let deferredPrompt = null;
/** @type {Set<() => void>} */
const listeners = new Set();

function emitChange() {
  listeners.forEach((listener) => listener());
}

/** @param {() => void} listener */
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
    // Hide Chrome's own install chip so our button is the only prompt.
    event.preventDefault();
    deferredPrompt = /** @type {InstallPromptEvent} */ (event);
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
/** @returns {Promise<"unavailable"|"accepted"|"dismissed">} */
export async function promptInstall() {
  const event = deferredPrompt;
  if (!event) return "unavailable";
  // An event can only prompt once; the browser sends a new one later.
  deferredPrompt = null;
  emitChange();
  await event.prompt();
  const choice = await event.userChoice;
  return choice?.outcome ?? "dismissed";
}
