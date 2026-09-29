// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useEffect } from "react";

/**
 * Swaps <link rel="manifest"> while a page is mounted and restores the
 * original on unmount, so pinning a store pins that store (see
 * lib/storeManifest.js).
 *
 * The swap happens after hydration, so the raw HTML still has the site
 * manifest. That's fine: browsers read it when the user installs.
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
