import { useEffect, useState } from "react";
import { searchProducts } from "../../api/marketplaceApi";
import type { ProductSearchResult } from "../../api/marketplaceApi";
import { detectCountry } from "../../lib/detectCountry";

const SEARCH_DEBOUNCE_MS = 250;
const MIN_QUERY_LENGTH = 2;

export type SearchStatus = "idle" | "loading" | "done" | "error";

export function useSearchProducts(open: boolean, query: string) {
  const [results, setResults] = useState<ProductSearchResult[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const trimmed = query.trim();

  useEffect(() => {
    if (!open) {
      setResults([]);
      setStatus("idle");
      return undefined;
    }
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setResults([]);
      setStatus("idle");
      return undefined;
    }

    const controller = new AbortController();
    setStatus("loading");
    const timer = setTimeout(() => {
      detectCountry()
        .then((country) =>
          searchProducts(trimmed, {
            signal: controller.signal,
            buyerCountry: country ? String(country).toUpperCase() : undefined,
          }),
        )
        .then((found) => {
          if (controller.signal.aborted) return;
          setResults(found);
          setStatus("done");
        })
        .catch(() => {
          if (!controller.signal.aborted) setStatus("error");
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, trimmed]);

  return { results, status, trimmed };
}
