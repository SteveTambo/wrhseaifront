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
      if (typeof window === "undefined") throw err;
      if (readFlag()) throw err;

      // Do not reload if private mode rejected the write: there would be no
      // marker to stop the next failed route load from looping forever.
      if (!writeFlag()) throw err;
      window.location.reload();

      // Never settles, so nothing renders while the page reloads.
      return new Promise<never>(() => {});
    }
  });
}
