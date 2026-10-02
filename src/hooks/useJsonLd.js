// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useEffect } from "react";

/**
 * Adds a JSON-LD <script> to <head> while mounted and removes it on unmount
 * or change. Pass null until the data is ready.
 */
export default function useJsonLd(data) {
  const json = data ? JSON.stringify(data) : null;

  useEffect(() => {
    if (!json) return undefined;
    // The prerendered HTML may already carry this block (scripts/
    // prerender.mjs marks those); replace it so crawlers see one, not two.
    const type = JSON.parse(json)["@type"];
    document
      .querySelectorAll('script[type="application/ld+json"][data-prerendered]')
      .forEach((el) => {
        try {
          if (JSON.parse(el.textContent || "")["@type"] === type) el.remove();
        } catch {
          /* Not ours to judge; leave it. */
        }
      });
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = json;
    document.head.appendChild(script);
    return () => script.remove();
  }, [json]);
}
