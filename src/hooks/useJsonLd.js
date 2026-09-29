// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useEffect } from "react";

/**
 * Injects one JSON-LD <script> into <head> for as long as this component
 * is mounted, and removes it on unmount/change — the structured-data
 * counterpart to useDocumentMeta.js's title/meta handling.
 *
 * Pass `null`/`undefined` while the data a page needs (e.g. a product
 * still loading) isn't ready yet; no script is written until it is.
 */
export default function useJsonLd(data) {
  const json = data ? JSON.stringify(data) : null;

  useEffect(() => {
    if (!json) return undefined;
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = json;
    document.head.appendChild(script);
    return () => script.remove();
  }, [json]);
}
