// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useEffect } from "react";

/**
 * Points <link rel="manifest"> at a different manifest while a page is
 * open, and puts index.html's own back on the way out — the same
 * borrow-and-restore shape as useDocumentMeta, for the same reason: one
 * document shared by every route.
 *
 * This is what makes "add this store to my home screen" pin the store
 * rather than the marketplace front page; see lib/storeManifest.js for why
 * a manifest swap is the only lever that does it.
 *
 * Note that the swap happens after hydration, not in the served HTML. That
 * is fine for the behaviour that matters — a browser reads the manifest
 * when the user asks to install, which is necessarily later — but it does
 * mean a crawler or a fetch of the raw HTML still sees the site manifest.
 */
export default function useAppManifest(href) {
  useEffect(() => {
    if (!href) return undefined;
    const link = document.querySelector("link[rel='manifest']");
    if (!link) return undefined;

    const previous = link.getAttribute("href");
    link.setAttribute("href", href);

    return () => {
      if (previous == null) link.removeAttribute("href");
      else link.setAttribute("href", previous);
    };
  }, [href]);
}
