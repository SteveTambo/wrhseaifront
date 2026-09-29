// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useEffect } from "react";

/**
 * Sets the per-route title, meta description, canonical link and Open
 * Graph/Twitter tags that index.html can only give static defaults for --
 * without this every route (every product, every store, every category)
 * shared the exact same <title> and description, which is what a search
 * result and a shared link both showed regardless of which page it was.
 *
 * `path` is the route's own path (e.g. `/product/${id}`), used to build
 * both the canonical link and og:url — the two need to agree, or a
 * crawler can end up treating the page as a duplicate of whatever the
 * mismatched one points to.
 *
 * Every route this is used from should pass its own title (Home
 * included): the restore-on-unmount below only exists for routes that
 * never call this hook at all (an auth screen, an admin page), so those
 * fall back to index.html's defaults instead of inheriting whatever page
 * was open before them.
 */
export default function useDocumentMeta({ title, description, path }) {
  useEffect(() => {
    const prevTitle = document.title;
    const fullTitle = title ? `${title} · WRHSE` : prevTitle;
    document.title = fullTitle;

    const url = path ? `https://www.wrhse.top${path}` : undefined;

    const sets = [
      ["meta[name='description']", "content", description],
      ["meta[property='og:title']", "content", fullTitle],
      ["meta[property='og:description']", "content", description],
      ["meta[property='og:url']", "content", url],
      ["meta[name='twitter:title']", "content", fullTitle],
      ["meta[name='twitter:description']", "content", description],
      ["link[rel='canonical']", "href", url],
    ];

    const prevValues = sets.map(([selector, attr]) => {
      const el = document.querySelector(selector);
      return el ? el.getAttribute(attr) : null;
    });

    sets.forEach(([selector, attr, value]) => {
      if (value == null) return;
      const el = document.querySelector(selector);
      if (el) el.setAttribute(attr, value);
    });

    return () => {
      document.title = prevTitle;
      sets.forEach(([selector, attr], i) => {
        const el = document.querySelector(selector);
        if (el && prevValues[i] != null) el.setAttribute(attr, prevValues[i]);
      });
    };
  }, [title, description, path]);
}
