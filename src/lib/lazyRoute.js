import { lazy } from "react";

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

// sessionStorage throws outright in some privacy modes, so every access
// is guarded: a browser that won't let us remember the attempt should
// still show the error rather than crash on the way to reporting it.
function readFlag() {
  try {
    return sessionStorage.getItem(RELOAD_KEY) === "1";
  } catch {
    return true; // can't track attempts, so never auto-reload
  }
}

function writeFlag() {
  try {
    sessionStorage.setItem(RELOAD_KEY, "1");
  } catch {
    /* ignore */
  }
}

function clearFlag() {
  try {
    sessionStorage.removeItem(RELOAD_KEY);
  } catch {
    /* ignore */
  }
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

      writeFlag();
      window.location.reload();

      // Deliberately never settles. The reload is already underway, and
      // resolving or rejecting here would let React render something in
      // the frames before the page goes away.
      return new Promise(() => {});
    }

  });
}
