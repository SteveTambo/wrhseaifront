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
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = json;
    document.head.appendChild(script);
    return () => script.remove();
  }, [json]);
}
