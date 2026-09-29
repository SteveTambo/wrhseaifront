// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useEffect } from "react";

/**
 * Sets the route's title, description, canonical link and Open Graph and
 * Twitter tags; index.html only has static defaults.
 *
 * `path` (e.g. `/product/${id}`) builds both the canonical link and og:url,
 * which must agree.
 *
 * Pages should always pass a title. Restoring defaults on unmount is for
 * routes that never call this, so they don't keep the previous page's tags.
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
