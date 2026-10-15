import { useRef } from "react";

type Attempt = { fingerprint: string; key: string };

/** Keeps retries for an unchanged product payload idempotent after lost responses. */
export default function useProductCreationAttempt() {
  const attempt = useRef<Attempt | null>(null);

  const keyFor = (fingerprint: string) => {
    if (attempt.current?.fingerprint !== fingerprint) {
      attempt.current = { fingerprint, key: crypto.randomUUID() };
    }
    return attempt.current.key;
  };

  const clear = () => {
    attempt.current = null;
  };

  return { keyFor, clear };
}
