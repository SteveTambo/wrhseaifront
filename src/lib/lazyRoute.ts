import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import { sessionStore } from "./safeStorage";

// lazy() that survives a deploy under an open tab. Chunk names change on
// every deploy, so a stale page can request a chunk that no longer exists.
// Reload once to get the current index.html. A sessionStorage flag stops a
// reload loop; if it fails again the error reaches the boundary.
const RELOAD_KEY = "wrhse_chunk_reload";

function readFlag() {
  return sessionStore.get(RELOAD_KEY, null) === "1";
}

function writeFlag() {
  return sessionStore.set(RELOAD_KEY, "1");
}

function clearFlag() {
  sessionStore.remove(RELOAD_KEY);
}

function reloadOnce() {
  if (typeof window === "undefined" || readFlag()) return false;

  // Do not reload if private mode rejected the write: there would be no
  // marker to stop the next failed asset load from looping forever.
  if (!writeFlag()) return false;
  window.location.reload();
  return true;
}

// Vite emits this event when a CSS or JS dependency of a dynamic import fails
// to preload. Some imports are nested inside components rather than route
// lazy() calls, so they need the same stale-deploy recovery as lazyRoute.
export function installPreloadErrorRecovery() {
  if (typeof window === "undefined") return;

  window.addEventListener("vite:preloadError", (event) => {
    if (reloadOnce()) event.preventDefault();
  });
}

export function lazyRoute<T extends ComponentType>(
  factory: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      const mod = await factory();
      // A successful load means this document is current again.
      clearFlag();
      return mod;
    } catch (err) {
      if (!reloadOnce()) throw err;

      // Never settles, so nothing renders while the page reloads.
      return new Promise<never>(() => {});
    }
  });
}
