import { useEffect } from "react";

interface DocumentMetaOptions {
  title?: string;
  description?: string;
  path?: string;
  // Asks search engines to skip this page (a robots meta tag). The server
  // sends the same tag for these routes (lib/routeMeta.js).
  noindex?: boolean;
}

type MetaSet = readonly [
  selector: string,
  attribute: "content" | "href",
  value: string | undefined,
];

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
export default function useDocumentMeta({
  title,
  description,
  path,
  noindex = false,
}: DocumentMetaOptions): void {
  useEffect(() => {
    const previousTitle = document.title;
    const fullTitle = title ? `${title} · WRHSE` : previousTitle;
    document.title = fullTitle;

    const url = path ? `https://www.wrhse.top${path}` : undefined;
    const sets: MetaSet[] = [
      ["meta[name='description']", "content", description],
      ["meta[property='og:title']", "content", fullTitle],
      ["meta[property='og:description']", "content", description],
      ["meta[property='og:url']", "content", url],
      ["meta[name='twitter:title']", "content", fullTitle],
      ["meta[name='twitter:description']", "content", description],
      ["link[rel='canonical']", "href", url],
    ];

    const previousValues = sets.map(
      ([selector, attribute]) =>
        document.querySelector(selector)?.getAttribute(attribute) ?? null,
    );

    sets.forEach(([selector, attribute, value]) => {
      if (value == null) return;
      document.querySelector(selector)?.setAttribute(attribute, value);
    });

    let robots: HTMLMetaElement | null = null;
    let robotsWasAdded = false;
    let previousRobots: string | null = null;
    if (noindex) {
      robots = document.querySelector<HTMLMetaElement>("meta[name='robots']");
      if (!robots) {
        robots = document.createElement("meta");
        robots.name = "robots";
        document.head.appendChild(robots);
        robotsWasAdded = true;
      }
      previousRobots = robots.getAttribute("content");
      robots.setAttribute("content", "noindex, nofollow");
    }

    return () => {
      if (robots) {
        if (robotsWasAdded) robots.remove();
        else if (previousRobots != null)
          robots.setAttribute("content", previousRobots);
      }
      document.title = previousTitle;
      sets.forEach(([selector, attribute], index) => {
        const previous = previousValues[index];
        if (previous != null)
          document.querySelector(selector)?.setAttribute(attribute, previous);
      });
    };
  }, [title, description, path, noindex]);
}
