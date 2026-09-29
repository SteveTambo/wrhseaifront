// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { lazy } from "react";
import { sessionStore } from "./safeStorage";

// lazy(), but survives a deploy landing under an open tab.
//
// Route chunks are content-hashed, so every deploy renames them. A tab
// that loaded index.html before the deploy still holds the OLD filenames,
// and the moment someone navigates to a lazily-loaded route the browser
// asks for a chunk that no longer exists — which surfaces as "Failed to
// fetch dynamically imported module" and, with no errorElement, React
// Router's developer error screen.
//
// The fix is to treat that failure as what it almost always is: this
// document is stale. Reloading fetches the current index.html, which
// references the chunks that do exist, and the navigation completes.
//
// Guarded against a reload loop with sessionStorage — if the import fails
// again after a fresh document, the problem isn't staleness (offline, a
// genuinely broken deploy) and the error is allowed through to the
// boundary rather than reloading forever.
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

export function lazyRoute(factory) {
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

      // Deliberately never settles. The reload is already underway, and
      // resolving or rejecting here would let React render something in
      // the frames before the page goes away.
      return new Promise(() => {});
    }
  });
}
