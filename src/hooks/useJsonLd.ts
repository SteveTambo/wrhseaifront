import { useEffect } from "react";

/**
 * Adds a JSON-LD <script> to <head> while mounted and removes it on unmount
 * or change. Pass null until the data is ready.
 */
export default function useJsonLd(
  data: Record<string, unknown> | null | undefined,
): void {
  const json = data ? JSON.stringify(data) : null;

  useEffect(() => {
    if (!json) return;
    // The prerendered HTML may already carry this block (scripts/
    // prerender.mjs marks those); replace it so crawlers see one, not two.
    const type: unknown = JSON.parse(json)["@type"];
    document
      .querySelectorAll<HTMLScriptElement>(
        'script[type="application/ld+json"][data-prerendered]',
      )
      .forEach((element) => {
        try {
          if (JSON.parse(element.textContent || "")["@type"] === type)
            element.remove();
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
